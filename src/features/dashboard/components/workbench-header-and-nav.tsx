'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { CreditCard as CreditCardIcon, Target, Boxes, ArrowLeftRight, Plus, Settings, Eye, EyeOff, Sun, Moon, Sparkles, Calendar, CalendarClock, BarChart3, Receipt, FileUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';

import { Brand } from '@/shared/ui/brand';
import { Select } from '@/shared/ui/input';

import { HeaderModelSelector } from '@/features/ai-copilot/components/header-model-selector';
import { MONTH_NAMES_PT } from '@/shared/lib/currency';

import { parentTab } from './section-navigation';
import type { ActiveTab } from '@/features/dashboard/types/workbench-types';


export function WorkbenchHeader({ chatRef }: { chatRef: React.Ref<HTMLDivElement> }) {
  const { props, wb } = useWorkbench();
  const { selectedMonth, selectedYear } = props;
  const { activeTab, setActiveTab, hideValues, setIsSettingsModalOpen, updatePeriodParams, handleToggleTheme, handleTogglePrivacy, handleOpenCreateTxModal } = wb;
  function moveMonth(delta: number) {
    const next = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    updatePeriodParams({ month: next.getMonth() + 1, year: next.getFullYear() });
  }
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="w-full fm-gutter py-2 grid grid-cols-[minmax(0,1fr)_auto] lg:flex lg:items-center lg:justify-between gap-x-2 gap-y-2 min-h-14 sm:min-h-16">
          <div className="col-start-1 row-start-1 flex items-center min-w-0 lg:order-1 lg:flex-1">
            <Brand compact />
          </div>
          <div className="hidden lg:flex items-center justify-center shrink-0 lg:order-2 gap-1">
            <button type="button" aria-label="Ir ao mês anterior" onClick={() => moveMonth(-1)}
              className="grid place-items-center size-10 rounded-xl hover:bg-indigo-50 dark:hover:bg-zinc-800">
              <ChevronLeft className="size-4" />
            </button>
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200/90 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/90 px-3 h-10 shadow-sm shrink-0">
              <Calendar className="h-4 w-4 text-indigo-500 shrink-0 mr-1" />
              <div className="relative flex items-center">
                <select
                  aria-label="Selecionar Mês"
                  data-agent-id="header.period.month"
                  value={selectedMonth}
                  onChange={(e) => updatePeriodParams({ month: Number(e.target.value) })}
                  className="appearance-none bg-transparent text-sm font-semibold text-slate-900 dark:text-zinc-100 focus:outline-none cursor-pointer pl-1 pr-6"
                >
                  {MONTH_NAMES_PT.map((name, idx) => (
                    <option
                      key={name}
                      value={idx + 1}
                      className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                    >
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-1 h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
              </div>

              <span className="h-4 w-px bg-slate-200 dark:bg-zinc-800 mx-1" />

              <div className="relative flex items-center">
                <select
                  aria-label="Selecionar Ano"
                  data-agent-id="header.period.year"
                  value={selectedYear}
                  onChange={(e) => updatePeriodParams({ year: Number(e.target.value) })}
                  className="appearance-none bg-transparent text-sm font-semibold tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none cursor-pointer pl-1 pr-5"
                >
                  {[selectedYear - 1, selectedYear, selectedYear + 1].map((yr) => (
                    <option
                      key={yr}
                      value={yr}
                      className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                    >
                      {yr}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0.5 h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
              </div>
            </div>
            <button type="button" aria-label="Ir ao mês seguinte" onClick={() => moveMonth(1)}
              className="grid place-items-center size-10 rounded-xl hover:bg-indigo-50 dark:hover:bg-zinc-800">
              <ChevronRight className="size-4" />
            </button>
          </div>

          {/* Período Mobile/Tablet (< 1024px) — compacto na linha 2 ao lado do Seletor de IA */}
          <div className="lg:hidden col-start-1 col-span-2 row-start-2 flex items-center min-w-0">
            <div className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/90 dark:bg-zinc-900/90 p-1 pl-2 h-9 shadow-sm max-w-full">
              <Calendar className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
              <div data-agent-mobile-id="header.period.month" className="w-[96px] sm:w-[110px]">
                <Select
                  aria-label="Selecionar Mês Mobile"
                  value={String(selectedMonth)}
                  onChange={(e) => updatePeriodParams({ month: Number(e.target.value) })}
                  className="!h-7 !border-0 !bg-transparent !shadow-none !pl-1 !pr-0.5 !gap-1 !text-xs !font-semibold !rounded-lg"
                >
                  {MONTH_NAMES_PT.map((name, idx) => (
                    <option key={name} value={String(idx + 1)}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
              <span className="h-3.5 w-px bg-slate-200 dark:bg-zinc-800 shrink-0" />
              <div data-agent-mobile-id="header.period.year" className="w-[66px] sm:w-[70px]">
                <Select
                  aria-label="Selecionar Ano Mobile"
                  value={String(selectedYear)}
                  onChange={(e) => updatePeriodParams({ year: Number(e.target.value) })}
                  className="!h-7 !border-0 !bg-transparent !shadow-none !pl-1 !pr-0.5 !gap-1 !text-xs !font-semibold tabular-nums !rounded-lg"
                >
                  {[selectedYear - 1, selectedYear, selectedYear + 1].map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {/* Seletor de Modelos IA (única instância no DOM, fluido na linha 2 mobile e inline no desktop) */}
          <div
            data-agent-id="header.model.selector"
            className="col-start-1 col-span-2 row-start-2 ml-[204px] sm:ml-[225px] lg:ml-0 min-w-0 flex items-center justify-end lg:order-3 lg:max-w-[17vw] xl:max-w-[21vw] 2xl:max-w-[360px]"
          >
            <HeaderModelSelector />
          </div>

          {/* Ações Rápidas (Privacidade, Tema, Configurações, Novo Lançamento) */}
          <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 sm:gap-2 min-w-0 shrink-0 lg:order-4">
            <div ref={chatRef} />
            <Button
              variant="ghost"
              size="icon"
              data-agent-id="header.btn.privacy"
              onClick={handleTogglePrivacy}
              title={hideValues ? 'Mostrar valores' : 'Ocultar valores (Modo Privacidade)'}
              aria-label="Alternar Modo Privacidade"
              className="size-10"
            >
              {hideValues ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              data-agent-id="header.btn.theme"
              onClick={handleToggleTheme}
              title="Alternar tema"
              aria-label="Alternar Tema"
              className="size-10"
            >
              <Sun className="hidden dark:block size-4" /><Moon className="dark:hidden size-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              data-agent-id="header.btn.settings"
              onClick={() => setIsSettingsModalOpen(true)}
              title="Configurações"
              aria-label="Abrir Configurações"
              className="size-10"
            >
              <Settings className="h-4 w-4" />
            </Button>

            <Button
              variant="primary"
              size="md"
              data-agent-id="header.btn.newTx"
              onClick={() => handleOpenCreateTxModal()}
              className="hidden sm:inline-flex"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Novo Lançamento</span>
            </Button>
          </div>
        </div>

      </header>
      <div role="navigation" aria-label="Seções do FinMind" className="fm-navigation">
        {[
          { id: 'overview', label: 'Visão Geral', icon: BarChart3, name: 'Início', group: 'Dia a dia' },
          { id: 'transactions', label: 'Extrato & Comprovantes', icon: Receipt, name: 'Extrato' },
          { id: 'import', label: 'Importar extratos', icon: FileUp, name: 'Importar' },
          { id: 'accounts', label: 'Contas & Cartões', icon: CreditCardIcon, name: 'Contas' },
          { id: 'goals', label: 'Meta de Carteira & Custos Estáticos', icon: Target, name: 'Metas', group: 'Planejamento' },
          { id: 'renewals', label: 'Bens · Renovação patrimonial', icon: Boxes, name: 'Bens' },
          { id: 'forecast', label: 'Previsão de Valor', icon: CalendarClock, name: 'Previsão' },
          { id: 'comparison', label: 'Comparativo Entre Meses', icon: ArrowLeftRight, name: 'Comparar', group: 'Análises' },
          { id: 'ai', label: 'Copiloto IA', icon: Sparkles, name: 'Copiloto IA' },
        ].map(({ id, label, icon: Icon, name, group }) => (
          <React.Fragment key={id}>
            {group && <span className="hidden xl:block text-xs font-semibold tracking-wide text-slate-500 dark:text-zinc-400 shrink-0 px-3 pb-1 mt-5 first:mt-0">{group}</span>}
            <button type="button" data-agent-id={`nav.tab.${id}`} aria-label={label} title={label}
              aria-current={parentTab(activeTab) === id ? 'page' : undefined}
              onClick={() => setActiveTab(id as ActiveTab)}>
              <Icon className="size-[18px] shrink-0" aria-hidden />
              {name}
            </button>
          </React.Fragment>
        ))}
      </div>
    </>
  );
}
