'use client';

import * as React from 'react';
import {
  RotateCcw,
  Repeat2,
  CalendarPlus,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { formatCentsToBRL, formatCentsToInput } from '@/shared/lib/currency';
import {
  CombinedGoalsProjection,
  formatMonthsDurationPt,
} from '@/features/planning/domain/combined-goals-calculator';

export interface CombinedGoalsSimulatorProps {
  projection: CombinedGoalsProjection;
  variableIncomeInCents: number;
  variableExpenseInCents: number;
  hideValues: boolean;
  extraMonthlyIncome: string;
  setExtraMonthlyIncome: (v: string) => void;
  extraMonthlyExpense: string;
  setExtraMonthlyExpense: (v: string) => void;
  oneTimeIncome: string;
  setOneTimeIncome: (v: string) => void;
  oneTimeExpense: string;
  setOneTimeExpense: (v: string) => void;
  hasSimulation: boolean;
  onClear: () => void;
}

function AdjustmentField({
  id,
  value,
  onChange,
  expense = false,
  monthlyAmount = 0,
  hideValues,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  expense?: boolean;
  monthlyAmount?: number;
  hideValues: boolean;
}) {
  const Icon = expense ? ArrowUpRight : ArrowDownLeft;
  const [imported, setImported] = React.useState(false);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 flex items-center gap-1 text-sm font-medium">
        <Icon
          aria-hidden="true"
          className={expense ? 'size-4 text-rose-500' : 'size-4 text-emerald-600 dark:text-emerald-400'}
        />
        {expense ? 'Gastos' : 'Receitas'}
      </label>
      <Input
        id={id}
        tabular
        prefixText="R$"
        inputMode="decimal"
        placeholder="0,00"
        autoComplete="off"
        className="!pl-10"
        value={hideValues && imported && value ? '••••••' : value}
        onChange={(e) => {
          setImported(false);
          onChange(e.target.value.replaceAll('•', ''));
        }}
      />
      {monthlyAmount > 0 && (
        <button
          type="button"
          className="mt-1 py-1 text-left text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300"
          onClick={() => {
            setImported(true);
            onChange(formatCentsToInput(monthlyAmount));
          }}
        >
          Usar mês <span className="inline-block">({formatCentsToBRL(monthlyAmount, hideValues)})</span>
        </button>
      )}
    </div>
  );
}

export function CombinedGoalsSimulator({
  projection,
  variableIncomeInCents,
  variableExpenseInCents,
  hideValues,
  extraMonthlyIncome,
  setExtraMonthlyIncome,
  extraMonthlyExpense,
  setExtraMonthlyExpense,
  oneTimeIncome,
  setOneTimeIncome,
  oneTimeExpense,
  setOneTimeExpense,
  hasSimulation,
  onClear,
}: CombinedGoalsSimulatorProps) {
  const pace = projection.effectiveMonthlyPaceInCents;
  const delta = projection.monthsDeltaVsStatic;
  return (
    <div className="border-t border-slate-200 pt-4 dark:border-zinc-800">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">Ajustes da simulação</h3>
        {hasSimulation && (
          <button
            type="button"
            className="flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300"
            onClick={onClear}
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Limpar
          </button>
        )}
        <div className="fm-muted w-full sm:ml-auto sm:w-auto">
          Saldo mensal{' '}
          <strong
            className={
              pace > 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : pace < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : ''
            }
          >
            {pace > 0 ? '+' : ''}
            {formatCentsToBRL(pace, hideValues)}
          </strong>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2 lg:gap-10">
        <fieldset className="min-w-0">
          <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
            <Repeat2 aria-hidden="true" className="size-4" />
            Todo mês
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <AdjustmentField
              id="sim-extra-monthly-income"
              value={extraMonthlyIncome}
              onChange={setExtraMonthlyIncome}
              monthlyAmount={variableIncomeInCents}
              hideValues={hideValues}
            />
            <AdjustmentField
              expense
              id="sim-extra-monthly-expense"
              value={extraMonthlyExpense}
              onChange={setExtraMonthlyExpense}
              monthlyAmount={variableExpenseInCents}
              hideValues={hideValues}
            />
          </div>
        </fieldset>
        <fieldset className="relative min-w-0 lg:before:absolute lg:before:-left-5 lg:before:bottom-0 lg:before:-top-7 lg:before:w-px lg:before:bg-slate-200 dark:lg:before:bg-zinc-800">
          <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
            <CalendarPlus aria-hidden="true" className="size-4" />
            Uma única vez
          </legend>
          <div className="grid grid-cols-2 gap-3">
            <AdjustmentField
              id="sim-onetime-income"
              value={oneTimeIncome}
              onChange={setOneTimeIncome}
              hideValues={hideValues}
            />
            <AdjustmentField
              expense
              id="sim-onetime-expense"
              value={oneTimeExpense}
              onChange={setOneTimeExpense}
              hideValues={hideValues}
            />
          </div>
        </fieldset>
      </div>
      {hasSimulation && delta !== null && delta !== 0 && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
            delta < 0
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          {delta < 0 ? (
            <>
              <TrendingUp className="h-3.5 w-3.5 shrink-0" />
              <span>
                Com essa simulação, você antecipa a conclusão de todas as metas em{' '}
                <strong>{formatMonthsDurationPt(Math.abs(delta))}</strong>.
              </span>
            </>
          ) : (
            <>
              <TrendingDown className="h-3.5 w-3.5 shrink-0" />
              <span>
                Com esses custos extras, a conclusão de todas as metas atrasa em{' '}
                <strong>{formatMonthsDurationPt(delta)}</strong>.
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
