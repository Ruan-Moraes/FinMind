'use client';

import * as React from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import {
  formatCentsToBRL,
  formatPercent,
  MONTH_NAMES_PT,
  parseInputToCents,
} from '@/shared/lib/currency';
import {
  computeCombinedGoalsProjection,
  formatMonthsDurationPt,
} from '@/features/planning/domain/combined-goals-calculator';
import { CombinedGoalsSimulator } from '@/features/planning/components/combined-goals-simulator';
import { CombinedGoalsForecastBanner } from '@/features/planning/components/combined-goals-forecast-banner';

export function CombinedGoalsPlannerCard() {
  const { props, wb } = useWorkbench();
  const { portfolioGoals, staticBaseline, valueForecastItems = [] } = props;
  const { hideValues, setActiveTab } = wb;

  const [extraMonthlyIncome, setExtraMonthlyIncome] = React.useState('');
  const [extraMonthlyExpense, setExtraMonthlyExpense] = React.useState('');
  const [oneTimeIncome, setOneTimeIncome] = React.useState('');
  const [oneTimeExpense, setOneTimeExpense] = React.useState('');

  if (portfolioGoals.length === 0) return null;

  const currentNetWorthInCents = portfolioGoals[0]?.currentNetWorthInCents ?? 0;
  const projection = computeCombinedGoalsProjection({
    goals: portfolioGoals,
    currentNetWorthInCents,
    staticIncomeInCents: staticBaseline.staticIncomeInCents,
    staticExpenseInCents: staticBaseline.staticExpenseInCents,
    extraMonthlyIncomeInCents: parseInputToCents(extraMonthlyIncome),
    extraMonthlyExpenseInCents: parseInputToCents(extraMonthlyExpense),
    oneTimeExtraIncomeInCents: parseInputToCents(oneTimeIncome),
    oneTimeExtraExpenseInCents: parseInputToCents(oneTimeExpense),
  });

  const hasSimulation =
    projection.extraMonthlyIncomeInCents > 0 ||
    projection.extraMonthlyExpenseInCents > 0 ||
    projection.oneTimeExtraIncomeInCents > 0 ||
    projection.oneTimeExtraExpenseInCents > 0;

  const clearSimulation = () => {
    setExtraMonthlyIncome('');
    setExtraMonthlyExpense('');
    setOneTimeIncome('');
    setOneTimeExpense('');
  };

  return (
    <details data-agent-id="goals.section.combined" className="group fm-divider space-y-4">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-4 shrink-0" />
        <span className="flex-1">
          {projection.goalsCount === 1 ? 'Simular receitas e gastos' : 'Simular todas as metas juntas'}
          {hasSimulation && <span className="block fm-muted">Simulação ativa</span>}
        </span>
        <ChevronDown className="size-5 group-open:rotate-180" />
      </summary>
      <p className="fm-muted">
        {projection.goalsCount > 1 && 'A projeção soma os valores das metas e conta o patrimônio uma única vez. '}
        Ajuste as receitas e os gastos para ver como o prazo muda. Os lançamentos permanecem iguais.
      </p>
      <div aria-live="polite" className="space-y-3">
        <div className="fm-metrics">
          <div><span>Objetivo</span><strong>{formatCentsToBRL(projection.totalTargetInCents, hideValues)}</strong></div>
          <div><span>Saldo inicial</span><strong>{formatCentsToBRL(projection.effectiveStartingInCents, hideValues)}</strong></div>
          <div><span>Falta guardar</span><strong>{formatCentsToBRL(projection.remainingInCents, hideValues)}</strong></div>
        </div>
        <div className="h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-zinc-800">
          <div className="h-full bg-indigo-500" style={{width: `${Math.max(0, Math.min(100, projection.progressPercent))}%`}} />
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-sm font-medium">
          <span>{formatPercent(projection.progressPercent)} do objetivo</span>
          <span>{projection.isAchieved ? 'Objetivo alcançado' : projection.estimatedMonthsToComplete === null
            ? 'A sobra mensal é insuficiente'
            : 'Conclusão em ' + formatMonthsDurationPt(projection.estimatedMonthsToComplete)}
            {!projection.isAchieved && projection.completionMonth !== null && projection.completionYear !== null &&
              ` (${MONTH_NAMES_PT[projection.completionMonth - 1]}/${projection.completionYear})`}
          </span>
        </div>
      </div>

      <CombinedGoalsForecastBanner
        totalTargetInCents={projection.totalTargetInCents}
        currentNetWorthInCents={projection.effectiveStartingInCents}
        effectiveMonthlyPaceInCents={projection.effectiveMonthlyPaceInCents}
        normalEstimatedMonths={projection.estimatedMonthsToComplete}
        forecastItems={valueForecastItems}
        hideValues={hideValues}
        onOpenForecastTab={() => setActiveTab('forecast')}
      />

      <CombinedGoalsSimulator
        projection={projection}
        variableIncomeInCents={staticBaseline.variableIncomeInCents}
        variableExpenseInCents={staticBaseline.variableExpenseInCents}
        hideValues={hideValues}
        extraMonthlyIncome={extraMonthlyIncome}
        setExtraMonthlyIncome={setExtraMonthlyIncome}
        extraMonthlyExpense={extraMonthlyExpense}
        setExtraMonthlyExpense={setExtraMonthlyExpense}
        oneTimeIncome={oneTimeIncome}
        setOneTimeIncome={setOneTimeIncome}
        oneTimeExpense={oneTimeExpense}
        setOneTimeExpense={setOneTimeExpense}
        hasSimulation={hasSimulation}
        onClear={clearSimulation}
      />
    </details>
  );
}
