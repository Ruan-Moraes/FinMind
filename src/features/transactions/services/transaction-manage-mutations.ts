import { assertInvoiceCoverage } from '@/features/credit-cards/domain/invoice-balance';
import { validateTargets, mutationError } from './validation';
import { prisma } from '@/shared/lib/prisma';
import { parseInputToCents } from '@/shared/lib/currency';
import { buildMemoryPatternKey } from '@/features/reconciliation/engine';
import { syncUserFinancialKnowledge } from '@/features/ai-copilot/rag';
import { logWarn } from '@/shared/lib/logger';
import { resolveCreditCardInvoicePeriod } from '@/features/credit-cards/domain/installment-builder';
import { extractFirstZodError, updateTransactionSchema } from '@/features/planning/schemas/finance-schemas';

function syncKnowledgeSafe(userId: string) {
  return syncUserFinancialKnowledge(userId).catch((err) =>
    logWarn('TransactionManageMutations', 'Falha não-fatal ao sincronizar RAG', {
      userId,
      error: err,
    }),
  );
}

export async function updateTransactionForUser(userId: string, raw: unknown) {
  const parsed = updateTransactionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false as const, error: extractFirstZodError(parsed.error) };

  const payload = parsed.data;
  const result = await prisma
    .$transaction(async (db) => {
      await validateTargets(db, userId, payload);
      const existing = await db.transaction.findFirst({ where: { id: payload.id, userId } });
      if (!existing) return { ok: false as const, error: 'Transação não encontrada.' };

      if (existing.importBatchId) {
        const batch = await db.statementImportBatch.findFirst({
          where: { id: existing.importBatchId, userId, status: 'COMMITTED' },
          select: { summaryJson: true },
        });
        if (batch && !Array.isArray(JSON.parse(batch.summaryJson).confirmed))
          throw new Error(
            'Lote antigo sem registro para conferir a edição. Reverta o lote antes de alterar o lançamento.',
          );
      }
      if (
        existing.financialAction === 'INVOICE_ADJUSTMENT' ||
        existing.paymentInvoiceId ||
        existing.forecastId ||
        existing.financialAction === 'CREDIT_CARD_BILL_PAYMENT' ||
        (existing.invoiceId &&
          (await db.creditCardInvoice.count({
            where: { id: existing.invoiceId, OR: [{ status: 'PAID' }, { paidAmountInCents: { gt: 0 } }] },
          })))
      )
        throw new Error('Desfaça o pagamento ou vínculo antes de editar.');
      const amountInCents = parseInputToCents(payload.amountRaw);
      if (amountInCents <= 0) return { ok: false as const, error: 'Informe um valor maior que R$ 0,00.' };

      const txDate = payload.date ? new Date(`${payload.date}T12:00:00`) : existing.date;

      if (payload.type === 'EXPENSE' && payload.paymentTarget === 'CREDIT_CARD' && payload.creditCardId) {
        const card = await db.creditCard.findFirst({ where: { id: payload.creditCardId, userId } });
        if (!card) return { ok: false as const, error: 'Cartão de crédito não encontrado.' };

        const { month, year } = resolveCreditCardInvoicePeriod(txDate, card.closingDay);
        const invoice =
          existing.creditCardId === card.id &&
          existing.invoiceId &&
          existing.date.toISOString().slice(0, 10) === payload.date
            ? await db.creditCardInvoice.findUniqueOrThrow({ where: { id: existing.invoiceId } })
            : await db.creditCardInvoice.upsert({
                where: { creditCardId_month_year: { creditCardId: card.id, month, year } },
                create: { creditCardId: card.id, month, year, status: 'OPEN' },
                update: {},
              });

        if (invoice.status === 'PAID') throw new Error('Fatura já paga.');
        await db.transaction.update({
          where: { id: existing.id },
          data: {
            type: 'EXPENSE',
            nature: payload.nature,
            amountInCents,
            date: txDate,
            description: payload.description,
            status: 'COMPLETED',
            sourceAccountId: null,
            destinationAccountId: null,
            creditCardId: card.id,
            invoiceId: invoice.id,
            categoryId: payload.categoryId || null,
            tags: payload.tags?.trim() || '',
            isUserConfirmed: true,
          },
        });
      } else {
        await db.transaction.update({
          where: { id: existing.id },
          data: {
            type: payload.type,
            nature: payload.nature,
            amountInCents,
            date: txDate,
            description: payload.description,
            status: payload.status,
            sourceAccountId: payload.sourceAccountId || null,
            destinationAccountId: payload.type === 'TRANSFER' ? payload.destinationAccountId || null : null,
            creditCardId: null,
            invoiceId: null,
            categoryId: payload.type === 'TRANSFER' ? null : payload.categoryId || null,
            tags: payload.tags?.trim() || '',
            isUserConfirmed: true,
          },
        });
      }

      await assertInvoiceCoverage(db, [existing.invoiceId]);
      const patternKey = buildMemoryPatternKey(existing.rawBankDescription || payload.description);
      if (patternKey.length >= 4 && payload.type !== 'TRANSFER' && payload.categoryId) {
        await db.reconciliationMemoryRule.upsert({
          where: { userId_normalizedPattern: { userId, normalizedPattern: patternKey } },
          create: {
            userId,
            normalizedPattern: patternKey,
            merchantKeyword: (existing.counterparty || '').toUpperCase().slice(0, 40),
            financialAction: existing.financialAction || '',
            purpose: existing.purpose || '',
            targetType: payload.type,
            nature: payload.nature,
            categoryId: payload.categoryId,
            recurrenceRuleId: existing.recurrenceRuleId,
            confirmCount: 1,
            lastConfirmedAt: new Date(),
          },
          update: {
            targetType: payload.type,
            nature: payload.nature,
            categoryId: payload.categoryId,
            confirmCount: { increment: 1 },
            lastConfirmedAt: new Date(),
          },
        });
      }

      return { ok: true as const };
    })
    .catch(mutationError);
  if (result.ok) await syncKnowledgeSafe(userId);
  return result;
}

export async function deleteTransactionForUser(userId: string, id: string, deleteInstallmentSeries = false) {
  const result = await prisma
    .$transaction(async (db) => {
      const tx = await db.transaction.findFirst({ where: { id, userId } });
      if (!tx) return { ok: false as const, error: 'Transação não encontrada.' };

      const scope =
        deleteInstallmentSeries && tx.installmentGroupId
          ? { installmentGroupId: tx.installmentGroupId }
          : { id };
      if (await db.transaction.count({ where: { userId, ...scope, importBatch: { status: 'COMMITTED' } } }))
        throw new Error('Reverta o lote de importação antes de excluir lançamentos vinculados.');
      const locked = await db.transaction.count({
        where: {
          userId,
          ...(deleteInstallmentSeries && tx.installmentGroupId
            ? { installmentGroupId: tx.installmentGroupId }
            : { id }),
          OR: [
            { financialAction: 'INVOICE_ADJUSTMENT' },
            { paymentInvoiceId: { not: null } },
            { forecastId: { not: null } },
            { financialAction: 'CREDIT_CARD_BILL_PAYMENT' },
            { invoice: { OR: [{ status: 'PAID' }, { paidAmountInCents: { gt: 0 } }] } },
          ],
        },
      });
      if (locked) throw new Error('Desfaça o pagamento ou vínculo antes de excluir.');
      const affected = await db.transaction.findMany({
        where: { userId, ...scope },
        select: { invoiceId: true },
      });
      if (deleteInstallmentSeries && tx.installmentGroupId) {
        await db.installmentGroup.deleteMany({ where: { id: tx.installmentGroupId, userId } });
        await db.transaction.deleteMany({ where: { installmentGroupId: tx.installmentGroupId, userId } });
      } else {
        await db.transaction.delete({ where: { id: tx.id } });
      }
      await assertInvoiceCoverage(
        db,
        affected.map((t) => t.invoiceId),
      );

      return { ok: true as const };
    })
    .catch(mutationError);
  if (result.ok) await syncKnowledgeSafe(userId);
  return result;
}
