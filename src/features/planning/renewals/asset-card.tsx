import { ChevronDown, Star, CalendarDays, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { formatCentsToBRL, MONTH_NAMES_PT } from '@/shared/lib/currency';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { label, type simulate } from './model';
import type { Editing } from './editor';

type Row = ReturnType<typeof simulate>['rows'][number];
export const muted = 'text-slate-600 dark:text-zinc-400';
export function dateText(month: number) {
  return MONTH_NAMES_PT[month % 12] + ' de ' + Math.floor(month / 12);
}

export function AssetCard({ row, now, edit, remove, pending, budget }: {
  row: Row; now: number; edit: (e: Editing) => void; remove: () => void;
  pending: boolean; budget: number | null;
}) {
  const { props: { accounts }, wb: { hideValues } } = useWorkbench();
  const money = (n: number) => formatCentsToBRL(n, hideValues);
  const { a, saved, gap, target, due, left, monthly, expected, assigned, short } = row;
  const pct = target ? Math.min(100, Math.floor(saved / target * 100)) : 100;
  const late = expected !== null && saved < expected;
  const status = !left ? 'Troca pendente' : short || assigned < monthly ? 'Verba insuficiente'
    : late ? 'Em atraso' : gap ? 'Em dia' : 'Reserva completa';
  const line = (title: string, value: string) => <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
    <dt className={muted}>{title}</dt><dd className="font-medium break-words min-w-0">{value}</dd>
  </div>;
  return <article className="rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm min-w-0">
    <details className="group">
      <summary className="cursor-pointer list-none p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            {a.group && <span className={'text-xs break-words ' + muted}>{a.group}</span>}
            <h4 className="font-semibold text-base break-words">{a.name}
              {a.priority && <Star aria-label="Prioritário" className="inline ml-1 size-4 fill-amber-400 text-amber-400" />}</h4>
          </div>
          <ChevronDown className="size-5 shrink-0 text-slate-500 group-open:rotate-180" />
        </div>
        <div className={'flex items-center gap-1.5 text-xs mt-1 ' + muted}>
          <CalendarDays className="size-3.5" />{dateText(due)}
          {left > 0 && <span>· {left} {left === 1 ? 'mês' : 'meses'}</span>}
        </div>
        <div className="flex items-center justify-between gap-2 mt-4 flex-wrap">
          <span><strong className="text-lg tracking-tight">{money(monthly)}</strong>
            <span className={'text-xs ' + muted}> /mês</span></span>
          {!hideValues && <span className={'text-xs font-medium rounded-full px-2.5 py-1 ' +
            (!left || late || short || assigned < monthly ? 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300'
            : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300')}>{status}</span>}
        </div>
        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden mt-3">
          <div className="h-full bg-indigo-500" style={{ width: (hideValues ? 0 : pct) + '%' }} />
        </div>
        <div className={'flex justify-between gap-2 mt-2 text-xs ' + muted}>
          <span>{money(saved)} de {money(target)}</span>{!hideValues && <span>{pct}%</span>}
        </div>
      </summary>
      <div className="px-4 sm:px-5 pb-4 space-y-4">
        <dl className="pt-4 border-t border-slate-200 dark:border-zinc-800 text-sm space-y-2">
          {line('Preço futuro', money(row.gross))}
          {a.resale > 0 && line('Revenda prevista', money(a.resale))}
          {line('Falta guardar', money(gap))}
          {line('Manutenção mensal incluída', money(a.maintenance))}
          {line('Origem', a.account ? accounts.find(b => b.id === a.account)?.name ?? 'Conta indisponível' : 'Saldo informado')}
          {expected !== null && line('Previsto até ' + label(now), money(expected))}
          {late && line('Atraso acumulado', money(expected - saved))}
          {budget !== null && line('Verba mensal destinada', money(assigned))}
          {short > 0 && line('Falta prevista na troca', money(short))}
          {assigned < a.maintenance && line('Manutenção sem cobertura', money(a.maintenance - assigned))}
        </dl>
        {a.term > a.life && <p>O prazo supera a vida útil em {a.term - a.life} meses.</p>}
        {!hideValues && <fieldset disabled={pending} className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => edit({ initial: a })}>Editar / simular</Button>
          <Button variant="secondary" size="sm" onClick={() => edit({ previous: a,
            initial: { ...a, start: now, base: now, baseline: undefined, price: 0, saved: 0, term: a.life } })}>Registrar troca</Button>
          <Button variant="ghost" size="sm" aria-label={'Remover ' + a.name} onClick={remove}>
            <Trash2 className="size-4 text-rose-500" /></Button>
        </fieldset>}
      </div>
    </details>
  </article>;
}
