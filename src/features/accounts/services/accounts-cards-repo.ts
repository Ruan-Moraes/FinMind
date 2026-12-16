import { invoicePeriod } from '@/features/credit-cards/domain/invoice-period';
import { prisma } from '@/shared/lib/prisma';
import {
  AccountWithBalance,
  CreditCardWithSummary,
  PortfolioGoalProgress,
} from '@/features/analytics/domain/finance-types';
import {
  computeCurrentNetWorthAndPace,
  computeSingleGoalProjection,
} from '@/features/planning/domain/goal-calculator';
import { resolveRecurrenceRuleDueDate } from '@/features/planning/domain/business-days';
import {
  isRuleSkippedInMonth,
  occurrenceDays,
  parseMonthlyOverrides,
  formatMonthKey,
} from '@/features/planning/domain/recurrence-month-skip';
import { resolveEffectiveRulesForMonth } from '@/features/planning/domain/recurrence-month-skip';

/**
 * RN-04: Saldo Atual = Saldo Inicial + Receitas Efetivadas - Despesas Efetivadas +/- Transferências
 */
export async function getAccountsWithBalances(userId: string): Promise<AccountWithBalance[]> {
  const [accounts, transactions] = await Promise.all([
    prisma.account.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.transaction.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        creditCardId: null,
      },
      select: {
        type: true,
        amountInCents: true,
        sourceAccountId: true,
        destinationAccountId: true,
      },
    }),
  ]);

  const net = new Map<string, number>();
  function add(id: string | null, value: number) {
    if (id) net.set(id, (net.get(id) ?? 0) + value);
  }
  for (const t of transactions) {
    add(t.sourceAccountId, t.type === 'INCOME' ? t.amountInCents : -t.amountInCents);
    if (t.type === 'TRANSFER') add(t.destinationAccountId, t.amountInCents);
  }
  return accounts.map((acc) => {
    const balance = acc.initialBalanceInCents + (net.get(acc.id) ?? 0);
    return {
      id: acc.id,
      name: acc.name,
      type: acc.type,
      initialBalanceInCents: acc.initialBalanceInCents,
      currentBalanceInCents: balance,
      color: acc.color,
      isArchived: acc.isArchived,
    };
  });
}

/**
 * RF-03 & RF-04: Resumo de cartões de crédito, faturas abertas e limite disponível.
 */
export async function getCreditCardsWithSummary(
  userId: string,
  month: number,
  year: number,
): Promise<CreditCardWithSummary[]> {
  const cards = await prisma.creditCard.findMany({
    where: { userId },
    include: {
      invoices: {
        include: {
          transactions: {
            select: {
              id: true,
              date: true,
              description: true,
              amountInCents: true,
              recurrenceRuleId: true,
              installmentGroupId: true,
            },
          },
        },
      },
      recurrenceRules: {
        where: { isActive: true, type: 'EXPENSE' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const holidays = cards.some((c) => c.recurrenceRules.some((r) => r.dayType === 'BUSINESS_DAY'))
    ? await prisma.holiday.findMany({ where: { userId, isActive: true } })
    : [];
  const selectedIds = cards.flatMap((c) =>
    c.invoices.filter((i) => i.month === month && i.year === year).map((i) => i.id),
  );
  const payments = await prisma.transaction.findMany({
    where: { userId, paymentInvoiceId: { in: selectedIds } },
    select: {
      id: true,
      paymentInvoiceId: true,
      amountInCents: true,
      status: true,
      description: true,
      date: true,
      importBatchId: true,
    },
  });
  return cards.map((card) => {
    const period = invoicePeriod(year, month, card.closingDay, card.dueDay);
    const selected = card.invoices.find((i) => i.month === month && i.year === year);
    const lines = (selected?.transactions ?? []).map((t) => ({
      id: t.id,
      description: t.description,
      date: t.date.toISOString().slice(0, 10),
      value: t.amountInCents,
      kind: 'purchase',
    }));
    for (const t of payments.filter((t) => t.paymentInvoiceId === selected?.id)) {
      lines.push({
        id: t.id,
        description: t.status === 'REVERSED' ? 'Pagamento estornado' : t.description,
        date: t.date.toISOString().slice(0, 10),
        value: t.status === 'REVERSED' ? 0 : -t.amountInCents,
        kind: t.status === 'COMPLETED' && !t.importBatchId ? 'payment' : 'history',
      });
    }
    const future = card.invoices
      .filter((i) => i.year * 12 + i.month > year * 12 + month && i.status !== 'PAID' && !i.paidAmountInCents)
      .flatMap((i) =>
        i.transactions
          .filter((t) => t.installmentGroupId)
          .map((t) => ({
            id: t.id,
            description: t.description,
            value: t.amountInCents,
            period: i.month + '/' + i.year,
          })),
      );
    let usedLimitInCents = 0;
    let currentInvoiceInCents = 0;
    let currentInvoiceStatus = 'OPEN';
    let currentInvoiceId: string | undefined;
    const materialized = new Map<string, number[]>();

    for (const inv of card.invoices) {
      const invSum = inv.transactions.reduce((acc, t) => acc + t.amountInCents, 0);
      if (inv.status !== 'PAID') {
        usedLimitInCents += Math.max(0, invSum - inv.paidAmountInCents);
      }
      if (inv.month === month && inv.year === year) {
        currentInvoiceInCents = inv.status === 'PAID' ? invSum : Math.max(0, invSum - inv.paidAmountInCents);
        currentInvoiceStatus =
          inv.status === 'PAID'
            ? 'PAID'
            : inv.status === 'CLOSED' && period.status === 'OPEN'
              ? 'CLOSED'
              : period.status;
        currentInvoiceId = inv.id;
        for (const t of inv.transactions) {
          if (t.recurrenceRuleId) {
            const posted = materialized.get(t.recurrenceRuleId) ?? [];
            posted.push(t.date.getTime());
            materialized.set(t.recurrenceRuleId, posted);
          }
        }
      }
    }

    // Uma fatura abrange o fim do mês anterior e o início do mês selecionado.
    let linkedStaticRulesInCents = 0;
    if (currentInvoiceStatus !== 'PAID')
      for (const rule of card.recurrenceRules) {
        const expected: { date: number; value: number }[] = [];
        const overrides = parseMonthlyOverrides(rule.monthlyOverrides);
        for (const offset of [-1, 0]) {
          const start = new Date(year, month - 1 + offset, 1, 12);
          const y = start.getFullYear(),
            m = start.getMonth() + 1;
          if (isRuleSkippedInMonth(rule, y, m)) continue;
          const dates = rule.anchorDate
            ? occurrenceDays(rule, y, m)
            : [resolveRecurrenceRuleDueDate({ ...rule, year: y, month: m, holidays }).resolution.day];
          for (const day of dates) {
            const afterClosing = day >= card.closingDay;
            if (afterClosing !== (offset === -1)) continue;
            expected.push({
              date: new Date(y, m - 1, day, 12).getTime(),
              value: overrides[formatMonthKey(y, m)] ?? rule.amountInCents,
            });
          }
        }
        for (const posted of materialized.get(rule.id) ?? []) {
          if (!expected.length) break;
          const nearest = expected.reduce((a, b) =>
            Math.abs(b.date - posted) < Math.abs(a.date - posted) ? b : a,
          );
          expected.splice(expected.indexOf(nearest), 1);
        }
        linkedStaticRulesInCents += expected.reduce((sum, e) => sum + e.value, 0);
      }
    usedLimitInCents += linkedStaticRulesInCents;

    return {
      id: card.id,
      name: card.name,
      brand: card.brand,
      limitInCents: card.limitInCents,
      lines,
      future,
      dueDate: period.dueDate,
      paid: selected?.paidAmountInCents ?? 0,
      outstanding: card.invoices
        .filter((i) => i.status !== 'PAID')
        .map((i) => ({
          date: invoicePeriod(i.year, i.month, card.closingDay, card.dueDay).dueDate,
          value: i.transactions.reduce((n, t) => n + t.amountInCents, 0) - i.paidAmountInCents,
        })),
      usedLimitInCents,
      availableLimitInCents: Math.max(0, card.limitInCents - usedLimitInCents),
      closingDay: card.closingDay,
      dueDay: card.dueDay,
      color: card.color,
      currentInvoiceInCents,
      currentInvoiceStatus,
      currentInvoiceId,
      linkedStaticRulesInCents,
    };
  });
}

/**
 * RF-20, RF-21 & RN-06: Progresso das Metas de Carteira / Patrimônio + Previsão no Ritmo Atual.
 */
export async function getPortfolioGoalsProgress(
  userId: string,
  accounts: AccountWithBalance[],
  cards: CreditCardWithSummary[],
  refMonth?: number,
  refYear?: number,
): Promise<PortfolioGoalProgress[]> {
  const [goals, allTransactions, staticRules] = await Promise.all([
    prisma.portfolioGoal.findMany({
      where: { userId, status: { not: 'CANCELLED' } },
      orderBy: [{ targetYear: 'asc' }, { targetMonth: 'asc' }],
    }),
    prisma.transaction.findMany({
      where: { userId, status: 'COMPLETED' },
      select: {
        type: true,
        amountInCents: true,
        date: true,
        financialAction: true,
        purpose: true,
      },
    }),
    prisma.recurrenceRule.findMany({
      where: { userId, isActive: true, nature: 'STATIC' },
    }),
  ]);

  const now = new Date();
  const effectiveMonth = refMonth || now.getMonth() + 1;
  const effectiveYear = refYear || now.getFullYear();
  const activeRulesForMonth = resolveEffectiveRulesForMonth(staticRules, effectiveYear, effectiveMonth);

  const { currentNetWorthInCents, currentMonthlyPaceInCents, currentMonth, currentYear } =
    computeCurrentNetWorthAndPace({
      accounts,
      cards,
      completedTransactions: allTransactions,
      staticRules: activeRulesForMonth,
    });

  return goals.map((goal) =>
    computeSingleGoalProjection({
      goal,
      currentNetWorthInCents,
      currentMonthlyPaceInCents,
      currentMonth,
      currentYear,
    }),
  );
}
