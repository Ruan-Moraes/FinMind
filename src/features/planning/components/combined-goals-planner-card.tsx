'use client';

import * as React from 'react';
import { ChevronDown, SlidersHorizontal, Target } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { formatCentsToBRL, formatPercent, parseInputToCents } from '@/shared/lib/currency';
import { computeCombinedGoalsProjection } from '@/features/planning/domain/combined-goals-calculator';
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

  const hasSimulation = Boolean(extraMonthlyIncome || extraMonthlyExpense || oneTimeIncome || oneTimeExpense);
  const money = (cents: number) => formatCentsToBRL(cents, hideValues);
  const progress = formatPercent(projection.progressPercent);
  const multiple = projection.goalsCount > 1;

  const clearSimulation = () => {
    setExtraMonthlyIncome('');
    setExtraMonthlyExpense('');
    setOneTimeIncome('');
    setOneTimeExpense('');
  };

  return (
    <details data-agent-id="goals.section.combined" className="group fm-panel">
      <summary className="flex cursor-pointer items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-indigo-50/50 sm:px-6 dark:hover:bg-indigo-400/5 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
          <SlidersHorizontal className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-semibold tracking-tight sm:text-lg">
            {multiple ? 'Simular todas as metas juntas' : 'Simular receitas e gastos'}
            {hasSimulation && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200">
                Simulação ativa
              </span>
            )}
          </span>
          <span className="fm-muted mt-0.5 hidden sm:block">
            Ajuste receitas e gastos e veja o efeito no prazo sem alterar seus lançamentos.
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-slate-500 transition-transform group-open:rotate-180 dark:text-zinc-400"
        />
      </summary>
      <div className="px-4 pb-5 sm:px-6 sm:pb-6">
        <p className="fm-muted pb-4 sm:hidden">Simule mudanças no prazo sem alterar seus lançamentos.</p>
        <div
          aria-live="polite"
          className="grid items-center gap-5 pb-5 pt-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-8"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-4 sm:gap-6">
              <div
                role="progressbar"
                aria-label="Progresso do objetivo"
                aria-valuenow={projection.progressPercent}
                aria-valuetext={progress}
                className="relative grid size-24 shrink-0 place-items-center sm:size-32"
              >
                <svg
                  viewBox="0 0 112 112"
                  aria-hidden="true"
                  className="absolute inset-0 size-full -rotate-90"
                  fill="none"
                  strokeWidth="9"
                >
                  <circle cx="56" cy="56" r="50" className="stroke-slate-100 dark:stroke-zinc-800" />
                  {projection.progressPercent > 0 && (
                    <circle
                      cx="56"
                      cy="56"
                      r="50"
                      pathLength="100"
                      strokeDasharray="100"
                      strokeDashoffset={100 - projection.progressPercent}
                      strokeLinecap="round"
                      className="stroke-indigo-600 transition-[stroke-dashoffset] duration-300 dark:stroke-indigo-400"
                    />
                  )}
                </svg>
                <div className="text-center">
                  <div className="fm-number text-lg sm:text-2xl">{progress}</div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400">do objetivo</div>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-medium text-indigo-700 dark:text-indigo-300">
                  <Target aria-hidden="true" className="size-4 shrink-0" /> Falta guardar
                </div>
                <div className="fm-number my-1 text-xl sm:text-3xl">{money(projection.remainingInCents)}</div>
                <div className="fm-muted">
                  {multiple
                    ? 'Patrimônio contado uma só vez nas ' + projection.goalsCount + ' metas.'
                    : 'Para alcançar sua meta.'}
                </div>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-3 dark:border-zinc-800">
              <div>
                <dt className="fm-muted">{multiple ? 'Objetivo total' : 'Objetivo'}</dt>
                <dd className="fm-number mt-1 text-sm sm:text-lg">{money(projection.totalTargetInCents)}</dd>
              </div>
              <div>
                <dt className="fm-muted">Saldo inicial</dt>
                <dd className="fm-number mt-1 text-sm sm:text-lg">
                  {money(projection.effectiveStartingInCents)}
                </dd>
              </div>
            </dl>
          </div>
          <CombinedGoalsForecastBanner
            projection={projection}
            forecastItems={valueForecastItems}
            hideValues={hideValues}
            onOpenForecastTab={() => setActiveTab('forecast')}
          />
        </div>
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
      </div>
    </details>
  );
}
