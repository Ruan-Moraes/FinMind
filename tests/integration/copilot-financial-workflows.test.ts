import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { prisma as db } from '@/shared/lib/prisma';
import { getMutationToolExecutor } from '@/features/ai-agent/tools/tool-dispatcher';
import {
  executeReadAnalyticsTool,
  loadAnalyticsExecutionContext,
} from '@/features/ai-agent/tools/tool-executors-analytics';
import { composeAgentTurnFromTools } from '@/features/ai-agent/services/agent-tool-plan-builder';
import {
  confirmAndExecuteAgentAction,
  rollbackAgentExecutionAction,
} from '@/features/ai-agent/actions/agent.actions';
import { getAccountsWithBalances } from '@/features/analytics';
import { remainingForecasts } from '@/features/planning/services/forecast-balances';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth', () => ({ requireAuthenticatedUser: () => ({ id: userId }) }));
vi.mock('@/features/ai-copilot/rag', () => ({ syncUserFinancialKnowledge: async () => {} }));
const userId = crypto.randomUUID();
let accountId = '';
const base = {
  userId,
  type: 'EXPENSE',
  description: 'Teste',
  date: new Date('2026-12-10T12:00Z'),
  amountInCents: 10000,
};
beforeEach(async () => {
  await db.user.create({
    data: {
      id: userId,
      email: userId + '@finmind.test',
      name: 'Teste',
      passwordHash: 'fake',
      settings: { create: { theme: 'LIGHT', fiscalMonthStartDay: 5 } },
    },
  });
  accountId = (
    await db.account.create({
      data: { userId, name: 'Conta', type: 'CHECKING', initialBalanceInCents: 50000 },
    })
  ).id;
});
afterEach(async () => {
  await db.user.delete({ where: { id: userId } });
});
const read = async (name: string, args = {}) =>
  executeReadAnalyticsTool(name, args, await loadAnalyticsExecutionContext(userId, 12, 2026));
async function preview(name: string, args: Record<string, unknown>, userMessage?: string) {
  const result = await composeAgentTurnFromTools({
    userId,
    userMessage,
    runId: crypto.randomUUID(),
    actionTools: [{ name, args }],
    contentBlocks: [],
    interactionMode: 'FAST',
    llmNarrative: '',
    executionMode: 'LIVE_AGENT_TOOLS',
    providerLabel: 'Teste',
    modelLabel: 'Teste',
    systemSources: [],
    apiWarning: null,
  });
  expect(result.pendingMutation, result.narrative).toBeTruthy();
  return result.pendingMutation!.auditLogId;
}
async function confirm(log: string) {
  expect(await confirmAndExecuteAgentAction(log)).toMatchObject({ ok: true, verified: true });
}
async function undo(log: string) {
  expect(await rollbackAgentExecutionAction(log)).toMatchObject({ ok: true });
}
it('restringe a prévia e o desfazer de preferências aos campos pedidos', async () => {
  const log = await preview(
    'update_user_preferences',
    {
      density: 'COMPACT',
      theme: 'SYSTEM',
      fiscalMonthStartDay: 1,
      holidayCity: '',
      hideValuesByDefault: true,
    },
    'Altere apenas a densidade para compacta, sem mudar o tema nem o ciclo.',
  );
  await confirm(log);
  expect(await db.userSettings.findUnique({ where: { userId } })).toMatchObject({
    density: 'COMPACT',
    theme: 'LIGHT',
    fiscalMonthStartDay: 5,
    hideValuesByDefault: false,
  });
  await db.userSettings.update({ where: { userId }, data: { theme: 'DARK' } });
  await undo(log);
  expect(await db.userSettings.findUnique({ where: { userId } })).toMatchObject({
    density: 'COMFORTABLE',
    theme: 'DARK',
  });
});
it('encontra IDs após 120 itens e separa pendências, edição e desfazer', async () => {
  await db.transaction.createMany({ data: Array.from({ length: 121 }, () => base) });
  const tx = await db.transaction.create({
    data: { ...base, sourceAccountId: accountId, amountInCents: 123, description: 'Café' },
  });
  await db.transaction.create({ data: { ...base, description: 'Café', status: 'PENDING' } });
  expect(await read('query_expenses_and_transactions', { groupBy: 'TYPE', limit: 1 })).toMatchObject({
    nextOffset: 1,
    groups: [{ label: 'EXPENSE', count: 122, amountInCents: 1210123 }],
  });
  expect(await read('query_expenses_and_transactions', { searchQuery: 'café' })).toMatchObject({
    matchedCount: 1,
    filteredTotalInCents: 123,
    transactions: [{ id: tx.id }],
  });
  expect(await read('query_expenses_and_transactions', { status: 'PENDING' })).toMatchObject({
    matchedCount: 1,
    filteredTotalInCents: 10000,
  });
  const log = await preview(
    'update_transaction',
    { transactionId: tx.id, description: 'Novo', matchDate: '', matchAmountBRL: 0 },
    'Edite a descrição',
  );
  await confirm(log);
  await undo(log);
  expect(await db.transaction.findUnique({ where: { id: tx.id } })).toMatchObject({
    description: 'Café',
    amountInCents: 123,
  });
});
it('pagamento parcial confirmado duas vezes debita uma vez, permite estorno e desfazer', async () => {
  const card = await db.creditCard.create({ data: { userId, name: 'Cartão' } });
  const invoice = await db.creditCardInvoice.create({
    data: { creditCardId: card.id, year: 2026, month: 12 },
  });
  const invoiceId = invoice.id;
  await db.transaction.create({ data: { ...base, creditCardId: card.id, invoiceId } });
  const args = { cardName: card.name, month: 12, year: 2026, accountName: 'Conta', amountBRL: 10 };
  const balance = async () => (await getAccountsWithBalances(userId))[0].currentBalanceInCents;
  const log = await preview('pay_credit_card_invoice', args);
  expect(await balance()).toBe(50000);
  await confirm(log);
  await confirm(log);
  expect(await balance()).toBe(49000);
  const payment = await db.transaction.findFirstOrThrow({ where: { userId, paymentInvoiceId: invoiceId } });
  const reverse = await preview('adjust_invoice', { invoiceId, mode: 'reverse', transactionId: payment.id });
  await confirm(reverse);
  expect(await balance()).toBe(50000);
  await undo(reverse);
  await expect(
    getMutationToolExecutor('pay_credit_card_invoice')!.preparePreview(userId, { ...args, amountBRL: 91 }),
  ).rejects.toThrow();
  await undo(log);
  expect(await balance()).toBe(50000);
  for (const mode of ['credit', 'charge']) {
    const adj = await preview('adjust_invoice', { invoiceId, mode, amountBRL: 12.34 });
    await confirm(adj);
    expect(
      await db.transaction.aggregate({ where: { invoiceId }, _sum: { amountInCents: true } }),
    ).toMatchObject({ _sum: { amountInCents: mode === 'credit' ? 8766 : 11234 } });
    await undo(adj);
  }
});
it('antecipa e restaura uma parcela futura', async () => {
  const card = await db.creditCard.create({ data: { userId, name: 'Visa' } });
  const [current, future] = await Promise.all(
    [1, 2].map((month) =>
      db.creditCardInvoice.create({ data: { creditCardId: card.id, month, year: 2027 } }),
    ),
  );
  const group = await db.installmentGroup.create({
    data: { userId, description: 'Teste', totalAmountInCents: 20000, totalInstallments: 2 },
  });
  const t = await db.transaction.create({
    data: { ...base, invoiceId: future.id, creditCardId: card.id, installmentGroupId: group.id },
  });
  const log = await preview('adjust_invoice', {
    invoiceId: current.id,
    mode: 'advance',
    transactionId: t.id,
  });
  await confirm(log);
  expect(await db.transaction.count({ where: { invoiceId: current.id } })).toBe(1);
  await undo(log);
  expect(await db.transaction.count({ where: { invoiceId: future.id } })).toBe(1);
});
it('vínculo parcial, desvinculação, cancelamento e reabertura com validação de saldo', async () => {
  const item = await db.valueForecastItem.create({
    data: { userId, title: 'Conta de luz', amountInCents: 12000, type: 'EXPENSE', expectedDate: base.date },
  });
  const t = await db.transaction.create({ data: base });
  const args = { forecastId: item.id, transactionId: t.id, mode: 'link' };
  const stale = await preview('change_forecast', args);
  await db.transaction.update({ where: { id: t.id }, data: { amountInCents: 8000 } });
  expect((await confirmAndExecuteAgentAction(stale)).ok).toBe(false);
  const link = await preview('change_forecast', args);
  await confirm(link);
  expect((await remainingForecasts(userId))[0].amountInCents).toBe(4000);
  const unlink = await preview('change_forecast', { ...args, mode: 'unlink' });
  await confirm(unlink);
  await undo(unlink);
  await undo(link);
  for (const mode of ['cancel', 'reopen'])
    await confirm(await preview('change_forecast', { forecastId: item.id, mode }));
  expect((await remainingForecasts(userId))[0].amountInCents).toBe(12000);
});
it('preserva a hierarquia e a recorrência e permite desfazer', async () => {
  const parent = await db.category.create({ data: { userId, name: 'Casa' } });
  const cat = await preview('upsert_category', { name: 'Água', parentName: 'Casa' });
  await confirm(cat);
  expect(await db.category.count({ where: { userId, parentId: parent.id } })).toBe(1);
  for (const frequency of ['WEEKLY', 'BIWEEKLY', 'YEARLY']) {
    const rule = await preview('upsert_static_rule', {
      description: 'Leitura',
      type: 'EXPENSE',
      amountBRL: 20,
      frequency,
      anchorDate: '2026-12-17',
    });
    await confirm(rule);
    expect(await db.recurrenceRule.findFirst({ where: { userId } })).toMatchObject({
      frequency,
      anchorDate: '2026-12-17',
    });
    await undo(rule);
  }
  await undo(cat);
});
it('calendário de 90 dias sem gravar metas vencidas e arquivamento reversível', async () => {
  await db.balanceTargetCheck.create({
    data: { userId, title: 'Antiga', targetDate: new Date('2020-01-01'), plannedBalanceInCents: 1 },
  });
  await db.transaction.create({
    data: { ...base, date: new Date(), amountInCents: 60000, status: 'PENDING', sourceAccountId: accountId },
  });
  const result = await read('query_cash_calendar');
  expect(result.days).toHaveLength(90);
  expect(result.firstNegative).toMatchObject({ balance: -10000 });
  expect(
    (await db.balanceTargetCheck.findFirstOrThrow({ where: { userId } })).actualBalanceInCents,
  ).toBeNull();
  const log = await preview('set_account_archive', { accountId, archived: true });
  await confirm(log);
  expect(await db.account.count({ where: { userId, isArchived: true } })).toBe(1);
  await undo(log);
});

it('classificação pontual por ID respeita os registros já categorizados e rejeita prévia antiga', async () => {
  const t = await db.transaction.create({ data: base });
  const a = await db.category.create({ data: { userId, name: 'Casa' } });
  const args = { categoryName: 'Casa', transactionIds: [t.id], month: 0, year: 0, rememberForFuture: true };
  const log = await preview('categorize_transactions', args, 'Classifique somente este lançamento em Casa.');
  const saved = await db.agentActionAuditLog.findUniqueOrThrow({ where: { id: log } });
  expect(JSON.parse(saved.paramsJson).rememberForFuture).toBe(false);
  await db.transaction.update({ where: { id: t.id }, data: { categoryId: a.id } });
  expect((await confirmAndExecuteAgentAction(log)).ok).toBe(false);
  await expect(
    getMutationToolExecutor('categorize_transactions')!.preparePreview(userId, {
      categoryName: 'Casa',
      transactionIds: [t.id],
    }),
  ).rejects.toThrow(/já estão/);
});

it.each([
  ['MONTHLY', 'mensal'],
  ['WEEKLY', 'semanal'],
  ['BIWEEKLY', 'quinzenal'],
  ['YEARLY', 'anual'],
])('identifica a frequência %s sem misturar rótulos na prévia', async (frequency, label) => {
  const preview = await getMutationToolExecutor('upsert_static_rule')!.preparePreview(userId, {
    description: 'Feira',
    type: 'EXPENSE',
    amountBRL: 12.5,
    frequency,
    ...(frequency === 'MONTHLY' ? { dayOfMonth: 18 } : { anchorDate: '2026-12-18' }),
  });
  expect(preview.beforePreview[0].value).toBe('Nova regra ' + label);
  const due = preview.afterPreview.find((row) => row.label === 'Vencimento')!.value;
  expect(due.toLowerCase()).toBe(frequency === 'MONTHLY' ? 'dia 18' : label + ' desde 2026-12-18');
});

it('distingue a frequência original da proposta ao editar uma regra semanal', async () => {
  await db.recurrenceRule.create({
    data: { userId, type: 'EXPENSE', nature: 'STATIC', description: 'Feira', dayOfMonth: 18,
      amountInCents: 1250, frequency: 'WEEKLY', anchorDate: '2026-12-18' },
  });
  const plan = await getMutationToolExecutor('upsert_static_rule')!.preparePreview(userId, {
    matchDescription: 'Feira', frequency: 'BIWEEKLY',
  });
  expect(plan.beforePreview).toContainEqual({ label: 'Vencimento', value: 'Semanal desde 2026-12-18' });
  expect(plan.afterPreview).toContainEqual({ label: 'Vencimento', value: 'Quinzenal desde 2026-12-18' });
});

it('identifica valor e conta do ID selecionado entre lançamentos de mesma data e descrição', async () => {
  const other = await db.account.create({ data: { userId, name: 'Reserva', type: 'SAVINGS' } });
  await db.transaction.create({ data: { ...base, sourceAccountId: other.id } });
  const chosen = await db.transaction.create({ data: { ...base, sourceAccountId: accountId, amountInCents: 3289 } });
  const plan = await getMutationToolExecutor('update_transaction')!.preparePreview(userId, {
    transactionId: chosen.id, description: 'Revisado',
  });
  expect(plan.beforePreview).toContainEqual({ label: 'Valor', value: expect.stringMatching(/32,89/) });
  expect(plan.beforePreview).toContainEqual({ label: 'Conta', value: 'Conta' });
  expect(plan.afterPreview).toEqual([{ label: 'Descrição', value: 'Revisado' }]);
  expect(plan.normalizedParams.changes).toEqual({ description: 'Revisado' });
});

it('mostra o cartão e não duplica o valor original quando o valor é editado', async () => {
  const card = await db.creditCard.create({ data: { userId, name: 'Azul' } });
  const t = await db.transaction.create({ data: { ...base, creditCardId: card.id } });
  const plan = await getMutationToolExecutor('update_transaction')!.preparePreview(userId, {
    transactionId: t.id, amountBRL: 20,
  });
  expect(plan.beforePreview).toContainEqual({ label: 'Cartão', value: 'Azul' });
  expect(plan.beforePreview.filter((r) => r.label === 'Valor')).toEqual([
    { label: 'Valor', value: expect.stringMatching(/100,00/) },
  ]);
});

it('explica a falta de contas ativas também quando o modelo tenta a transferência diretamente', async () => {
  const tool = getMutationToolExecutor('create_transaction')!;
  const args = { type: 'TRANSFER', date: '2026-12-15', description: 'Reserva', amountBRL: 10 };
  await expect(tool.preparePreview(userId, args)).rejects.toThrow(/apenas uma conta ativa/);
  await db.account.update({ where: { id: accountId }, data: { isArchived: true } });
  await expect(tool.preparePreview(userId, args)).rejects.toThrow(/nenhuma conta ativa/);
});

it('identifica as duas pontas da transferência sem confundir a conta anterior e a nova', async () => {
  const destination = await db.account.create({ data: { userId, name: 'Reserva', type: 'SAVINGS' } });
  await db.account.create({ data: { userId, name: 'Carteira', type: 'CHECKING' } });
  const tx = await db.transaction.create({
    data: { ...base, type: 'TRANSFER', sourceAccountId: accountId, destinationAccountId: destination.id },
  });
  const plan = await getMutationToolExecutor('update_transaction')!.preparePreview(userId, {
    transactionId: tx.id, accountName: 'Carteira',
  });
  expect(plan.beforePreview.filter((row) => row.label.startsWith('Conta'))).toEqual([
    { label: 'Conta', value: 'Conta' },
    { label: 'Conta destino', value: 'Reserva' },
  ]);
  expect(plan.afterPreview).toEqual([{ label: 'Conta', value: 'Carteira' }]);
});
