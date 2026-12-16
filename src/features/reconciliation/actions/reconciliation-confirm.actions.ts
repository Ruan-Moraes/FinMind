'use server';
import { assertInvoiceCoverage } from '@/features/credit-cards/domain/invoice-balance';
import { isDeepStrictEqual } from 'node:util';
import { transactionVersion } from '../engine/batch-persistence-types';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/shared/lib/prisma';
import { requireAuthenticatedUser } from '@/features/auth';
import { syncUserFinancialKnowledge } from '@/features/ai-copilot/rag';
import {
  type BatchRollbackSnapshot,
  type ConfirmImportBatchPayload,
} from '@/features/reconciliation/engine/batch-persistence-types';
import {
  calibrateAccountBalanceInTx,
  resolveBatchCategoriesAndAccountsInTx,
} from '@/features/reconciliation/engine/batch-balance-calibrator';
import { persistConfirmedBatchItemsInTx } from '@/features/reconciliation/engine/batch-item-persister';
import { computeNetAccountMovementsInCents } from '@/features/credit-cards/domain/installment-builder';
class Preview extends Error {
  constructor(
    readonly values: { before: number; after: number; bank: number | null; created: number; changed: number },
  ) {
    super('Prévia');
  }
}
export async function confirmStatementImportBatchAction(
  payload: ConfirmImportBatchPayload,
  preview = false,
): Promise<{
  ok: boolean;
  preview?: Preview['values'];
  batchId?: string;
  createdCount?: number;
  reconciledCount?: number;
  skippedCount?: number;
  error?: string;
}> {
  const user = await requireAuthenticatedUser();
  const selectedItems = (payload.items || []).filter(
    (item) => item.selectedForImport && item.decisionType !== 'SKIP_DUPLICATE',
  );
  if (selectedItems.length === 0) {
    return {
      ok: false,
      error: 'Nenhuma movimentação selecionada para confirmação.',
    };
  }
  let cardClosingDay = 25;
  let validCreditCardId: string | null = null;
  if (payload.targetType === 'CREDIT_CARD' && payload.creditCardId) {
    const card = await prisma.creditCard.findFirst({
      where: { id: payload.creditCardId, userId: user.id },
    });
    if (card) {
      cardClosingDay = card.closingDay;
      validCreditCardId = card.id;
    }
  }
  if (payload.targetType === 'CREDIT_CARD' && !validCreditCardId)
    return { ok: false, error: 'Selecione um cartão válido.' };
  const provider = user.settings?.aiProvider || 'OPENAI';
  const modelId =
    provider === 'OPENAI'
      ? user.settings?.openaiModel || 'gpt-4o-mini'
      : provider === 'GEMINI'
        ? user.settings?.geminiModel || 'gemini-2.0-flash'
        : user.settings?.claudeModel || 'claude-3-5-sonnet-latest';
  try {
    const result = await prisma.$transaction(async (tx) => {
      const selectedInvoices = selectedItems
        .filter((i) => i.decisionType === 'PAY_CREDIT_CARD_INVOICE')
        .map((i) => i.matchedInvoiceId);
      if (new Set(selectedInvoices).size !== selectedInvoices.length)
        throw new Error('Confira pagamentos repetidos para uma mesma fatura. Importe-os separadamente.');
      const rollbackSnapshot: BatchRollbackSnapshot = {
        createdAccountId: null,
        updatedAccountBalances: [],
        updatedTransactions: [],
        updatedInvoices: [],
      };
      const { resolveCategoryId, defaultAccountId, validDestinationAccountId } =
        await resolveBatchCategoriesAndAccountsInTx({
          tx,
          user,
          payload,
          selectedItems,
          rollbackSnapshot,
        });
      const file = payload.files
        .filter((f) => f.status === 'PROCESSED' && typeof f.closingBalanceInCents === 'number')
        .sort((a, b) =>
          (a.periodEnd || a.periodStart || '').localeCompare(b.periodEnd || b.periodStart || ''),
        )
        .at(-1);
      const cutoff = file?.periodEnd || file?.periodStart;
      async function balance() {
        if (!defaultAccountId) return 0;
        const account = await tx.account.findFirstOrThrow({
          where: { id: defaultAccountId, userId: user.id },
        });
        const rows = await tx.transaction.findMany({
          where: {
            userId: user.id,
            status: 'COMPLETED',
            creditCardId: null,
            ...(cutoff ? { date: { lte: new Date(cutoff + 'T23:59:59.999') } } : {}),
            OR: [{ sourceAccountId: defaultAccountId }, { destinationAccountId: defaultAccountId }],
          },
          select: { type: true, sourceAccountId: true, destinationAccountId: true, amountInCents: true },
        });
        return account.initialBalanceInCents + computeNetAccountMovementsInCents(defaultAccountId, rows);
      }
      const before = preview ? await balance() : 0;
      const skippedDuplicatesCount = (payload.items || []).filter(
        (i) => i.decisionType === 'SKIP_DUPLICATE' || !i.selectedForImport,
      ).length;
      const batch = await tx.statementImportBatch.create({
        data: {
          userId: user.id,
          status: 'COMMITTED',
          fileCount: payload.files.length || 1,
          totalMovements: payload.items.length,
          reconciledCount: 0,
          createdTransactionsCount: 0,
          skippedDuplicatesCount,
          aiProvider: provider,
          aiModelId: modelId,
          summaryJson: '{}',
        },
      });
      const fileIdMap = new Map<string, string>();
      for (const f of payload.files) {
        const createdFile = await tx.statementImportFile.create({
          data: {
            batchId: batch.id,
            fileName: f.fileName,
            fileFormat: f.fileFormat,
            bankName: f.bankName,
            periodStart: f.periodStart ? new Date(`${f.periodStart}T00:00:00`) : null,
            periodEnd: f.periodEnd ? new Date(`${f.periodEnd}T23:59:59`) : null,
            fileHash: f.fileHash || '',
            itemCount: f.extractedCount,
            status: f.status,
          },
        });
        fileIdMap.set(f.fileId, createdFile.id);
      }
      const { createdCount, reconciledCount } = await persistConfirmedBatchItemsInTx({
        tx,
        userId: user.id,
        batchId: batch.id,
        payload,
        selectedItems,
        fileIdMap,
        defaultAccountId,
        validDestinationAccountId,
        validCreditCardId,
        cardClosingDay,
        resolveCategoryId,
        rollbackSnapshot,
      });
      if (preview)
        throw new Preview({
          before,
          after: await balance(),
          bank: file?.closingBalanceInCents ?? null,
          created: createdCount,
          changed: rollbackSnapshot.updatedTransactions.length + rollbackSnapshot.updatedInvoices.length,
        });
      await calibrateAccountBalanceInTx({
        tx,
        userId: user.id,
        payload,
        defaultAccountId,
        rollbackSnapshot,
      });
      rollbackSnapshot.confirmed = (
        await tx.transaction.findMany({ where: { userId: user.id, importBatchId: batch.id } })
      ).map(transactionVersion);
      await tx.statementImportBatch.update({
        where: { id: batch.id },
        data: {
          reconciledCount,
          createdTransactionsCount: createdCount,
          summaryJson: JSON.stringify(rollbackSnapshot),
        },
      });
      return {
        batchId: batch.id,
        createdCount,
        reconciledCount,
        skippedCount: skippedDuplicatesCount,
      };
    });
    await syncUserFinancialKnowledge(user.id).catch(() => {});
    revalidatePath('/');
    return {
      ok: true,
      ...result,
    };
  } catch (err) {
    if (err instanceof Preview) return { ok: true, preview: err.values };
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Falha ao confirmar importação: ${err.message}`
          : 'Erro inesperado ao persistir lote de importação.',
    };
  }
}
export async function revertStatementImportBatchAction(batchId: string): Promise<{
  ok: boolean;
  revertedCreatedCount?: number;
  restoredReconciledCount?: number;
  error?: string;
}> {
  const user = await requireAuthenticatedUser();
  const batch = await prisma.statementImportBatch.findFirst({
    where: { id: batchId, userId: user.id },
  });
  if (!batch) {
    return { ok: false, error: 'Lote de importação não encontrado.' };
  }
  if (batch.status === 'ARCHIVED')
    return { ok: false, error: 'Histórico incompleto. Lote arquivado para preservar os lançamentos.' };
  if (batch.status === 'REVERTED') {
    return { ok: false, error: 'Este lote de importação já foi revertido anteriormente.' };
  }
  let snapshot: BatchRollbackSnapshot = {
    createdAccountId: null,
    updatedAccountBalances: [],
    updatedTransactions: [],
    updatedInvoices: [],
  };
  try {
    snapshot = JSON.parse(batch.summaryJson || '{}') as BatchRollbackSnapshot;
    if (!Array.isArray(snapshot.updatedTransactions) || !Array.isArray(snapshot.updatedInvoices))
      throw new Error();
  } catch {
    return { ok: false, error: 'Histórico incompleto. Reversão cancelada.' };
  }
  const updatedTxList = Array.isArray(snapshot.updatedTransactions) ? snapshot.updatedTransactions : [];
  const updatedInvList = Array.isArray(snapshot.updatedInvoices) ? snapshot.updatedInvoices : [];
  const updatedAccBalances = Array.isArray(snapshot.updatedAccountBalances)
    ? snapshot.updatedAccountBalances
    : [];
  const updatedTxIds = new Set(updatedTxList.map((t) => t.id));
  try {
    await prisma.$transaction(async (tx) => {
      const rows = await tx.transaction.findMany({ where: { userId: user.id, importBatchId: batch.id } });
      if (snapshot.confirmed) {
        const confirmed = new Map(snapshot.confirmed.map((t) => [t.id, t]));
        if (
          confirmed.size !== rows.length ||
          rows.some((t) => !isDeepStrictEqual(transactionVersion(t), confirmed.get(t.id)))
        )
          throw new Error(
            'Há alterações posteriores neste lote. Reversão cancelada para preservar os lançamentos.',
          );
      }
      if (
        await tx.transaction.count({
          where: {
            userId: user.id,
            importBatchId: batch.id,
            OR: [{ forecastId: { not: null } }, { invoice: { paidAmountInCents: { gt: 0 } } }],
          },
        })
      )
        throw new Error('Há pagamentos ou previsões vinculados.');
      for (const prev of updatedTxList) {
        const m = prev.previousMetadata;
        await tx.transaction.update({
          where: { id: prev.id, userId: user.id, importBatchId: batch.id },
          data: {
            ...(m
              ? {
                  counterparty: m.counterparty,
                  paymentMethod: m.paymentMethod,
                  purpose: m.purpose,
                  aiConfidenceScore: m.aiConfidenceScore,
                  aiConfidenceLevel: m.aiConfidenceLevel,
                  isAiClassified: m.isAiClassified,
                  isUserConfirmed: m.isUserConfirmed,
                }
              : {}),
            status: prev.previousStatus,
            amountInCents: prev.previousAmountInCents,
            date: new Date(prev.previousDate),
            description: prev.previousDescription,
            categoryId: prev.previousCategoryId,
            sourceAccountId: prev.previousSourceAccountId,
            importBatchId: prev.previousImportBatchId,
            importFileId: prev.previousImportFileId,
            externalTransactionHash: prev.previousExternalHash,
            rawBankDescription: prev.previousRawBankDescription,
            financialAction: prev.previousFinancialAction,
          },
        });
      }
      for (const inv of [...updatedInvList].reverse()) {
        await tx.creditCardInvoice.update({
          where: { id: inv.id, paidAmountInCents: inv.paidAfter, creditCard: { userId: user.id } },
          data: {
            status: inv.previousStatus,
            paidAmountInCents: inv.previousPaidAmountInCents,
            paidAt: inv.previousPaidAt ? new Date(inv.previousPaidAt) : null,
          },
        });
      }
      const removed = await tx.transaction.deleteMany({
        where: {
          userId: user.id,
          importBatchId: batch.id,
          id: { notIn: Array.from(updatedTxIds) },
        },
      });
      await assertInvoiceCoverage(
        tx,
        rows.map((t) => t.invoiceId),
      );
      if (removed.count !== batch.createdTransactionsCount) throw new Error('O lote mudou.');
      for (const accBal of updatedAccBalances) {
        await tx.account.update({
          where: { id: accBal.id, userId: user.id, initialBalanceInCents: accBal.calibrated },
          data: {
            initialBalanceInCents: accBal.previousInitialBalanceInCents,
          },
        });
      }
      await tx.statementImportBatch.update({
        where: { id: batch.id, userId: user.id, status: 'COMMITTED' },
        data: {
          status: 'REVERTED',
          revertedAt: new Date(),
        },
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('Há ')) return { ok: false, error: err.message };
    console.error('[revertStatementImportBatchAction]', err);
    return { ok: false, error: 'Não foi possível reverter este lote de importação.' };
  }
  await syncUserFinancialKnowledge(user.id).catch(() => {});
  revalidatePath('/');
  return {
    ok: true,
    revertedCreatedCount: batch.createdTransactionsCount,
    restoredReconciledCount: updatedTxList.length + updatedInvList.length,
  };
}
