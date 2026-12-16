'use client';

import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import type { ActiveTab } from '@/features/dashboard/types/workbench-types';

const sections: Partial<Record<ActiveTab, [ActiveTab, string][]>> = {
  accounts: [['accounts', 'Contas'], ['cards', 'Cartões e faturas']],
  transactions: [['transactions', 'Lançamentos'], ['categories', 'Categorias']],
  goals: [['goals', 'Metas'], ['fixed', 'Fixos'], ['budgets', 'Limites']],
  forecast: [['forecast', 'Previsões'], ['targets', 'Metas por data']],
  ai: [['ai', 'Conversa'], ['reports', 'Diagnóstico'], ['providers', 'Conexões'], ['audit', 'Atividade']],
};

export function parentTab(tab: ActiveTab): ActiveTab {
  return sectionsFor(tab)?.[0][0] ?? tab;
}

function sectionsFor(tab: ActiveTab) {
  return Object.values(sections).find(items => items?.some(([key]) => key === tab));
}

export function SectionNavigation() {
  const { wb: { activeTab, setActiveTab } } = useWorkbench();
  const items = sectionsFor(activeTab);
  if (!items) return null;
  return (
    <div role="navigation" aria-label="Nesta seção" className="flex gap-1 sm:w-fit max-w-full rounded-2xl bg-slate-200/70 dark:bg-zinc-900 p-1">
      {items.map(([key, name]) => (
        <button key={key} type="button" aria-current={key === activeTab ? 'page' : undefined}
          data-agent-id={key === items[0][0] ? undefined : 'nav.tab.' + key}
          onClick={() => setActiveTab(key)}
          className="min-h-11 sm:min-h-10 flex-auto sm:flex-none px-0 min-[360px]:px-1 sm:px-5 rounded-xl text-xs min-[380px]:text-sm font-medium text-slate-600 dark:text-zinc-300 hover:text-indigo-700 dark:hover:text-indigo-300 aria-[current]:bg-white dark:aria-[current]:bg-zinc-700 aria-[current]:text-indigo-700 dark:aria-[current]:text-indigo-200 aria-[current]:shadow-sm aria-[current]:font-semibold transition-colors">
          {name}
        </button>
      ))}
    </div>
  );
}
