'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { ArrowLeftRight } from 'lucide-react';
import { Select } from '@/shared/ui/input';

import { MONTH_NAMES_PT } from '@/shared/lib/currency';



export function ComparisonSelectorsBar() {
  const { props, wb } = useWorkbench();
  const { selectedYear, compareMonthA, compareYearA, compareMonthB, compareYearB } = props;
  const { updatePeriodParams } = wb;
  return (
            <div className="w-full rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/70 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
                  <ArrowLeftRight className="h-5 w-5 text-indigo-500 shrink-0" />
                  <span>Comparativo Direto Entre Meses (Month-over-Month)</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                  Compare o que você gastou em um mês vs outro e identifique se o maior gasto foi comida, peças, moradia, etc.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-stretch sm:items-center justify-end gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0 lg:ml-auto">
                {/* Seletor Padronizado Mês Base A */}
                <div className="inline-flex items-center justify-between sm:justify-start gap-1.5 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-1.5 h-11 shadow-sm w-full sm:w-auto min-w-0">
                  <span className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-zinc-900 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-zinc-400 flex items-center whitespace-nowrap shrink-0">
                    Mês A
                  </span>

                  <div className="flex items-center gap-1 ml-auto sm:ml-0 min-w-0">
                    <div className="w-[108px] sm:w-[116px]">
                      <Select
                        aria-label="Mês Base A"
                        value={String(compareMonthA)}
                        onChange={(e) => updatePeriodParams({ compMonthA: Number(e.target.value) })}
                        className="!h-8 !border-0 !bg-transparent !shadow-none !pl-1.5 !pr-1.5 !text-xs sm:!text-sm !font-semibold !rounded-lg"
                      >
                        {MONTH_NAMES_PT.map((m, idx) => (
                          <option key={m} value={String(idx + 1)}>
                            {m}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <span className="h-4 w-px bg-slate-200 dark:bg-zinc-800 shrink-0" />

                    <div className="w-[68px] sm:w-[74px]">
                      <Select
                        aria-label="Ano Base A"
                        value={String(compareYearA)}
                        onChange={(e) => updatePeriodParams({ compYearA: Number(e.target.value) })}
                        className="!h-8 !border-0 !bg-transparent !shadow-none !pl-1.5 !pr-1.5 !text-xs sm:!text-sm !font-semibold tabular-nums !rounded-lg"
                      >
                        {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Badge VS Centralizado */}
                <div className="h-7 sm:h-9 px-2.5 self-center rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  VS
                </div>

                {/* Seletor Padronizado Mês Comparado B */}
                <div className="inline-flex items-center justify-between sm:justify-start gap-1.5 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-1.5 h-11 shadow-sm w-full sm:w-auto min-w-0">
                  <span className="h-8 px-2.5 rounded-lg bg-indigo-500/10 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center whitespace-nowrap shrink-0">
                    Mês B
                  </span>

                  <div className="flex items-center gap-1 ml-auto sm:ml-0 min-w-0">
                    <div className="w-[108px] sm:w-[116px]">
                      <Select
                        aria-label="Mês Comparado B"
                        value={String(compareMonthB)}
                        onChange={(e) => updatePeriodParams({ compMonthB: Number(e.target.value) })}
                        className="!h-8 !border-0 !bg-transparent !shadow-none !pl-1.5 !pr-1.5 !text-xs sm:!text-sm !font-semibold !rounded-lg"
                      >
                        {MONTH_NAMES_PT.map((m, idx) => (
                          <option key={m} value={String(idx + 1)}>
                            {m}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <span className="h-4 w-px bg-slate-200 dark:bg-zinc-800 shrink-0" />

                    <div className="w-[68px] sm:w-[74px]">
                      <Select
                        aria-label="Ano Comparado B"
                        value={String(compareYearB)}
                        onChange={(e) => updatePeriodParams({ compYearB: Number(e.target.value) })}
                        className="!h-8 !border-0 !bg-transparent !shadow-none !pl-1.5 !pr-1.5 !text-xs sm:!text-sm !font-semibold tabular-nums !rounded-lg"
                      >
                        {[selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                          <option key={y} value={String(y)}>
                            {y}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
  );
}