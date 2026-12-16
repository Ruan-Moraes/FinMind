'use client';
import {CashCalendar} from './cash-calendar';
import { PageHeading } from '@/shared/ui/page-heading';


import * as React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { formatCentsToBRL } from '@/shared/lib/currency';
import { computeValueForecastSummary } from '@/features/planning/domain/value-forecast-calculator';
import { ValueForecastTargetsSection } from '@/features/planning/components/value-forecast-targets-section';
import { ValueForecastItemsSection } from '@/features/planning/components/value-forecast-items-section';

export function ValueForecastTab() {
  const { props, wb } = useWorkbench();
  const items = props.valueForecastItems ?? [];
  const targets = props.balanceTargetChecks ?? [];
  const { hideValues, totalConsolidatedBalanceInCents } = wb;

  const summary = computeValueForecastSummary({
    currentBalanceInCents: totalConsolidatedBalanceInCents,
    items,
    targets,
  });

  return (
    <div className="fm-sections">
      <PageHeading title={wb.activeTab === 'targets' ? 'Metas de saldo por data' : 'Previsão de saldo'} />
      <div className="fm-card-grid lg:grid-cols-2">
        <div className="fm-total fm-balance-pair p-4 sm:p-6">
          <div>
            <div className="text-sm text-indigo-100">Saldo projetado</div>
            <div className="fm-number text-xl sm:text-2xl 2xl:text-3xl mt-1">
              {formatCentsToBRL(summary.projectedFinalBalanceInCents, hideValues)}
            </div>
          </div>
          <div>
            <div className="text-sm text-indigo-100">Saldo atual</div>
            <div className="fm-number text-lg sm:text-2xl mt-1">
              {formatCentsToBRL(summary.currentBalanceInCents, hideValues)}
            </div>
          </div>
        </div>
        <div className="fm-panel fm-balance-pair p-4 sm:p-6">
          <div>
            <span className="flex items-center gap-1 text-xs sm:text-sm"><ArrowDownLeft className="size-4 text-emerald-500" />Ganhos previstos</span>
            <div className="fm-number text-lg sm:text-2xl text-emerald-700 dark:text-emerald-300 mt-1">
              +{formatCentsToBRL(summary.totalPredictedIncomeInCents, hideValues)}
            </div>
          </div>
          <div>
            <span className="flex items-center gap-1 text-xs sm:text-sm"><ArrowUpRight className="size-4 text-rose-500" />Gastos previstos</span>
            <div className="fm-number text-lg sm:text-2xl text-rose-700 dark:text-rose-300 mt-1">
              −{formatCentsToBRL(summary.totalPredictedExpenseInCents, hideValues)}
            </div>
          </div>
        </div>
      </div>

      {wb.activeTab==='forecast'&&<CashCalendar/>}
      {wb.activeTab === 'forecast' ? <div id="predictions">
        <ValueForecastItemsSection items={items} hideValues={hideValues} />
      </div> : <div id="targets">
        <ValueForecastTargetsSection evaluatedTargets={summary.evaluatedTargets}
          projectedFinalBalanceInCents={summary.projectedFinalBalanceInCents} hideValues={hideValues} />
      </div>}
    </div>
  );
}
