'use client';

import * as React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { StatementImportPage } from '@/features/reconciliation/components/statement-import-page';
import { AiFinancialHub } from '@/features/ai-copilot/components/ai-financial-hub';
import { RenewalPanel } from '@/features/planning/renewals/panel';
import { FloatingAiChatbot } from '@/features/ai-copilot/components/floating-ai-chatbot';
import { formatCentsToBRL } from '@/shared/lib/currency';
import type { SerializedTransaction, WorkbenchProps } from '@/features/dashboard/types/workbench-types';
import { useWorkbenchController } from '@/features/dashboard/hooks/use-workbench-controller';
import { WorkbenchProvider } from '@/features/dashboard/context/workbench-context';
import { SectionNavigation } from './section-navigation';
import { WorkbenchHeader } from '@/features/dashboard/components/workbench-header-and-nav';
import { WorkbenchMobileBottomNav } from '@/features/dashboard/components/workbench-mobile-bottom-nav';
import { OverviewTab } from '@/features/analytics/components/overview-tab';
import { ComparisonTab } from '@/features/analytics/components/comparison-tab';
import { GoalsStaticTab } from '@/features/planning/components/goals-static-tab';
import { ValueForecastTab } from '@/features/planning/components/value-forecast-tab';
import { AccountsCardsTab } from '@/features/accounts/components/accounts-cards-tab';
import { TransactionsTab } from '@/features/transactions/components/transactions-tab';
import { TransactionFormModal } from '@/features/transactions/components/transaction-form-modal';
import { GoalAndBudgetModals } from '@/features/planning/components/goal-and-budget-modals';
import { StaticRuleFormModal } from '@/features/planning/components/static-rule-form-modal';
import { AccountFormModal } from '@/features/accounts/components/account-form-modal';
import { CardAndInvoiceModals } from '@/features/credit-cards/components/card-and-invoice-modals';
import { CategoryFormModal } from '@/features/planning/components/category-form-modal';
import { SettingsModal } from '@/features/dashboard/components/settings-modal';
import { SecurityAndPreviewModals } from '@/features/dashboard/components/security-and-preview-modals';
import { AgentRuntimeProvider } from '@/features/ai-agent/context/agent-runtime-context';
import { AgentVisualStage } from '@/features/ai-agent/visual/agent-visual-stage';
import { AiProvidersProvider } from '@/features/ai-copilot/context/ai-providers-context';

export type { SerializedTransaction, WorkbenchProps };

export function FinMindWorkbench(props: WorkbenchProps) {
  const wb = useWorkbenchController(props);
  const [chatSlot, setChatSlot] = React.useState<HTMLDivElement | null>(null);
  const {
    aiReports,
    staticBaseline,
    monthSummary,
    momComparison,
  } = props;
  const {
    activeTab,
    setActiveTab,
    hideValues,
    totalConsolidatedBalanceInCents,
    primaryGoal,
  } = wb;

  return (
    <WorkbenchProvider props={props} wb={wb}>
    <AiProvidersProvider initialState={props.initialAiState}>
    <AgentRuntimeProvider>
    <div data-agent-capture-root="true" className="fm-workspace min-h-dvh bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 flex flex-col pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
      <WorkbenchHeader chatRef={setChatSlot} />

      <div className="xl:pl-52 flex-1 min-w-0">
      <main className="max-w-[1440px] w-full mx-auto fm-gutter fm-sections py-4 sm:py-6 flex-1 min-w-0">
        {staticBaseline.isOverCommitted && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-rose-900 dark:text-rose-200 break-words">
                  Seus gastos fixos superam a renda fixa.
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums break-words">
                  Déficit fixo de{' '}
                  {formatCentsToBRL(
                    Math.abs(staticBaseline.freeDiscretionaryIncomeInCents),
                    hideValues
                  )}
                  . Confira as receitas e os gastos fixos.
                </p>
              </div>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setActiveTab('fixed')}
              className="w-full sm:w-auto"
            >
              Revisar Custos
            </Button>
          </div>
        )}

        <SectionNavigation />
        {activeTab === 'overview' && <><OverviewTab />
          <div className="fm-panel p-4 text-sm mt-4">Pendências do período · {formatCentsToBRL(props.transactions.filter(t=>t.status==='PENDING'&&t.type!=='TRANSFER').reduce((n,t)=>n+(t.type==='INCOME'?t.amountInCents:-t.amountInCents),0),hideValues)} · Resultado realizado {formatCentsToBRL(monthSummary.netBalanceInCents,hideValues)}</div>
        </>}
        {activeTab === 'comparison' && <ComparisonTab />}
        {activeTab === 'renewals' && <RenewalPanel />}
        {['goals', 'fixed', 'budgets', 'categories'].includes(activeTab) && <GoalsStaticTab />}
        {['forecast', 'targets'].includes(activeTab) && <ValueForecastTab />}
        {['accounts', 'cards'].includes(activeTab) && <AccountsCardsTab />}
        {activeTab === 'transactions' && <TransactionsTab />}

        {activeTab === 'import' && <StatementImportPage />}
        {['reports', 'providers', 'audit'].includes(activeTab) && (
          <AiFinancialHub
            financialContext={{
              consolidatedBalanceInCents: totalConsolidatedBalanceInCents,
              staticIncomeInCents: staticBaseline.staticIncomeInCents,
              staticExpenseInCents: staticBaseline.staticExpenseInCents,
              freeIncomeInCents: staticBaseline.freeDiscretionaryIncomeInCents,
              monthIncomeInCents: monthSummary.totalIncomeInCents,
              monthExpenseInCents: monthSummary.totalExpenseInCents,
              championCategoryName: monthSummary.championCategory?.name || 'Sem Categoria',
              championCategoryAmountInCents: monthSummary.championCategory?.amountInCents || 0,
              portfolioGoalTitle: primaryGoal?.title,
              portfolioGoalTargetInCents: primaryGoal?.targetAmountInCents,
              portfolioGoalCurrentInCents: primaryGoal?.currentNetWorthInCents,
              portfolioGoalRemainingInCents: primaryGoal?.remainingDistanceInCents,
              portfolioGoalRecommendedMonthlyInCents:
                primaryGoal?.recommendedMonthlyContributionInCents,
              momDiffInCents: momComparison.expenseDiffInCents,
              momVariationPercent: momComparison.expenseVariationPercent,
            }}
            savedReports={aiReports}
          />
        )}
        <FloatingAiChatbot chatSlot={chatSlot} />
      </main>
      </div>

      <WorkbenchMobileBottomNav />
      <TransactionFormModal />
      <GoalAndBudgetModals />
      <StaticRuleFormModal />
      <AccountFormModal />
      <CardAndInvoiceModals />
      <CategoryFormModal />
      <SettingsModal />
      <SecurityAndPreviewModals />
      <AgentVisualStage />
    </div>
    </AgentRuntimeProvider>
    </AiProvidersProvider>
    </WorkbenchProvider>
  );
}
