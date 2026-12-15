'use client';

import { ArrowDownLeft, ArrowUpRight, ChevronRight, CreditCard, SlidersHorizontal, Wallet } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { formatCentsToBRL, formatPercent, MONTH_NAMES_PT } from '@/shared/lib/currency';

export function OverviewKpiCards() {
  const { props, wb } = useWorkbench();
  const { selectedMonth, creditCards, staticBaseline, monthSummary } = props;
  const { setActiveTab, hideValues, handleOpenCreateAccountModal, handleOpenEditAccountModal,
    activeAccounts, totalConsolidatedBalanceInCents, totalOpenInvoicesInCents } = wb;
  const money = (value: number) => formatCentsToBRL(value, hideValues);
  const count = activeAccounts.length;
  const flow = [
    { label: 'Receitas', amount: monthSummary.totalIncomeInCents, Icon: ArrowDownLeft,
      color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300' },
    { label: 'Despesas', amount: monthSummary.totalExpenseInCents, Icon: ArrowUpRight,
      color: 'bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300' },
  ];
  const shortcuts = [
    { title: 'Renda livre', Icon: SlidersHorizontal, amount: staticBaseline.freeDiscretionaryIncomeInCents,
      caption: staticBaseline.staticIncomeInCents && !hideValues ?
        formatPercent(staticBaseline.commitmentPercent) + ' da renda fixa comprometida' : 'Após gastos fixos', tab: 'goals' },
    { title: 'Faturas em aberto', Icon: CreditCard, amount: totalOpenInvoicesInCents,
      caption: creditCards.length === 1 ? '1 cartão' : creditCards.length + ' cartões', tab: 'accounts' },
  ] as const;
  return <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.2fr_1.4fr_1fr_1fr]">
    <div className="fm-total col-span-2 sm:col-span-1 p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex gap-2 items-center text-sm font-medium"><Wallet className="size-4" />Saldo em Contas</span>
        <button type="button" className="px-3 min-h-9 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold"
          onClick={() => count === 1 ? handleOpenEditAccountModal(activeAccounts[0])
            : count ? setActiveTab('accounts') : handleOpenCreateAccountModal()}>
          {count === 1 ? 'Editar' : count ? 'Ver contas' : 'Criar conta'}
        </button>
      </div>
      <div>
        <div className="fm-number text-3xl">{money(totalConsolidatedBalanceInCents)}</div>
        <p className="text-indigo-100 text-xs mt-1">{count === 1 ? '1 conta ativa' : count + ' contas ativas'}</p>
      </div>
    </div>
    <div className="fm-panel col-span-2 sm:col-span-1 flex flex-col justify-between gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap gap-x-2 items-center justify-between">
        <span className="text-sm font-medium">Balanço de {MONTH_NAMES_PT[selectedMonth - 1].toLowerCase()}</span>
        <strong className="text-lg fm-number">{money(monthSummary.netBalanceInCents)}</strong>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {flow.map(({label, amount, Icon, color}) => <div key={label}>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300">
            <Icon className={'size-6 rounded-full p-1 ' + color} />{label}
          </div>
          <div className="mt-1 fm-number text-base">{money(amount)}</div>
        </div>)}
      </div>
    </div>
    {shortcuts.map(({ title, Icon, amount, caption, tab }) =>
      <button key={tab} type="button" onClick={() => setActiveTab(tab)}
        className="fm-panel p-3 sm:p-5 flex flex-col text-left justify-between gap-2 hover:border-indigo-400 dark:hover:border-indigo-400">
        <span className="flex items-center w-full gap-1.5 text-xs sm:text-sm font-medium">
          <Icon className="size-4 text-indigo-500 dark:text-indigo-300 shrink-0" />{title}
          <ChevronRight className="hidden sm:block ml-auto size-4 text-slate-500 shrink-0" />
        </span>
        <span className="block">
          <span className="fm-number text-lg sm:text-2xl">{money(amount)}</span>
          <span className="block mt-1 text-xs text-slate-600 dark:text-zinc-400">{caption}</span>
        </span>
      </button>)}
  </div>;
}
