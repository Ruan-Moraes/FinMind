'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { CreditCard as CreditCardIcon, Target, ArrowLeftRight, Plus, Sparkles, BarChart3, Receipt, CalendarClock } from 'lucide-react';

import type { ActiveTab } from '@/features/dashboard/types/workbench-types';


export function WorkbenchMobileBottomNav() {
  const { wb } = useWorkbench();
  const { activeTab, setActiveTab, handleOpenCreateTxModal } = wb;
  return (
    <>
      {/* Bottom Navigation Mobile + Floating Action Button (Thumb Zone - DESIGN_SYSTEM.md) */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-7 gap-0.5">
        {[
          { id: 'overview', label: 'Início', icon: BarChart3 },
          { id: 'ai', label: 'IA', icon: Sparkles },
          { id: 'comparison', label: 'Comparar', icon: ArrowLeftRight },
          { id: 'goals', label: 'Metas', icon: Target },
          { id: 'forecast', label: 'Previsão', icon: CalendarClock },
          { id: 'accounts', label: 'Contas', icon: CreditCardIcon },
          { id: 'transactions', label: 'Extrato', icon: Receipt },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-agent-mobile-id={`nav.tab.${item.id}`}
              onClick={() => setActiveTab(item.id as ActiveTab)}
              className={`flex flex-col items-center justify-center min-w-0 min-h-[44px] py-1 px-0.5 rounded-xl text-[9.5px] min-[390px]:text-[10.5px] leading-tight tracking-tighter transition-colors touch-manipulation ${
                active
                  ? 'bg-slate-900/5 dark:bg-zinc-100/10 text-zinc-900 dark:text-zinc-50 font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 font-medium'
              }`}
            >
              <Icon className="h-4 w-4 mb-0.5 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Botão Flutuante Mobile (+ Novo Lançamento) */}
      <button
        type="button"
        data-agent-mobile-id="header.btn.newTx"
        onClick={() => handleOpenCreateTxModal()}
        aria-label="Novo Lançamento"
        className="sm:hidden fixed right-3.5 bottom-[calc(4.35rem+env(safe-area-inset-bottom))] z-40 h-11 px-3.5 rounded-full bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-950 shadow-xl flex items-center gap-1.5 font-semibold text-xs touch-manipulation active:scale-95 transition-transform"
      >
        <Plus className="h-4 w-4 shrink-0" />
        <span>Lançar</span>
      </button>
    </>
  );
}