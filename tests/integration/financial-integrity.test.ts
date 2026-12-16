import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { prisma as db } from '@/shared/lib/prisma';
import {
  createTransactionForUser,
  updateTransactionForUser,
} from '@/features/transactions/services/transaction-mutations';
import { getMonthSummary, getAccountsWithBalances, getCreditCardsWithSummary } from '@/features/analytics';
import { payCreditCardInvoiceForUser } from '@/features/accounts/services/account-card-mutations';
import { importUserSnapshot } from '@/features/dashboard/services/snapshot-import';
import { exportUserSnapshot } from '@/features/dashboard/services/snapshot-export';
import { revertStatementImportBatchAction } from '@/features/reconciliation/actions/reconciliation-confirm.actions';
import { loadSerializedDashboardData } from '@/features/analytics/services/dashboard-data-loader';
import { changeForecast } from '@/features/planning/actions/value-forecast.actions';
import { remainingForecasts, closeTargets } from '@/features/planning/services/forecast-balances';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth', () => ({ requireAuthenticatedUser: () => ({ id: userId }) }));
vi.mock('@/features/ai-copilot/rag', () => ({ syncUserFinancialKnowledge: async () => {} }));
const userId = crypto.randomUUID();
const item = {
  description: 'Compra',
  amountRaw: '100',
  date: '2026-12-05',
  type: 'EXPENSE',
  nature: 'VARIABLE',
  status: 'COMPLETED',
  paymentTarget: 'ACCOUNT',
  sourceAccountId: '',
};
const buy = { ...item, paymentTarget: 'CREDIT_CARD', creditCardId: '' };
beforeEach(async () => {
  await db.user.create({
    data: { id: userId, email: userId + '@local.test', passwordHash: 'test', name: 'Teste' },
  });
  item.sourceAccountId = (
    await db.account.create({ data: { userId, name: 'Conta', type: 'CASH', initialBalanceInCents: 100000 } })
  ).id;
  buy.creditCardId = (
    await db.creditCard.create({
      data: { userId, name: 'Card', brand: 'Visa', closingDay: 25, dueDay: 5, limitInCents: 100000 },
    })
  ).id;
});
afterEach(async () => {
  vi.useRealTimers();
  await db.user.delete({ where: { id: userId } });
});
it('liquida uma única vez e mantém o limite parcial', async () => {
  await createTransactionForUser(userId, buy);
  const pay = {
    creditCardId: buy.creditCardId,
    sourceAccountId: item.sourceAccountId,
    month: 12,
    year: 2026,
  };
  expect(
    (
      await payCreditCardInvoiceForUser(userId, {
        ...pay,
        paymentKey: crypto.randomUUID(),
        amountInCents: 1000,
        expectedInCents: 10000,
      })
    ).ok,
  ).toBe(true);
  expect((await getCreditCardsWithSummary(userId, 12, 2026))[0].usedLimitInCents).toBe(9000);
  const results = await Promise.all([
    payCreditCardInvoiceForUser(userId, { ...pay, paymentKey: crypto.randomUUID() }),
    payCreditCardInvoiceForUser(userId, { ...pay, paymentKey: crypto.randomUUID() }),
  ]);
  expect(results.filter((x) => x.ok)).toHaveLength(1);
  expect((await getAccountsWithBalances(userId))[0].currentBalanceInCents).toBe(90000);
  expect((await createTransactionForUser(userId, buy)).ok).toBe(false);
});
it('desfaz todas as parcelas se a segunda fatura estiver paga', async () => {
  await db.creditCardInvoice.create({
    data: { creditCardId: buy.creditCardId, month: 1, year: 2027, status: 'PAID' },
  });
  expect((await createTransactionForUser(userId, { ...buy, installments: 3 })).ok).toBe(false);
  expect(await db.installmentGroup.count({ where: { userId } })).toBe(0);
  expect(await db.transaction.count({ where: { userId } })).toBe(0);
});
it('preserva a competência da parcela mesmo depois do fechamento', async () => {
  const result = await createTransactionForUser(userId, { ...buy, date: '2026-01-26', installments: 3 });
  if (!result.ok) throw Error(result.error);
  const id = result.createdIds[1];
  expect(
    (
      await updateTransactionForUser(userId, {
        ...buy,
        amountRaw: '33,33',
        date: '2026-03-26',
        id,
        description: 'Nova',
      })
    ).ok,
  ).toBe(true);
  expect(
    (await db.transaction.findUniqueOrThrow({ where: { id }, include: { invoice: true } })).invoice?.month,
  ).toBe(3);
});
it('rejeita arquivos incompletos e preserva o lançamento anterior ao reverter lote misto restaurado', async () => {
  await createTransactionForUser(userId, item);
  const t = await db.transaction.findFirstOrThrow({ where: { userId } });
  const b = await db.statementImportBatch.create({
    data: {
      userId,
      createdTransactionsCount: 1,
      reconciledCount: 1,
      summaryJson: JSON.stringify({
        updatedInvoices: [],
        updatedTransactions: [
          {
            id: t.id,
            previousStatus: 'PENDING',
            previousDate: t.date,
            previousAmountInCents: 9900,
            previousDescription: 'Antes',
            previousSourceAccountId: t.sourceAccountId,
            previousImportBatchId: null,
          },
        ],
      }),
    },
  });
  await db.transaction.update({ where: { id: t.id }, data: { importBatchId: b.id } });
  await db.transaction.create({
    data: {
      userId,
      description: 'Novo',
      amountInCents: 12,
      type: 'EXPENSE',
      sourceAccountId: t.sourceAccountId,
      date: t.date,
      importBatchId: b.id,
    },
  });
  const { snapshot } = await exportUserSnapshot(userId);
  expect((await importUserSnapshot(userId, { ...snapshot, data: {} })).ok).toBe(false);
  expect(
    (await importUserSnapshot(userId, { ...snapshot, data: { ...snapshot.data, accounts: [] } })).ok,
  ).toBe(false);
  expect(await db.transaction.count({ where: { userId } })).toBe(2);
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
  const batch = await db.statementImportBatch.findFirstOrThrow({ where: { userId } });
  expect((await revertStatementImportBatchAction(batch.id)).ok).toBe(true);
  expect(await db.transaction.findMany({ where: { userId } })).toMatchObject([
    { description: 'Antes', amountInCents: 9900, status: 'PENDING', importBatchId: null },
  ]);
});
it('separa pendências, deduz realizações, congela meta vencida e bloqueia autotransferência', async () => {
  expect(
    (
      await createTransactionForUser(userId, {
        ...item,
        type: 'TRANSFER',
        destinationAccountId: item.sourceAccountId,
      })
    ).ok,
  ).toBe(false);
  await createTransactionForUser(userId, { ...item, status: 'PENDING' });
  expect((await getMonthSummary(userId, 12, 2026)).totalExpenseInCents).toBe(0);
  const result = await createTransactionForUser(userId, item);
  if (!result.ok) throw Error(result.error);
  const f = await db.valueForecastItem.create({
    data: { userId, title: 'Gasto', type: 'EXPENSE', amountInCents: 15000, expectedDate: new Date() },
  });
  expect(await changeForecast(f.id, 'link', result.createdIds[0])).toBe(true);
  expect((await remainingForecasts(userId))[0].amountInCents).toBe(5000);
  const target = await db.balanceTargetCheck.create({
    data: { userId, title: 'Meta', plannedBalanceInCents: 100000, targetDate: new Date('2025-12-01T12:00Z') },
  });
  await closeTargets(userId, [target], await getAccountsWithBalances(userId));
  expect(target.actualBalanceInCents).toBe(100000);
});
it('abre o ciclo vigente e entrega somente metadados dos 30 comprovantes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T12:00Z'));
  const user = await db.user.update({
    where: { id: userId },
    data: { settings: { create: { fiscalMonthStartDay: 20 } } },
    include: { settings: true },
  });
  await createTransactionForUser(userId, item);
  const t = await db.transaction.findFirstOrThrow({ where: { userId } });
  await db.attachment.createMany({
    data: Array.from({ length: 30 }, () => ({
      transactionId: t.id,
      fileName: 'a.png',
      mimeType: 'image/png',
      sizeInBytes: 75000,
      fileDataUrl: 'data:image/png;base64,' + 'A'.repeat(100000),
    })),
  });
  const data = await loadSerializedDashboardData({ user, resolvedParams: {} });
  expect(data.selectedMonth).toBe(11);
  expect(data.transactions[0].attachments).toHaveLength(30);
  expect(JSON.stringify(data).length).toBeLessThan(50000);
});

import { runIntelligentReconciliationPipeline } from '@/features/reconciliation/engine';
import { confirmStatementImportBatchAction } from '@/features/reconciliation/actions/reconciliation-confirm.actions';
import { adjustInvoice } from '@/features/credit-cards/actions/credit-cards.actions';
import { retryBatchAction } from '@/features/ai-agent/actions/agent.actions';
import { occurrenceDays } from '@/features/planning/domain/recurrence-month-skip';
import { cashCalendar } from '@/features/planning/domain/cash-calendar';
import {
  saveCategoryForUser,
  saveRecurrenceRuleForUser,
} from '@/features/planning/services/planning-mutations';
import { archiveOrDeleteAccountForUser } from '@/features/accounts/services/account-card-mutations';
import { restoreAccount } from '@/features/accounts/actions/accounts.actions';

it('exige revisão e simula o lote sem persistir a baixa parcial', async () => {
  await createTransactionForUser(userId, buy);
  const invoice = await db.creditCardInvoice.findFirstOrThrow({ where: { creditCardId: buy.creditCardId } });
  const plan = await runIntelligentReconciliationPipeline({
    files: [
      {
        fileId: 'f',
        fileName: 'p.csv',
        content: 'Data;Descrição;Valor\n16/12/2026;PAGAMENTO DE FATURA NUBANK;-10,00',
      },
    ],
    categories: [],
    recurrenceRules: [],
    existingTransactions: [],
    existingInvoices: [
      { ...invoice, status: 'OPEN', creditCardName: 'Card', totalAmountInCents: 10000, dueDay: 5 },
    ],
  });
  const line = plan.items[0];
  expect(line).toMatchObject({
    decisionType: 'PAY_CREDIT_CARD_INVOICE',
    requiresUserAttention: true,
    selectedForImport: false,
  });
  line.selectedForImport = true;
  const payload = {
    targetType: 'ACCOUNT' as const,
    sourceAccountId: item.sourceAccountId,
    files: plan.files,
    items: plan.items,
  };
  expect((await confirmStatementImportBatchAction(payload)).ok).toBe(false);
  line.invoiceReviewed = true;
  expect((await confirmStatementImportBatchAction(payload, true)).preview).toMatchObject({
    before: 100000,
    after: 99000,
    created: 1,
    changed: 1,
  });
  expect(await db.statementImportBatch.count({ where: { userId } })).toBe(0);
  const result = await confirmStatementImportBatchAction(payload);
  expect(result.ok).toBe(true);
  expect((await getCreditCardsWithSummary(userId, 12, 2026))[0].currentInvoiceInCents).toBe(9000);
  expect((await confirmStatementImportBatchAction(payload)).ok).toBe(false);
  expect((await revertStatementImportBatchAction(result.batchId!)).ok).toBe(true);
  expect((await getCreditCardsWithSummary(userId, 12, 2026))[0].currentInvoiceInCents).toBe(10000);
});
it('antecipa, aplica crédito, paga e estorna sem duplicar', async () => {
  const result = await createTransactionForUser(userId, { ...buy, installments: 2 });
  if (!result.ok) throw Error(result.error);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'advance', result.createdIds[1])).toBe(true);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'credit', '5,00')).toBe(true);
  const paid = await payCreditCardInvoiceForUser(userId, {
    paymentKey: crypto.randomUUID(),
    creditCardId: buy.creditCardId,
    month: 12,
    year: 2026,
    sourceAccountId: item.sourceAccountId,
  });
  if (!paid.ok) throw Error(paid.error);
  expect(paid.paidAmountInCents).toBe(9500);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'reverse', paid.paymentTransactionId)).toBe(true);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'reverse', paid.paymentTransactionId)).toBe(false);
  expect((await getAccountsWithBalances(userId))[0].currentBalanceInCents).toBe(100000);
});
it('retoma somente falhas confirmadas do lote uma vez', async () => {
  const entries = ['Preservada', 'Retomada'].map((name) => ({
    title: name,
    toolName: 'upsert_category',
    params: { name, type: 'EXPENSE' },
  }));
  const log = await db.agentActionAuditLog.create({
    data: {
      userId,
      runId: 'test',
      idempotencyKey: crypto.randomUUID(),
      status: 'SUCCEEDED',
      toolName: 'batch_mutations',
      modality: 'AUTONOMOUS',
      riskLevel: 'L2',
      paramsJson: JSON.stringify({ items: entries }),
      afterStateJson: JSON.stringify({ results: [{ ok: true }, { ok: false, retryable: true }] }),
    },
  });
  expect(await retryBatchAction(log.id)).toBe(true);
  expect(await retryBatchAction(log.id)).toBe(false);
  expect(await db.category.findMany({ where: { userId } })).toMatchObject([{ name: 'Retomada' }]);
});
it('agrega a subcategoria, projeta recorrências e recupera conta arquivada', async () => {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { settings: true } });
  const parent = await db.category.create({ data: { userId, name: 'Casa', type: 'EXPENSE' } });
  await saveCategoryForUser(userId, {
    name: 'Água',
    type: 'EXPENSE',
    defaultNature: 'VARIABLE',
    parentId: parent.id,
  });
  const child = await db.category.findFirstOrThrow({ where: { userId, parentId: parent.id } });
  await db.budget.create({
    data: { userId, categoryId: parent.id, maxAmountInCents: 20000, month: 12, year: 2026 },
  });
  await createTransactionForUser(userId, { ...item, categoryId: child.id });
  await saveRecurrenceRuleForUser(userId, {
    description: 'Transporte',
    type: 'EXPENSE',
    nature: 'STATIC',
    frequency: 'WEEKLY',
    anchorDate: '2026-12-01',
    amountRaw: '300',
  });
  const props = await loadSerializedDashboardData({ user, resolvedParams: { month: '12', year: '2026' } });
  expect(props.budgets[0].spentInCents).toBe(10000);
  expect(cashCalendar(props, 90000, '2026-12-01').find((d) => d.balance < 0)?.date).toBe('2026-12-22');
  expect(occurrenceDays({ frequency: 'BIWEEKLY', anchorDate: '2026-12-01' }, 2026, 12)).toEqual([1, 16, 31]);
  expect(occurrenceDays({ frequency: 'YEARLY', anchorDate: '2024-02-29' }, 2026, 2)).toEqual([28]);
  await archiveOrDeleteAccountForUser(userId, item.sourceAccountId);
  await restoreAccount(item.sourceAccountId);
  expect((await getAccountsWithBalances(userId))[0]).toMatchObject({
    currentBalanceInCents: 90000,
    isArchived: false,
  });
});

import { deleteTransactionForUser } from '@/features/transactions/services/transaction-mutations';
import { upsertBalanceTargetExecutor as targets } from '@/features/ai-agent/tools/tool-executors-planning';
import { upsertValueForecastExecutor as forecast } from '@/features/ai-agent/tools/tool-executors-rules-forecast';

async function create(data: unknown) {
  const result = await createTransactionForUser(userId, data);
  if (!result.ok) throw Error(result.error);
  return result.createdIds;
}
async function statement(sourceAccountId: string) {
  const rows = await db.transaction.findMany({ where: { userId } });
  const plan = await runIntelligentReconciliationPipeline({
    target: { sourceAccountId },
    files: [
      {
        fileId: 'csv',
        fileName: 'teste.csv',
        content: 'Data;Descrição;Valor\n05/12/2026;MERCADO PAO DE ACUCAR;-100,00',
      },
    ],
    categories: [],
    recurrenceRules: [],
    existingTransactions: rows.map((t) => ({
      ...t,
      type: 'EXPENSE' as const,
      nature: 'VARIABLE' as const,
      status: t.status as 'PENDING' | 'COMPLETED',
      categoryName: null,
      date: t.date.toISOString().slice(0, 10),
    })),
  });
  return { targetType: 'ACCOUNT' as const, sourceAccountId, files: plan.files, items: plan.items };
}
const store = 'Mercado Pao de Acucar';
it('restringe a sugestão e a confirmação à conta selecionada, inclusive ao trocar o destino', async () => {
  const second = await db.account.create({ data: { name: 'Segunda', userId } });
  const [id] = await create({ ...item, status: 'PENDING', description: store });
  await create({ ...buy, description: store });
  const stale = await statement(item.sourceAccountId);
  expect(stale.items[0].matchedTransactionId).toBe(id);
  stale.sourceAccountId = second.id;
  expect((await confirmStatementImportBatchAction(stale)).ok).toBe(false);
  const fresh = await statement(second.id);
  expect(fresh.items[0].matchedTransactionId).toBeFalsy();
  expect(fresh.items[0].alternativeCandidates).toHaveLength(0);
  expect((await confirmStatementImportBatchAction(fresh, true)).preview).toMatchObject({
    before: 0,
    after: -10000,
  });
  expect((await confirmStatementImportBatchAction(fresh)).ok).toBe(true);
  const accounts = await getAccountsWithBalances(userId);
  expect(accounts.find((a) => a.id === item.sourceAccountId)?.currentBalanceInCents).toBe(100000);
  expect(accounts.find((a) => a.id === second.id)?.currentBalanceInCents).toBe(-10000);
});
async function reconcile(createNew = false) {
  if (!createNew) await create({ ...item, status: 'PENDING', description: store });
  const payload = await statement(item.sourceAccountId);
  const result = await confirmStatementImportBatchAction(payload);
  if (!result.batchId) throw Error(result.error);
  const row = await db.transaction.findFirstOrThrow({ where: { userId, importBatchId: result.batchId } });
  return { id: row.id, batchId: result.batchId };
}
it('bloqueia exclusão de conciliado e permite reverter após exportar e restaurar', async () => {
  const { id } = await reconcile();
  expect((await deleteTransactionForUser(userId, id)).ok).toBe(false);
  const { snapshot } = await exportUserSnapshot(userId);
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
  const batch = await db.statementImportBatch.findFirstOrThrow({ where: { userId } });
  expect((await revertStatementImportBatchAction(batch.id)).ok).toBe(true);
  expect(await db.transaction.findFirst({ where: { userId } })).toMatchObject({
    status: 'PENDING',
    description: store,
  });
});
it('arquiva o histórico antigo que perdeu referências sem descartar movimentos válidos', async () => {
  const { id } = await reconcile();
  await db.transaction.delete({ where: { id } });
  await create({ ...item, description: 'Preservada' });
  const { snapshot } = await exportUserSnapshot(userId);
  expect(snapshot.data.statementImportBatches[0].status).toBe('ARCHIVED');
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
  expect(await db.transaction.findFirst({ where: { userId } })).toMatchObject({ description: 'Preservada' });
});
it.each([true, false])('preserva edições feitas após confirmar o lote (novo = %s)', async (novo) => {
  const { id, batchId } = await reconcile(novo);
  expect(
    (await updateTransactionForUser(userId, { ...item, id, amountRaw: '200', description: 'Corrigido' })).ok,
  ).toBe(true);
  expect((await revertStatementImportBatchAction(batchId)).ok).toBe(false);
  expect(await db.transaction.findUnique({ where: { id } })).toMatchObject({
    amountInCents: 20000,
    description: 'Corrigido',
    importBatchId: batchId,
  });
});
const cardSummary = async (month = 12, year = 2026) =>
  (await getCreditCardsWithSummary(userId, month, year))[0];
it('rejeita baixa fictícia antes de substituir a base e aceita crédito integral', async () => {
  await create(buy);
  const { snapshot } = await exportUserSnapshot(userId);
  snapshot.data.creditCardInvoices[0].status = 'PAID';
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(false);
  expect((await cardSummary()).usedLimitInCents).toBe(10000);
  snapshot.data.creditCardInvoices[0].paidAmountInCents = 10000;
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(false);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'credit', '100')).toBe(true);
  expect((await importUserSnapshot(userId, (await exportUserSnapshot(userId)).snapshot)).ok).toBe(true);
  expect((await cardSummary()).usedLimitInCents).toBe(0);
});
it('não gera caixa com créditos ao editar, excluir ou antecipar parcela', async () => {
  const ids = await create({ ...buy, installments: 2 });
  expect(await adjustInvoice(buy.creditCardId, 1, 2027, 'credit', '20')).toBe(true);
  expect(
    (await updateTransactionForUser(userId, { ...buy, id: ids[1], amountRaw: '10', date: '2027-01-05' })).ok,
  ).toBe(false);
  expect((await deleteTransactionForUser(userId, ids[1])).ok).toBe(false);
  expect((await deleteTransactionForUser(userId, ids[0], true)).ok).toBe(false);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'advance', ids[1])).toBe(false);
  expect((await cardSummary(1, 2027)).currentInvoiceInCents).toBe(3000);
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { settings: true } });
  const props = await loadSerializedDashboardData({ user, resolvedParams: { month: '12', year: '2026' } });
  props.creditCards[0].outstanding = [{ date: '2027-01-05', value: -4000 }];
  expect(cashCalendar(props, 0, '2026-12-01').at(-1)?.balance).toBe(0);
});
it('reserva as ocorrências semanais restantes conforme o fechamento do cartão', async () => {
  await saveRecurrenceRuleForUser(userId, {
    description: 'Taxi',
    type: 'EXPENSE',
    nature: 'STATIC',
    frequency: 'WEEKLY',
    anchorDate: '2026-12-01',
    amountRaw: '10',
    creditCardId: buy.creditCardId,
  });
  const rule = await db.recurrenceRule.findFirstOrThrow({ where: { userId } });
  // 1, 8, 15 e 22 em dezembro. Dia 29 passa para a fatura de janeiro.
  expect((await cardSummary()).usedLimitInCents).toBe(4000);
  const [id] = await create({ ...buy, amountRaw: '10', date: '2026-12-01' });
  await db.transaction.update({ where: { id }, data: { recurrenceRuleId: rule.id } });
  expect(await cardSummary()).toMatchObject({ usedLimitInCents: 4000, linkedStaticRulesInCents: 3000 });
  expect((await cardSummary(1, 2027)).linkedStaticRulesInCents).toBe(4000);
});
it('reconhece reenvio mesmo após ajuste e permite novo pagamento intencional igual', async () => {
  await create(buy);
  const p = {
    creditCardId: buy.creditCardId,
    sourceAccountId: item.sourceAccountId,
    month: 12,
    year: 2026,
    amountInCents: 1000,
    expectedInCents: 10000,
    paymentKey: crypto.randomUUID(),
  };
  const first = await payCreditCardInvoiceForUser(userId, p);
  expect(first.ok).toBe(true);
  expect(await adjustInvoice(buy.creditCardId, 12, 2026, 'charge', '10')).toBe(true);
  expect(await payCreditCardInvoiceForUser(userId, p)).toEqual(first);
  expect((await cardSummary()).paid).toBe(1000);
  expect((await payCreditCardInvoiceForUser(userId, { ...p, amountInCents: 500 })).ok).toBe(false);
  expect((await payCreditCardInvoiceForUser(userId, { ...p, paymentKey: crypto.randomUUID() })).ok).toBe(
    true,
  );
  expect((await cardSummary()).paid).toBe(2000);
});
it('mantém o saldo histórico ao renomear, recalcula ao mudar data e restaura ao desfazer', async () => {
  const t = await db.balanceTargetCheck.create({
    data: {
      userId,
      title: 'Janeiro',
      plannedBalanceInCents: 100000,
      targetDate: new Date('2025-01-15T12:00Z'),
      actualBalanceInCents: 90000,
    },
  });
  const p = await targets.preparePreview(userId, { matchTitle: t.title, title: 'Janeiro corrigido' });
  expect((await targets.executeAndVerify(userId, p.normalizedParams)).ok).toBe(true);
  const rows = await db.balanceTargetCheck.findMany({ where: { userId } });
  await closeTargets(userId, rows, await getAccountsWithBalances(userId));
  expect(rows[0].actualBalanceInCents).toBe(90000);
  const change = await targets.preparePreview(userId, {
    matchTitle: rows[0].title,
    targetDate: '2025-01-16',
  });
  const res = await targets.executeAndVerify(userId, change.normalizedParams);
  expect(res.afterState).toMatchObject({ actualBalanceInCents: null });
  await targets.rollback!(userId, change.beforeState, res.afterState);
  expect(await db.balanceTargetCheck.findUnique({ where: { id: t.id } })).toMatchObject({
    actualBalanceInCents: 90000,
    targetDate: t.targetDate,
  });
});
it.each([{ type: 'INCOME' }, { amountBRL: 90 }])(
  'valida o realizado na prévia e na confirmação da previsão %o',
  async (patch) => {
    const t = await db.valueForecastItem.create({
      data: {
        userId,
        title: 'Mercado',
        amountInCents: 20000,
        type: 'EXPENSE',
        expectedDate: new Date('2026-12-05T12:00Z'),
      },
    });
    const [id] = await create(item);
    const request = { matchTitle: t.title, ...patch };
    const stale = await forecast.preparePreview(userId, request);
    await changeForecast(t.id, 'link', id);
    await expect(forecast.preparePreview(userId, request)).rejects.toThrow(/Desvincule/);
    expect((await forecast.executeAndVerify(userId, stale.normalizedParams)).ok).toBe(false);
    expect((await remainingForecasts(userId))[0]).toMatchObject({
      type: 'EXPENSE',
      realized: 10000,
      amountInCents: 10000,
    });
    const valid = await forecast.preparePreview(userId, { matchTitle: t.title, amountBRL: 150 });
    expect((await forecast.executeAndVerify(userId, valid.normalizedParams)).ok).toBe(true);
    expect((await remainingForecasts(userId))[0].amountInCents).toBe(5000);
  },
);

it('deduplica pagamentos simultâneos sem saldo esperado e mantém a chave após restauração', async () => {
  await create(buy);
  const request = {
    creditCardId: buy.creditCardId,
    sourceAccountId: item.sourceAccountId,
    month: 12,
    year: 2026,
    amountInCents: 1000,
    paymentKey: crypto.randomUUID(),
  };
  const attempts = await Promise.all([
    payCreditCardInvoiceForUser(userId, request),
    payCreditCardInvoiceForUser(userId, request),
  ]);
  expect(attempts[0].ok).toBe(true);
  expect(attempts[1]).toEqual(attempts[0]);
  expect((await cardSummary()).paid).toBe(1000);
  const { snapshot } = await exportUserSnapshot(userId);
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
  const [account] = await getAccountsWithBalances(userId);
  const card = await cardSummary();
  expect(
    (
      await payCreditCardInvoiceForUser(userId, {
        ...request,
        creditCardId: card.id,
        sourceAccountId: account.id,
      })
    ).ok,
  ).toBe(true);
  expect((await cardSummary()).paid).toBe(1000);
  expect((await getAccountsWithBalances(userId))[0].currentBalanceInCents).toBe(99000);
});
it('aceita pagamentos legados sem vínculo quando há débito correspondente', async () => {
  await create(buy);
  const p = {
    creditCardId: buy.creditCardId,
    sourceAccountId: item.sourceAccountId,
    month: 12,
    year: 2026,
    paymentKey: crypto.randomUUID(),
  };
  expect((await payCreditCardInvoiceForUser(userId, p)).ok).toBe(true);
  const { snapshot } = await exportUserSnapshot(userId);
  const debit = snapshot.data.transactions.find((t) => t.paymentInvoiceId)!;
  debit.paymentInvoiceId = null;
  debit.paymentKey = null;
  expect((await importUserSnapshot(userId, snapshot)).ok).toBe(true);
  expect((await cardSummary()).currentInvoiceStatus).toBe('PAID');
});
