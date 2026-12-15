'use client';

import { useState } from 'react';
import { House, Receipt, Plus, Boxes, LayoutGrid, CreditCard, Target, ArrowLeftRight,
  Sparkles, CalendarClock, Check } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { Modal } from '@/shared/ui/modal';
import type { ActiveTab } from '@/features/dashboard/types/workbench-types';

const shortcuts = [
  ['overview', 'Início', House], ['transactions', 'Extrato', Receipt],
  ['create', 'Lançar', Plus], ['renewals', 'Bens', Boxes], ['more', 'Mais', LayoutGrid],
] as const;
const more = [
  ['accounts', 'Contas', CreditCard, 'Saldos, cartões e faturas'],
  ['goals', 'Metas', Target, 'Metas de carteira e custos fixos'],
  ['forecast', 'Previsão', CalendarClock, 'Entradas e gastos futuros'],
  ['comparison', 'Comparar', ArrowLeftRight, 'Resultados de cada mês'],
  ['ai', 'Copiloto IA', Sparkles, 'Análises e importação de extratos'],
] as const;

export function WorkbenchMobileBottomNav() {
  const { wb: { activeTab, setActiveTab, handleOpenCreateTxModal } } = useWorkbench();
  const [open, show] = useState(false);
  const extra = more.find(([id]) => id === activeTab);
  function choose(id: ActiveTab) {
    show(false);
    setActiveTab(id);
    window.scrollTo(0, 0);
  }
  return <>
    <nav aria-label="Menu principal" className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5">
      {shortcuts.map(([id, label, Icon]) => {
        const active = id === activeTab || (id === 'more' && (open || !!extra));
        const create = id === 'create';
        return <button key={id} type="button"
          data-agent-mobile-id={create ? 'header.btn.newTx' : id === 'more' ? 'nav.more' : 'nav.tab.' + id}
          aria-label={create ? 'Novo Lançamento' : undefined}
          aria-current={active ? 'page' : undefined}
          aria-expanded={id === 'more' ? open : undefined}
          onClick={() => create ? handleOpenCreateTxModal() : id === 'more' ? show(true) : choose(id)}
          className={'flex flex-col items-center justify-center gap-0.5 min-h-14 text-xs font-medium rounded-xl ' +
            (active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-zinc-400')}>
          <span className={'grid place-items-center h-8 w-12 rounded-2xl ' + (create ?
            'bg-indigo-600 text-white shadow-sm' : active ? 'bg-indigo-100 dark:bg-indigo-500/20' : '')}>
            <Icon className="size-5" aria-hidden />
          </span>
          {label}
        </button>;
      })}
    </nav>
    <Modal isOpen={open} onClose={() => show(false)} title="Mais opções" maxWidth="sm">
      <div className="divide-y divide-slate-100 dark:divide-zinc-800">
        {more.map(([id, name, Icon, hint]) =>
          <button key={id} type="button" data-agent-mobile-id={'nav.tab.' + id}
            aria-current={activeTab === id ? 'page' : undefined} onClick={() => choose(id)}
            className="flex items-center gap-3 text-left py-3 w-full hover:bg-slate-50 dark:hover:bg-zinc-800">
            <Icon className="size-5 text-indigo-600 dark:text-indigo-400" />
            <span className="flex-1 text-sm font-semibold">{name}
              <span className="block text-xs font-normal text-slate-500 dark:text-zinc-400">{hint}</span>
            </span>
            {activeTab === id && <Check className="size-5 text-emerald-500" />}
          </button>)}
      </div>
    </Modal>
  </>;
}
