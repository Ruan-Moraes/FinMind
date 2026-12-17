import { prisma } from '@/shared/lib/prisma';
import { decryptSecret } from '@/features/auth/domain/secret-crypto';
import { MONTH_NAMES_PT } from '@/shared/lib/currency';
import {
  getAccountsWithBalances,
  getCreditCardsWithSummary,
  getMonthDateRange,
  getMonthSummary,
  getMoMComparison,
  getPortfolioGoalsProgress,
  getSixMonthsHistory,
  getStaticBaselineSummary,
} from '@/features/analytics';
import {
  comparePeriodsToolSchema,
  queryExpensesToolSchema,
  queryGoalsToolSchema,
  queryOverviewToolSchema,
} from '@/features/ai-agent/tools/tool-catalog-analytics';
import { executeExtendedReadTool } from '@/features/ai-agent/tools/tool-executors-extended-reads';
import { EXTENDED_READ_TOOL_NAMES } from '@/features/ai-agent/tools/tool-catalog-extended';
import {
  executeForecastsTool,
  executeGenerateReportTool,
  executeSearchHistoryTool,
} from '@/features/ai-agent/tools/tool-executors-analytics-extended';

export interface AnalyticsExecutionContext {
  userId: string;
  selectedMonth: number;
  selectedYear: number;
  fiscalDay: number;
  decryptedKeys: {
    openaiApiKey?: string | null;
    geminiApiKey?: string | null;
  };
}

export async function loadAnalyticsExecutionContext(
  userId: string,
  selectedMonth: number,
  selectedYear: number,
): Promise<AnalyticsExecutionContext> {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  return {
    userId,
    selectedMonth,
    selectedYear,
    fiscalDay: settings?.fiscalMonthStartDay || 1,
    decryptedKeys: {
      openaiApiKey: decryptSecret(settings?.openaiApiKey),
      geminiApiKey: decryptSecret(settings?.geminiApiKey),
    },
  };
}

export async function executeReadAnalyticsTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: AnalyticsExecutionContext,
): Promise<Record<string, unknown>> {
  const { userId, selectedMonth, selectedYear, fiscalDay } = ctx;

  if (toolName === 'query_financial_overview') {
    const args = queryOverviewToolSchema.parse(rawArgs);
    const month = args.month || selectedMonth;
    const year = args.year || selectedYear;
    const [accounts, creditCards, monthSummary] = await Promise.all([
      getAccountsWithBalances(userId),
      getCreditCardsWithSummary(userId, month, year),
      getMonthSummary(userId, month, year, fiscalDay),
    ]);
    const staticBaseline = await getStaticBaselineSummary(userId, monthSummary);
    const activeAccounts = accounts.filter((a) => !a.isArchived);
    const consolidatedBalanceInCents = activeAccounts.reduce((s, a) => s + a.currentBalanceInCents, 0);
    const totalCardDebtInCents = creditCards.reduce((s, c) => s + c.usedLimitInCents, 0);
    return {
      period: `${MONTH_NAMES_PT[month - 1]}/${year}`,
      consolidatedBalanceInCents,
      totalCardDebtInCents,
      netWorthInCents: consolidatedBalanceInCents - totalCardDebtInCents,
      archivedAccounts: accounts.filter((a) => a.isArchived).map((a) => ({ id: a.id, name: a.name })),
      accounts: activeAccounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        balanceInCents: a.currentBalanceInCents,
      })),
      creditCards: creditCards.map((c) => ({
        name: c.name,
        limitInCents: c.limitInCents,
        usedLimitInCents: c.usedLimitInCents,
      })),
      monthSummary: {
        totalIncomeInCents: monthSummary.totalIncomeInCents,
        totalExpenseInCents: monthSummary.totalExpenseInCents,
        netBalanceInCents: monthSummary.netBalanceInCents,
        staticIncomeInCents: monthSummary.staticIncomeInCents,
        variableIncomeInCents: monthSummary.variableIncomeInCents,
        staticExpenseInCents: monthSummary.staticExpenseInCents,
        variableExpenseInCents: monthSummary.variableExpenseInCents,
        topCategories: monthSummary.categoryBreakdown.slice(0, 8),
      },
      staticBaseline,
    };
  }

  if (toolName === 'query_portfolio_goals') {
    const args = queryGoalsToolSchema.parse(rawArgs);
    const month = args.month || selectedMonth;
    const year = args.year || selectedYear;
    const [accounts, creditCards] = await Promise.all([
      getAccountsWithBalances(userId),
      getCreditCardsWithSummary(userId, month, year),
    ]);
    const goals = await getPortfolioGoalsProgress(userId, accounts, creditCards, month, year);
    return {
      period: `${MONTH_NAMES_PT[month - 1]}/${year}`,
      goalsCount: goals.length,
      totalTargetInCents: goals.reduce((s, g) => s + g.targetAmountInCents, 0),
      totalRemainingInCents: goals.reduce((s, g) => s + g.remainingDistanceInCents, 0),
      goals: goals.map((g) => ({
        id: g.id,
        title: g.title,
        targetAmountInCents: g.targetAmountInCents,
        currentNetWorthInCents: g.currentNetWorthInCents,
        remainingDistanceInCents: g.remainingDistanceInCents,
        progressPercent: Number(g.progressPercent.toFixed(1)),
        targetMonth: g.targetMonth,
        targetYear: g.targetYear,
        monthsRemaining: g.monthsRemaining,
        recommendedMonthlyContributionInCents: g.recommendedMonthlyContributionInCents,
        currentMonthlyPaceInCents: g.currentMonthlyPaceInCents,
        paceStatus: g.paceStatus,
        isAchieved: g.isAchieved,
      })),
    };
  }

  if (toolName === 'query_cash_calendar') {
    const { loadSerializedDashboardData } = await import(
      '@/features/analytics/services/dashboard-data-loader'
    );
    const { cashCalendar } = await import('@/features/planning/domain/cash-calendar');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { settings: true } });
    const props = await loadSerializedDashboardData({ user, readOnly: true, resolvedParams: {} });
    const initialInCents = props.accounts
      .filter((a) => !a.isArchived)
      .reduce((n, a) => n + a.currentBalanceInCents, 0);
    const days = cashCalendar(
      props,
      initialInCents,
      new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }),
    );
    return {
      initialInCents,
      firstNegative: days.find((d) => d.balance < 0) ?? null,
      minimum: days.reduce((a, b) => (a.balance <= b.balance ? a : b)),
      days,
    };
  }
  if (toolName === 'query_expenses_and_transactions') {
    const args = queryExpensesToolSchema.parse(rawArgs);
    const month = args.month || selectedMonth;
    const year = args.year || selectedYear;
    const { start, end } = getMonthDateRange(month, year, fiscalDay);
    const [monthSummary, txs] = await Promise.all([
      getMonthSummary(userId, month, year, fiscalDay),
      prisma.transaction.findMany({
        where: {
          userId,
          status: args.status,
          AND: [
            { OR: [{ financialAction: null }, { financialAction: { not: 'CREDIT_CARD_BILL_PAYMENT' } }] },
            { OR: [{ purpose: null }, { purpose: { not: 'CREDIT_CARD_BILL' } }] },
          ],
          date: { gte: start, lte: end },
          ...(args.type !== 'ALL' ? { type: args.type } : {}),
          ...(args.nature !== 'ALL' ? { nature: args.nature } : {}),
        },
        select: {
          id: true,
          type: true,
          nature: true,
          status: true,
          forecastId: true,
          date: true,
          description: true,
          amountInCents: true,
          category: { select: { name: true } },
          sourceAccount: { select: { name: true } },
          creditCard: { select: { name: true } },
        },
        orderBy: [{ amountInCents: 'desc' }, { date: 'desc' }, { id: 'asc' }],
      }),
    ]);
    const filtered = txs.filter((t) => {
      if (
        args.categoryName &&
        !(t.category?.name || '').toLowerCase().includes(args.categoryName.toLowerCase())
      )
        return false;
      if (args.searchQuery && !t.description.toLowerCase().includes(args.searchQuery.toLowerCase()))
        return false;
      return true;
    });
    const groups = new Map<string, { label: string; count: number; amountInCents: number }>();
    for (const t of filtered) {
      const label = {
        DAY: t.date.toISOString().slice(0, 10),
        CATEGORY: t.category?.name ?? 'Sem categoria',
        ACCOUNT: t.creditCard?.name ?? t.sourceAccount?.name ?? 'Sem conta',
        TYPE: t.type,
        NATURE: t.nature,
      }[args.groupBy];
      const group = groups.get(label) ?? { label, count: 0, amountInCents: 0 };
      group.count++;
      group.amountInCents += t.amountInCents;
      groups.set(label, group);
    }
    return {
      period: `${MONTH_NAMES_PT[month - 1]}/${year}`,
      filters: args,
      groups: [...groups.values()].sort((a, b) =>
        args.groupBy === 'DAY' ? a.label.localeCompare(b.label) : b.amountInCents - a.amountInCents,
      ),
      totalsNote: 'Soma dos valores registrados. Não equivale a saldo líquido quando combina tipos.',
      matchedCount: filtered.length,
      filteredTotalInCents: filtered.reduce((s, t) => s + t.amountInCents, 0),
      monthCompletedBreakdown: monthSummary.categoryBreakdown.slice(0, 10),
      nextOffset: filtered.length > args.offset + args.limit ? args.offset + args.limit : null,
      transactions: filtered.slice(args.offset, args.offset + args.limit).map((t) => ({
        id: t.id,
        status: t.status,
        forecastId: t.forecastId,
        date: t.date.toISOString().slice(0, 10),
        description: t.description,
        type: t.type,
        nature: t.nature,
        amountInCents: t.amountInCents,
        category: t.category?.name || 'Sem categoria',
        accountOrCard: t.creditCard?.name || t.sourceAccount?.name || 'Padrão',
      })),
    };
  }

  if (toolName === 'compare_financial_periods') {
    const args = comparePeriodsToolSchema.parse(rawArgs);
    const refMonth = args.referenceMonth || selectedMonth;
    const refYear = args.referenceYear || selectedYear;
    const mB = args.monthB || refMonth;
    const yB = args.yearB || refYear;
    const mA = args.monthA || (mB === 1 ? 12 : mB - 1);
    const yA = args.yearA || (mB === 1 ? yB - 1 : yB);
    const [mom, sixMonths] = await Promise.all([
      getMoMComparison(userId, mA, yA, mB, yB, fiscalDay),
      getSixMonthsHistory(userId, refMonth, refYear, fiscalDay),
    ]);
    return {
      momComparison: {
        monthA: {
          label: mom.monthA.label,
          incomeInCents: mom.monthA.totalIncomeInCents,
          expenseInCents: mom.monthA.totalExpenseInCents,
          netBalanceInCents: mom.monthA.netBalanceInCents,
        },
        monthB: {
          label: mom.monthB.label,
          incomeInCents: mom.monthB.totalIncomeInCents,
          expenseInCents: mom.monthB.totalExpenseInCents,
          netBalanceInCents: mom.monthB.netBalanceInCents,
        },
        incomeDiffInCents: mom.incomeDiffInCents,
        expenseDiffInCents: mom.expenseDiffInCents,
        expenseVariationPercent: Number(mom.expenseVariationPercent.toFixed(1)),
        categoryDeltas: mom.categoryDeltas.slice(0, 8),
      },
      monthlySeries: sixMonths.slice(-Math.min(args.monthsCount, sixMonths.length)).map((m) => ({
        label: m.label,
        incomeInCents: Math.round(m.receitas * 100),
        expenseInCents: Math.round(m.despesas * 100),
        netBalanceInCents: Math.round(m.saldo * 100),
      })),
    };
  }

  if (EXTENDED_READ_TOOL_NAMES.has(toolName)) return executeExtendedReadTool(toolName, rawArgs, ctx);
  if (toolName === 'query_forecasts_and_simulations') return executeForecastsTool(rawArgs, ctx);
  if (toolName === 'search_financial_history') return executeSearchHistoryTool(rawArgs, ctx);
  if (toolName === 'generate_financial_report') return executeGenerateReportTool(rawArgs, ctx);
  throw new Error(`Ferramenta de leitura não suportada: ${toolName}`);
}
