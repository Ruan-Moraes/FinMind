'use client';
import { useState } from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { formatCentsToBRL } from '@/shared/lib/currency';
import { cashCalendar } from '../domain/cash-calendar';

export function CashCalendar() {
  const [open, setOpen] = useState(false);
  const { props, wb } = useWorkbench();
  const money = (n: number) => formatCentsToBRL(n, wb.hideValues);
  const days = cashCalendar(
    props,
    wb.totalConsolidatedBalanceInCents,
    new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }),
  );
  const negative = days.find((d) => d.balance < 0);
  const label = (d: string) => d.split('-').reverse().join('/');
  return (
    <section className="fm-panel p-4 sm:p-6 space-y-3">
      <h3 className="font-semibold">Fluxo de caixa · próximos 90 dias</h3>
      <div className="fm-card-grid sm:grid-cols-3 text-sm">
        <p>
          Saldo realizado <strong className="block">{money(wb.totalConsolidatedBalanceInCents)}</strong>
        </p>
        <p>
          Saídas comprometidas e previstas{' '}
          <strong className="block">
            {money(days.flatMap((d) => d.entries).reduce((n, e) => n - Math.min(0, e.value), 0))}
          </strong>
        </p>
        <p>
          Saldo em 90 dias <strong className="block">{money(days[89].balance)}</strong>
        </p>
      </div>
      {negative && !wb.hideValues && (
        <p className="text-rose-600">
          Primeiro saldo negativo em {label(negative.date)} · {money(negative.balance)}
        </p>
      )}
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer text-sm">Ver calendário diário e compromissos</summary>
        <p className="fm-muted my-2">
          Inclui pendências, previsões, regras futuras e faturas. Pendências e previsões vencidas entram hoje.
        </p>
        <div className="max-h-80 overflow-y-auto divide-y text-sm">
          {open &&
            days.map((d) => (
              <div className="py-2" key={d.date}>
                <div className="flex justify-between">
                  <span>{label(d.date)}</span>
                  <strong>{money(d.balance)}</strong>
                </div>
                {d.entries.map((e, i) => (
                  <div className="flex justify-between gap-2 text-xs break-all" key={i}>
                    <span>{e.name}</span>
                    <span>{money(e.value)}</span>
                  </div>
                ))}
              </div>
            ))}
        </div>
      </details>
    </section>
  );
}
