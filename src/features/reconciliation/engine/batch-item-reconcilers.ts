import { assertInvoiceCoverage } from '@/features/credit-cards/domain/invoice-balance';
import { getMonthDateRange } from '@/features/analytics/domain/fiscal-calendar';
import { type Prisma } from '@prisma/client';
import { type ReconciledStatementItem } from '@/features/reconciliation/engine';
import { type BatchRollbackSnapshot } from '@/features/reconciliation/engine/batch-persistence-types';

export async function reconcileExistingTransactionOrRuleInTx(params: {
  tx: Prisma.TransactionClient;
  userId: string;
  batchId: string;
  dbFileId: string | null;
  item: ReconciledStatementItem;
  amountInCents: number;
  txDate: Date;
  finalDescription: string;
  resolvedItemCategoryId: string | null;
  defaultAccountId: string | null;
  validCreditCardId: string | null;
  rollbackSnapshot: BatchRollbackSnapshot;
}): Promise<{ createdDelta: number; reconciledDelta: number; handled: boolean }> {
  const {
    tx,
    userId,
    batchId,
    dbFileId,
    item,
    amountInCents,
    txDate,
    finalDescription,
    resolvedItemCategoryId,
    defaultAccountId,
    rollbackSnapshot,
  } = params;
  function previousMetadata(row: import('@prisma/client').Transaction) {
    const {
      counterparty,
      paymentMethod,
      purpose,
      aiConfidenceScore,
      aiConfidenceLevel,
      isAiClassified,
      isUserConfirmed,
    } = row;
    return {
      counterparty,
      paymentMethod,
      purpose,
      aiConfidenceScore,
      aiConfidenceLevel,
      isAiClassified,
      isUserConfirmed,
    };
  }
  const user = { id: userId };
  const batch = { id: batchId };
  let createdCount = 0;
  let reconciledCount = 0;
  const type = item.direction === 'INFLOW' ? 'INCOME' : 'EXPENSE';
  const cardId = params.validCreditCardId;
  if (item.decisionType === 'RECONCILE_TRANSACTION') {
    if (!item.matchedTransactionId) throw new Error('Selecione um lançamento.');
    const existingTx = await tx.transaction.findFirst({
      where: { id: item.matchedTransactionId, userId: user.id },
    });

    if (
      !existingTx ||
      existingTx.type !== type ||
      item.type !== type ||
      !['COMPLETED', 'PENDING'].includes(existingTx.status) ||
      existingTx.creditCardId !== cardId ||
      existingTx.sourceAccountId !== (cardId ? null : defaultAccountId) ||
      ['INVOICE_ADJUSTMENT', 'CREDIT_CARD_BILL_PAYMENT'].includes(existingTx.financialAction ?? '') ||
      existingTx.paymentInvoiceId ||
      existingTx.forecastId ||
      existingTx.importBatchId === batch.id ||
      (existingTx.invoiceId &&
        (await tx.creditCardInvoice.count({
          where: { id: existingTx.invoiceId, OR: [{ status: 'PAID' }, { paidAmountInCents: { gt: 0 } }] },
        })))
    )
      throw new Error('Confira o vínculo do lançamento antes de conciliar.');
    if (existingTx) {
      rollbackSnapshot.updatedTransactions.push({
        id: existingTx.id,
        previousStatus: existingTx.status,
        previousMetadata: previousMetadata(existingTx),
        previousAmountInCents: existingTx.amountInCents,
        previousDate: existingTx.date.toISOString(),
        previousDescription: existingTx.description,
        previousCategoryId: existingTx.categoryId,
        previousSourceAccountId: existingTx.sourceAccountId,
        previousImportBatchId: existingTx.importBatchId,
        previousImportFileId: existingTx.importFileId,
        previousExternalHash: existingTx.externalTransactionHash,
        previousRawBankDescription: existingTx.rawBankDescription,
        previousFinancialAction: existingTx.financialAction,
      });

      await tx.transaction.update({
        where: { id: existingTx.id },
        data: {
          status: 'COMPLETED',
          amountInCents,
          date: txDate,
          description: finalDescription || existingTx.description,
          categoryId: resolvedItemCategoryId || existingTx.categoryId,
          sourceAccountId: existingTx.sourceAccountId,
          importBatchId: batch.id,
          importFileId: dbFileId,
          externalTransactionHash: item.externalHash,
          rawBankDescription: item.originalDescription,
          financialAction: item.financialActionCode,
          counterparty: item.counterparty,
          paymentMethod: item.paymentMethod,
          purpose: item.purpose,
          aiConfidenceScore: item.confidenceScore,
          aiConfidenceLevel: item.confidenceLevel,
          isAiClassified: Boolean(item.isAiClassified),
          isUserConfirmed: true,
        },
      });

      await assertInvoiceCoverage(tx, [existingTx.invoiceId]);
      reconciledCount += 1;
    }
    return { createdDelta: createdCount, reconciledDelta: reconciledCount, handled: true };
  }
  // 2. Conciliação com Regra Fixa / Recorrente (RecurrenceRule — Aluguel, Internet, Academia, Salário)
  if (item.decisionType === 'RECONCILE_RULE') {
    if (!item.matchedRuleId || cardId) throw new Error('Confira a regra e o destino.');
    const rule = await tx.recurrenceRule.findFirst({
      where: { id: item.matchedRuleId, userId: user.id },
    });

    if (
      !rule ||
      rule.type !== type ||
      item.type !== type ||
      rule.creditCardId ||
      !rule.isActive ||
      (rule.accountId && rule.accountId !== defaultAccountId)
    )
      throw new Error('Regra indisponível.');
    if (rule) {
      // Verifica se já existe uma transação PENDING daquela regra no mesmo mês/ano
      const day = (await tx.userSettings.findUnique({ where: { userId } }))?.fiscalMonthStartDay ?? 1;
      const { start: monthStart, end: monthEnd } = getMonthDateRange(
        txDate.getMonth() + (txDate.getDate() < day ? 0 : 1),
        txDate.getFullYear(),
        day,
      );

      const pendingRuleTx = await tx.transaction.findFirst({
        where: {
          userId: user.id,
          recurrenceRuleId: rule.id,
          type,
          creditCardId: null,
          sourceAccountId: defaultAccountId,
          status: 'PENDING',
          date: { gte: monthStart, lte: monthEnd },
        },
      });

      if (pendingRuleTx) {
        rollbackSnapshot.updatedTransactions.push({
          id: pendingRuleTx.id,
          previousStatus: pendingRuleTx.status,
          previousMetadata: previousMetadata(pendingRuleTx),
          previousAmountInCents: pendingRuleTx.amountInCents,
          previousDate: pendingRuleTx.date.toISOString(),
          previousDescription: pendingRuleTx.description,
          previousCategoryId: pendingRuleTx.categoryId,
          previousSourceAccountId: pendingRuleTx.sourceAccountId,
          previousImportBatchId: pendingRuleTx.importBatchId,
          previousImportFileId: pendingRuleTx.importFileId,
          previousExternalHash: pendingRuleTx.externalTransactionHash,
          previousRawBankDescription: pendingRuleTx.rawBankDescription,
          previousFinancialAction: pendingRuleTx.financialAction,
        });

        await tx.transaction.update({
          where: { id: pendingRuleTx.id },
          data: {
            status: 'COMPLETED',
            amountInCents,
            date: txDate,
            categoryId: resolvedItemCategoryId || rule.categoryId,
            sourceAccountId: defaultAccountId || rule.accountId || pendingRuleTx.sourceAccountId,
            importBatchId: batch.id,
            importFileId: dbFileId,
            externalTransactionHash: item.externalHash,
            rawBankDescription: item.originalDescription,
            financialAction: item.financialActionCode,
            counterparty: item.counterparty,
            paymentMethod: item.paymentMethod,
            purpose: item.purpose,
            aiConfidenceScore: item.confidenceScore,
            aiConfidenceLevel: item.confidenceLevel,
            isAiClassified: Boolean(item.isAiClassified),
            isUserConfirmed: true,
          },
        });
      } else {
        await tx.transaction.create({
          data: {
            userId: user.id,
            type: rule.type,
            nature: rule.nature,
            amountInCents,
            date: txDate,
            description: finalDescription || rule.description,
            status: 'COMPLETED',
            sourceAccountId: defaultAccountId || rule.accountId || null,
            categoryId: resolvedItemCategoryId || rule.categoryId || null,
            recurrenceRuleId: rule.id,
            tags: item.tags || 'conciliado,recorrente',
            importBatchId: batch.id,
            importFileId: dbFileId,
            externalTransactionHash: item.externalHash,
            rawBankDescription: item.originalDescription,
            financialAction: item.financialActionCode,
            counterparty: item.counterparty,
            paymentMethod: item.paymentMethod,
            purpose: item.purpose,
            aiConfidenceScore: item.confidenceScore,
            aiConfidenceLevel: item.confidenceLevel,
            isAiClassified: Boolean(item.isAiClassified),
            isUserConfirmed: true,
          },
        });
        createdCount += 1;
      }
      reconciledCount += 1;
    }
    return { createdDelta: createdCount, reconciledDelta: reconciledCount, handled: true };
  }
  return { createdDelta: 0, reconciledDelta: 0, handled: false };
}
