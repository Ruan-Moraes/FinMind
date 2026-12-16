import type { FinMindSnapshot } from './snapshot-schema';
import type { SnapshotIdMaps } from '../services/snapshot-import-secondary';
import type { BatchRollbackSnapshot } from '@/features/reconciliation/engine/batch-persistence-types';

function ref(map: Map<string, string>, id: string | null | undefined) {
  if (id == null) return null;
  const value = map.get(id);
  if (!value) throw new Error('Vínculo ausente no backup.');
  return value;
}
export function remapHistory(raw: string, m: SnapshotIdMaps) {
  const h: BatchRollbackSnapshot = JSON.parse(raw);
  function required(map: Map<string, string>, id: string) {
    const value = ref(map, id);
    if (!value) throw new Error('Histórico incompleto.');
    return value;
  }
  if (!Array.isArray(h.updatedTransactions) || !Array.isArray(h.updatedInvoices))
    throw new Error('Histórico inválido.');
  for (const t of h.confirmed ?? []) {
    t.id = required(m.txMap, t.id);
    t.sourceAccountId = ref(m.accMap, t.sourceAccountId);
    t.destinationAccountId = ref(m.accMap, t.destinationAccountId);
    t.creditCardId = ref(m.cardMap, t.creditCardId);
    t.invoiceId = ref(m.invMap, t.invoiceId);
    t.paymentInvoiceId = ref(m.invMap, t.paymentInvoiceId);
    t.forecastId = ref(m.forecastMap, t.forecastId);
    t.categoryId = ref(m.catMap, t.categoryId);
    t.installmentGroupId = ref(m.instMap, t.installmentGroupId);
    t.recurrenceRuleId = ref(m.ruleMap, t.recurrenceRuleId);
    t.importBatchId = ref(m.batchMap, t.importBatchId);
    t.importFileId = ref(m.fileMap, t.importFileId);
  }
  h.createdAccountId = ref(m.accMap, h.createdAccountId);
  for (const a of h.updatedAccountBalances ?? []) a.id = required(m.accMap, a.id);
  for (const i of h.updatedInvoices) i.id = required(m.invMap, i.id);
  for (const t of h.updatedTransactions) {
    t.id = required(m.txMap, t.id);
    if (
      !Number.isInteger(t.previousAmountInCents) ||
      !Number.isFinite(Date.parse(t.previousDate)) ||
      !t.previousStatus
    )
      throw new Error('Histórico de lançamento inválido.');
    t.previousSourceAccountId = ref(m.accMap, t.previousSourceAccountId);
    t.previousCategoryId = ref(m.catMap, t.previousCategoryId);
    t.previousImportBatchId = ref(m.batchMap, t.previousImportBatchId);
    t.previousImportFileId = ref(m.fileMap, t.previousImportFileId);
  }
  return JSON.stringify(h);
}
export function validSnapshotLinks(d: FinMindSnapshot['data'], archiveBrokenHistory = false) {
  function ids(rows: { id: string }[]) {
    const map = new Map(rows.map((r) => [r.id, r.id]));
    if (map.size !== rows.length || map.has('')) throw new Error('ID inválido.');
    return map;
  }
  try {
    const m = {
      accMap: ids(d.accounts),
      cardMap: ids(d.creditCards),
      invMap: ids(d.creditCardInvoices),
      catMap: ids(d.categories),
      instMap: ids(d.installmentGroups),
      ruleMap: ids(d.recurrenceRules),
      batchMap: ids(d.statementImportBatches),
      fileMap: ids(d.statementImportFiles),
      txMap: ids(d.transactions),
      forecastMap: ids(d.valueForecastItems),
    };
    ref(m.accMap, d.settings?.defaultAccountId);
    for (const a of d.renewals?.assets ?? []) if (a.account) ref(m.accMap, a.account);
    for (const c of d.categories)
      if (c.parentId && !d.categories.some((p) => p.id === c.parentId && !p.parentId && p.type === c.type))
        return false;
    const totals = new Map<string, number>();
    const payments = new Map<string, number>();
    const keys = new Set<string>();
    let legacyPayments = 0;
    let missingReceipts = 0;
    for (const t of d.transactions) {
      if (
        !t.paymentInvoiceId &&
        t.status === 'COMPLETED' &&
        t.type === 'EXPENSE' &&
        !t.creditCardId &&
        (t.financialAction === 'CREDIT_CARD_BILL_PAYMENT' || t.purpose === 'CREDIT_CARD_BILL')
      )
        legacyPayments += Math.max(0, t.amountInCents);
      if (t.paymentKey != null) {
        if (!t.paymentInvoiceId || keys.has(t.paymentKey)) return false;
        keys.add(t.paymentKey);
      }
      if (t.invoiceId) totals.set(t.invoiceId, (totals.get(t.invoiceId) ?? 0) + t.amountInCents);
      if (t.paymentInvoiceId && t.status === 'COMPLETED') {
        if (t.type !== 'EXPENSE' || !t.sourceAccountId || t.creditCardId || t.amountInCents <= 0)
          return false;
        payments.set(t.paymentInvoiceId, (payments.get(t.paymentInvoiceId) ?? 0) + t.amountInCents);
      }
    }
    for (const i of d.creditCardInvoices) {
      ref(m.cardMap, i.creditCardId);
      const total = totals.get(i.id) ?? 0;
      const paid = i.paidAmountInCents;
      // Comprovantes antigos sem vínculo só podem cobrir o total agregado uma vez.
      missingReceipts += paid - (payments.get(i.id) ?? 0);
      if (
        paid < 0 ||
        paid > total ||
        (payments.get(i.id) ?? 0) > paid ||
        (i.status === 'PAID' ? paid !== total : total > 0 && paid === total)
      )
        return false;
    }
    if (missingReceipts > legacyPayments) return false;
    for (const f of d.statementImportFiles) ref(m.batchMap, f.batchId);
    for (const b of d.statementImportBatches) {
      if (b.status === 'REVERTED' || b.status === 'ARCHIVED') continue;
      try {
        remapHistory(b.summaryJson, m);
      } catch (error) {
        if (!archiveBrokenHistory) throw error;
        b.status = 'ARCHIVED';
      }
    }
    for (const b of d.budgets) ref(m.catMap, b.categoryId);
    for (const a of d.attachments) ref(m.txMap, a.transactionId);
    for (const r of d.recurrenceRules) {
      ref(m.catMap, r.categoryId);
      ref(m.accMap, r.accountId);
      ref(m.cardMap, r.creditCardId);
    }
    for (const t of d.transactions) {
      ref(m.accMap, t.sourceAccountId);
      ref(m.accMap, t.destinationAccountId);
      ref(m.cardMap, t.creditCardId);
      ref(m.invMap, t.paymentInvoiceId);
      ref(m.forecastMap, t.forecastId);
      ref(m.catMap, t.categoryId);
      ref(m.instMap, t.installmentGroupId);
      ref(m.ruleMap, t.recurrenceRuleId);
      ref(m.batchMap, t.importBatchId);
      ref(m.fileMap, t.importFileId);
      if (
        t.invoiceId &&
        !d.creditCardInvoices.some((i) => i.id === t.invoiceId && i.creditCardId === t.creditCardId)
      )
        return false;
    }
    return true;
  } catch {
    return false;
  }
}
