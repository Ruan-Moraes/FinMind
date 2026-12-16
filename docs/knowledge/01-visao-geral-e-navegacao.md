---
docId: overview-and-navigation
module: overview
version: 2.0.0
screens: ["overview", "header"]
relatedTools: ["navigate_to_section", "change_period", "update_user_preferences", "guide_feature_workflow", "capture_annotated_screen"]
tags: ["visao geral", "dashboard", "header", "navegacao", "periodo", "mes", "ano", "tema", "privacidade", "kpi"]
---

# Visão Geral e Navegação Global

## Onde encontrar
- **Cabeçalho (Header):** Reúne os controles do período e os atalhos.
  - Seletor de Mês (`header.period.month`) e Ano (`header.period.year`) vigentes.
  - Seletor de Modelo de IA (`header.model.selector`).
  - Alternar Modo Privacidade (`header.btn.privacy`).
  - Alternar Tema Claro/Escuro (`header.btn.theme`).
  - Abrir Configurações & Preferências (`header.btn.settings`).
  - Atalho **Novo Lançamento** no computador (`header.btn.newTx`).
## Navegação
1. Início (`nav.tab.overview`) mostra o resumo do mês.
2. Extrato (`nav.tab.transactions`) dá acesso a Lançamentos e Categorias.
3. Importar (`nav.tab.import`) recebe extratos bancários e faturas.
4. Contas (`nav.tab.accounts`) permite alternar entre contas e Cartões e faturas.
5. Metas (`nav.tab.goals`) tem telas próprias para Metas, Fixos e Limites.
6. Bens (`nav.tab.renewals`) planeja manutenção e substituições.
7. Previsão (`nav.tab.forecast`) separa previsões e metas por data.
8. Comparar (`nav.tab.comparison`) compara dois meses.
9. Copiloto IA (`nav.tab.ai`) abre a conversa. Diagnóstico, Conexões e Atividade têm telas próprias.

## No celular
O rodapé tem Início, Extrato, Lançar, Bens e Mais. Abra Mais para acessar Importar extratos, Contas, Metas, Previsão, Comparar e Copiloto IA. O chat fica no cabeçalho.

## Componentes da Visão Geral
- **Cartões de KPI:** Saldo em Contas, Balanço do mês, Renda livre e Faturas em aberto.
- **Destaques do Mês:** Categoria campeã de gastos, item individual mais caro, total de custos estáticos e gastos variáveis, com atalho para o Comparativo Entre Meses.
- **Gráficos:** Evolução de receitas vs. despesas nos últimos 6 meses e distribuição de gastos por categoria.
- **Alerta de Comprometimento Fixo:** Exibido no topo caso os custos estáticos ultrapassem os ganhos estáticos garantidos.

## Pré-condições e Efeitos Colaterais
- Trocar o período (`change_period`) atualiza os parâmetros `month` e `year` na URL e recarrega todas as métricas, extrato, faturas e orçamentos do mês escolhido.
