'use client';

import { ArrowRight, CalendarClock } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { formatCentsToBRL, MONTH_NAMES_PT } from '@/shared/lib/currency';
import type { SerializedValueForecastItem } from '@/features/planning/domain/value-forecast-calculator';
import { computeGoalWithValueForecast } from '@/features/planning/domain/goal-forecast-projection';
import {
  formatMonthsDurationPt,
  type CombinedGoalsProjection,
} from '@/features/planning/domain/combined-goals-calculator';

function Deadline({
  label,
  months,
  month,
  year,
  highlighted,
}: {
  label: string;
  months: number | null;
  month: number | null;
  year: number | null;
  highlighted?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-600 sm:text-sm dark:text-zinc-300">{label}</dt>
      <dd className={highlighted ? 'text-indigo-700 dark:text-indigo-300' : ''}>
        <div className="fm-number my-1 text-lg leading-tight sm:text-2xl">
          {months === 0 ? 'Meta atingida' : months === null ? 'Sem prazo' : formatMonthsDurationPt(months)}
        </div>
        <div className="text-xs sm:text-sm">
          {months === null
            ? 'Saldo mensal insuficiente'
            : months === 0
              ? null
              : month && year && MONTH_NAMES_PT[month - 1] + ' de ' + year}
        </div>
      </dd>
    </div>
  );
}

export function CombinedGoalsForecastBanner({
  projection,
  forecastItems,
  hideValues,
  onOpenForecastTab,
}: {
  projection: CombinedGoalsProjection;
  forecastItems: SerializedValueForecastItem[];
  hideValues: boolean;
  onOpenForecastTab: () => void;
}) {
  const forecast = computeGoalWithValueForecast({
    targetAmountInCents: projection.totalTargetInCents,
    currentNetWorthInCents: projection.effectiveStartingInCents,
    monthlyPaceInCents: projection.effectiveMonthlyPaceInCents,
    normalEstimatedMonths: projection.estimatedMonthsToComplete,
    items: forecastItems,
  });
  const delta = forecast.monthsDeltaVsNormal;
  const impact =
    delta === null
      ? forecast.estimatedMonthsToReach !== null
        ? 'Prazo definido'
        : 'Sem prazo estimado'
      : delta === 0
        ? 'Mesmo prazo'
        : formatMonthsDurationPt(Math.abs(delta)) + (delta < 0 ? ' antes' : ' depois');
  const hasItems = forecast.hasForecastItems;

  return (
    <section className="flex min-w-0 flex-col justify-between gap-4 self-stretch rounded-xl bg-indigo-50/80 p-4 ring-1 ring-inset ring-indigo-100 sm:p-5 dark:bg-indigo-400/10 dark:ring-indigo-400/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-indigo-950 dark:text-indigo-100">
          <CalendarClock
            className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300"
            aria-hidden="true"
          />
          Prazo estimado
        </h3>
        {hasItems && (
          <Badge variant={delta === null || delta === 0 ? 'transfer' : delta < 0 ? 'income' : 'warning'}>
            {impact}
          </Badge>
        )}
      </div>
      <dl className={hasItems ? 'grid grid-cols-2 gap-4' : 'grid'}>
        <Deadline
          label={hasItems ? 'Sem previsões' : 'Com o saldo mensal'}
          months={projection.estimatedMonthsToComplete}
          month={projection.completionMonth}
          year={projection.completionYear}
        />
        {hasItems && (
          <Deadline
            label="Com previsões"
            highlighted
            months={forecast.estimatedMonthsToReach}
            month={forecast.estimatedCompletionMonth}
            year={forecast.estimatedCompletionYear}
          />
        )}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-indigo-200/70 pt-3 text-xs dark:border-indigo-300/20">
        {hasItems ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
            <span>
              {forecast.itemsCount} {forecast.itemsCount === 1 ? 'previsão' : 'previsões'}
            </span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="sr-only">Receitas previstas </span>+
              {formatCentsToBRL(forecast.totalPredictedIncomeInCents, hideValues)}
            </span>
            <span className="font-semibold text-rose-700 dark:text-rose-300">
              <span className="sr-only">Gastos previstos </span>−
              {formatCentsToBRL(forecast.totalPredictedExpenseInCents, hideValues)}
            </span>
          </div>
        ) : (
          <span>Sem lançamentos previstos</span>
        )}
        <button
          type="button"
          onClick={onOpenForecastTab}
          className="inline-flex min-h-8 items-center gap-1 font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
        >
          {hasItems ? 'Ver previsões' : 'Adicionar previsão'}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
