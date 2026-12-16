'use client';

import { useState } from 'react';
import { House, Receipt, Plus, Boxes, LayoutGrid, CreditCard, Target, ArrowLeftRight,
  Sparkles, CalendarClock, FileUp, Check, ChevronRight } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { Modal } from '@/shared/ui/modal';
import { parentTab } from './section-navigation';
import type { ActiveTab } from '@/features/dashboard/types/workbench-types';

const shortcuts = [
  ['overview', 'Início', House], ['transactions', 'Extrato', Receipt],
  ['create', 'Lançar', Plus], ['renewals', 'Bens', Boxes], ['more', 'Mais', LayoutGrid],
] as const;
const more = [
  ['import', 'Importar extratos', FileUp, 'Arquivos ou texto do banco'],
  ['accounts', 'Contas', CreditCard, 'Saldos, cartões e faturas'],
  ['goals', 'Metas', Target, 'Objetivos, fixos e limites'],
  ['forecast', 'Previsão', CalendarClock, 'Entradas e gastos futuros'],
  ['comparison', 'Comparar', ArrowLeftRight, 'Diferenças entre dois meses'],
  ['ai', 'Copiloto IA', Sparkles, 'Conversa, diagnóstico e conexões'],
] as const;

export function WorkbenchMobileBottomNav() {
  const { wb: { activeTab, setActiveTab, handleOpenCreateTxModal } } = useWorkbench();
  const [open, show] = useState(false);
  const current = parentTab(activeTab);
  const extra = more.find(([id]) => id === current);
  function choose(id: ActiveTab) {
    show(false);
    setActiveTab(id);
    window.scrollTo(0, 0);
  }
  return <>
    <nav aria-label="Menu principal" className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 shadow-[0_-4px_18px_rgb(0_0_0/0.05)] backdrop-blur-md px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1">
      {shortcuts.map(([id, label, Icon]) => {
        const active = id === current || (id === 'more' && (open || !!extra));
        const create = id === 'create';
        return <button key={id} type="button"
          data-agent-mobile-id={create ? 'header.btn.newTx' : id === 'more' ? 'nav.more' : 'nav.tab.' + id}
          aria-label={create ? 'Novo Lançamento' : undefined}
          aria-current={active ? 'page' : undefined}
          aria-expanded={id === 'more' ? open : undefined}
          onClick={() => create ? handleOpenCreateTxModal() : id === 'more' ? show(true) : choose(id)}
          className={'flex flex-col items-center justify-center gap-1 min-h-14 text-xs font-semibold rounded-xl ' +
            (active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-zinc-400')}>
          <span className={'grid place-items-center h-8 w-12 rounded-2xl ' + (create ?
            'bg-indigo-600 text-white shadow-md shadow-indigo-600/25' : active ? 'bg-indigo-100 dark:bg-indigo-500/20' : '')}>
            <Icon className="size-5" aria-hidden />
          </span>
          {label}
        </button>;
      })}
    </nav>
    <Modal isOpen={open} onClose={() => show(false)} title="Mais opções" maxWidth="sm">
      <div className="space-y-1 -mx-1">
        {more.map(([id, name, Icon, hint]) =>
          <button key={id} type="button" data-agent-mobile-id={'nav.tab.' + id}
            aria-current={current === id ? 'page' : undefined} onClick={() => choose(id)}
            className={`flex items-center gap-3 text-left p-3 w-full rounded-2xl transition-colors active:bg-indigo-100 dark:active:bg-indigo-500/20
              ${current === id ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200' : '[@media(hover:hover)]:hover:bg-slate-100 dark:[@media(hover:hover)]:hover:bg-zinc-800'}`}>
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="flex-1 text-base font-semibold">{name}
              <span className="block text-[13px] leading-5 font-normal text-slate-600 dark:text-zinc-300">{hint}</span>
            </span>
            {current === id ? <Check aria-hidden className="size-5 shrink-0" /> : <ChevronRight aria-hidden className="size-4 shrink-0 text-slate-400" />}
          </button>)}
      </div>
    </Modal>
  </>;
}
