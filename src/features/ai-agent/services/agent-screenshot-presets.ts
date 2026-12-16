import type { ActiveTab } from '@/features/dashboard/types/workbench-types';

export function buildScreenshotArgsForTab(tab: ActiveTab): Record<string, unknown> {
  if (['fixed', 'budgets', 'categories', 'targets', 'cards', 'providers', 'import', 'reports', 'audit'].includes(tab)) {
    return { tab, title: 'FinMind', annotations: [{ targetId: 'nav.tab.' + tab, label: 'Seção atual' }] };
  }
  if (tab === 'renewals') {
    return { tab, title: 'Renovação de bens', annotations: [
      { targetId: 'nav.tab.renewals', label: 'Bens' },
      { targetId: 'renewals.btn.create', label: 'Planeje uma nova troca' },
    ] };
  }
  if (tab === 'goals') {
    return {
      tab: 'goals',
      title: 'Guia Visual: Metas de Carteira & Custos Estáticos',
      annotations: [
        { targetId: 'nav.tab.goals', label: 'Aba Metas & Custos Estáticos' },
        { targetId: 'goals.btn.create', label: 'Clique aqui para criar uma Meta' },
        { targetId: 'nav.tab.fixed', label: 'Cadastre Custos Estáticos aqui' },
      ],
    };
  }
  if (tab === 'transactions') {
    return {
      tab: 'transactions',
      title: 'Guia Visual: Extrato & Filtros de Lançamentos',
      annotations: [
        { targetId: 'transactions.filter.search', label: 'Busque por descrição ou #tag' },
        { targetId: 'transactions.filter.type', label: 'Filtre por Receita ou Despesa' },
        { targetId: 'header.btn.newTx', label: 'Clique para Novo Lançamento' },
      ],
    };
  }
  if (tab === 'forecast') {
    return {
      tab: 'forecast',
      title: 'Guia Visual: Previsão de Valor',
      annotations: [
        { targetId: 'nav.tab.forecast', label: 'Aba Previsão de Valor' },
        { targetId: 'forecast.btn.addIncome', label: 'Adicione ganhos ou gastos previstos' },
        { targetId: 'nav.tab.targets', label: 'Defina metas de saldo por data' },
      ],
    };
  }
  if (tab === 'accounts') {
    return {
      tab: 'accounts',
      title: 'Guia Visual: Contas & Cartões',
      annotations: [
        { targetId: 'nav.tab.accounts', label: 'Aba Contas & Cartões' },
        { targetId: 'accounts.btn.createAccount', label: 'Cadastre ou gerencie contas' },
        { targetId: 'nav.tab.cards', label: 'Adicione um cartão de crédito' },
      ],
    };
  }
  if (tab === 'ai') {
    return {
      tab: 'ai',
      title: 'Guia Visual: Copiloto IA',
      annotations: [
        { targetId: 'nav.tab.import', label: 'Importação e conciliação de extratos' },
        { targetId: 'nav.tab.reports', label: 'Gere diagnóstico financeiro com IA' },
      ],
    };
  }
  return {
    tab: tab === 'comparison' ? 'comparison' : 'overview',
    title:
      tab === 'comparison'
        ? 'Guia Visual: Comparativo Entre Meses'
        : 'Guia Visual: Visão Geral do FinMind',
    annotations: [
      { targetId: 'overview.kpis', label: 'Resumo do mês e saldo consolidado' },
      { targetId: 'header.btn.settings', label: 'Configurações, Estado/Cidade e Feriados' },
      { targetId: 'header.btn.newTx', label: 'Atalho para Novo Lançamento' },
    ],
  };
}
