'use client';

import * as React from 'react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';

import { CreditCard as CreditCardIcon, Target, Boxes, ArrowLeftRight, Plus, Settings, Eye, EyeOff, Sun, Moon, Sparkles, Calendar, CalendarClock, BarChart3, Receipt, ChevronDown } from 'lucide-react';
import { Button } from '@/shared/ui/button';

import { Badge } from '@/shared/ui/badge';
import { Select } from '@/shared/ui/input';

import { HeaderModelSelector } from '@/features/ai-copilot/components/header-model-selector';
import { MONTH_NAMES_PT } from '@/shared/lib/currency';

import type { ActiveTab } from '@/features/dashboard/types/workbench-types';


export function WorkbenchHeader({ chatRef }: { chatRef: React.Ref<HTMLDivElement> }) {
  const { props, wb } = useWorkbench();
  const { selectedMonth, selectedYear } = props;
  const { activeTab, setActiveTab, hideValues, theme, setIsSettingsModalOpen, updatePeriodParams, handleToggleTheme, handleTogglePrivacy, handleOpenCreateTxModal } = wb;
  return (
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="max-w-[1520px] w-full mx-auto px-3.5 sm:px-8 py-2 grid grid-cols-[auto_1fr] lg:flex lg:items-center lg:justify-between gap-x-2 gap-y-2 min-h-14 sm:min-h-16">
          {/* Coluna Esquerda: Logo & Brand */}
          <div className="col-start-1 row-start-1 flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0 lg:order-1 xl:flex-1">
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-zinc-900 dark:bg-zinc-50 flex items-center justify-center text-white dark:text-zinc-950 font-bold text-base sm:text-lg shadow-sm shrink-0">
              FM
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm sm:text-base tracking-tight whitespace-nowrap">
                  FinMind
                </span>
                <Badge variant="neutral" className="hidden md:inline-flex">
                  Pessoal
                </Badge>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400 hidden 2xl:block whitespace-nowrap truncate">
                Gestão Patrimonial & Custos Estáticos
              </p>
            </div>
          </div>

          {/* Coluna Central Desktop: Seletor de Período Vigente Centralizado */}
          <div className="hidden lg:flex items-center justify-center shrink-0 lg:order-2">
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
          </div>

          {/* Período Mobile/Tablet (< 1024px) — compacto na linha 2 ao lado do Seletor de IA */}
          <div className="lg:hidden col-start-1 row-start-2 flex items-center min-w-0">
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
            className="col-start-2 row-start-2 min-w-0 flex items-center justify-end lg:order-3 lg:max-w-[20vw]"
          >
            <HeaderModelSelector />
          </div>

          {/* Ações Rápidas (Privacidade, Tema, Configurações, Novo Lançamento) */}
          <div className="col-start-2 row-start-1 flex items-center justify-end gap-1.5 sm:gap-2 min-w-0 shrink-0 lg:order-4">
            <div ref={chatRef} className="sm:hidden" />
            <Button
              variant="secondary"
              size="icon"
              data-agent-id="header.btn.privacy"
              onClick={handleTogglePrivacy}
              title={hideValues ? 'Mostrar valores' : 'Ocultar valores (Modo Privacidade)'}
              aria-label="Alternar Modo Privacidade"
              className="h-9 w-9 sm:h-10 sm:w-10"
            >
              {hideValues ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>

            <Button
              variant="secondary"
              size="icon"
              data-agent-id="header.btn.theme"
              onClick={handleToggleTheme}
              title="Alternar tema Claro/Escuro (Salvo no Banco)"
              aria-label="Alternar Tema"
              className="h-9 w-9 sm:h-10 sm:w-10"
            >
              {theme === 'DARK' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Button
              variant="secondary"
              size="icon"
              data-agent-id="header.btn.settings"
              onClick={() => setIsSettingsModalOpen(true)}
              title="Configurações salvas no banco"
              aria-label="Abrir Configurações"
              className="h-9 w-9 sm:h-10 sm:w-10"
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

        {/* Barra de Abas Desktop */}
        <div className="max-w-[1520px] w-full mx-auto px-4 sm:px-8 hidden sm:grid sm:grid-cols-4 lg:grid-cols-8 gap-1 border-t border-slate-100 dark:border-zinc-900 py-2">
          {[
            { id: 'overview', label: 'Visão Geral', icon: BarChart3 },
            { id: 'ai', label: 'Copiloto IA & Extrato', icon: Sparkles },
            { id: 'comparison', label: 'Comparativo Entre Meses', icon: ArrowLeftRight },
            { id: 'goals', label: 'Meta de Carteira & Custos Estáticos', icon: Target },
            { id: 'renewals', label: 'Renovação patrimonial', icon: Boxes },
            { id: 'forecast', label: 'Previsão de Valor', icon: CalendarClock },
            { id: 'accounts', label: 'Contas & Cartões', icon: CreditCardIcon },
            { id: 'transactions', label: 'Extrato & Comprovantes', icon: Receipt },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                data-agent-id={`nav.tab.${tab.id}`}
                aria-label={tab.id === 'renewals' ? 'Bens · Renovação patrimonial' : tab.label}
                aria-current={active ? 'page' : undefined}
                title={tab.label}
                onClick={() => { setActiveTab(tab.id as ActiveTab); window.scrollTo(0, 0); }}
                className={`inline-flex items-center justify-center gap-1.5 h-10 px-1 rounded-xl text-[13px] xl:text-sm font-medium whitespace-nowrap leading-none shrink-0 transition-all ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{{ overview: 'Início', ai: 'Copiloto IA', comparison: 'Comparar', goals: 'Metas',
                  renewals: 'Bens', forecast: 'Previsão', accounts: 'Contas', transactions: 'Extrato' }[tab.id]}</span>
              </button>
            );
          })}
        </div>
      </header>
  );
}