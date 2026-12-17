---
docId: agent-capabilities-and-limits
module: system
version: 2.1.0
screens: ["overview", "ai", "comparison", "goals", "forecast", "accounts", "transactions"]
relatedTools: ["query_cash_calendar", "change_forecast", "adjust_invoice", "set_account_archive", "query_financial_overview", "query_portfolio_goals", "query_expenses_and_transactions", "query_budgets", "query_static_rules", "query_credit_card_invoices", "query_categories", "query_health_reports", "compare_financial_periods", "query_forecasts_and_simulations", "search_financial_history", "generate_financial_report", "render_visual_content", "guide_feature_workflow", "capture_annotated_screen", "navigate_to_section"]
tags: ["agente", "capacidades", "limites", "ferramentas", "o que a ia faz", "nao consigo", "limitacao", "desfazer", "confirmacao", "sem chave", "modo local"]
---

# Capacidades e Limites do Agente IA

## Regra de ouro
O agente só afirma que **fez** algo quando uma ferramenta real foi executada e verificada no banco. Sem documentação, consulte os contratos das ferramentas e valide os dados atuais, os limites e os vínculos. Peça esclarecimento se houver ambiguidade. Se o pedido estiver fora das ferramentas disponíveis, ele deve **dizer claramente que não consegue** e, quando útil, mostrar na tela onde o usuário faz manualmente (`guide_feature_workflow`).

## O que o agente CONSULTA (sem confirmação)
- Visão geral, saldos, contas e cartões (`query_financial_overview`).
- Calendário de caixa de 90 dias, menor saldo e primeiro dia negativo (`query_cash_calendar`).
- Metas de carteira e progresso (`query_portfolio_goals`).
- Lançamentos por ID, realizados ou pendentes em consultas separadas. Totais por dia, conta, categoria, natureza ou tipo antes da paginação (`query_expenses_and_transactions`).
- Orçamentos e consumo (`query_budgets`), regras fixas com cartão vinculado e situação no mês (`query_static_rules`), faturas de cartão (`query_credit_card_invoices`), lista de categorias (`query_categories`).
- Diagnósticos de saúde financeira já salvos no painel (`query_health_reports`).
- Comparação de meses (`compare_financial_periods`), previsões e metas de saldo (`query_forecasts_and_simulations`), busca semântica no histórico (`search_financial_history`), relatório sob demanda (`generate_financial_report`) e gráficos/tabelas (`render_visual_content`, sempre depois de consultar dados reais).

## O que o agente ALTERA (sempre com confirmação e verificação)
- **Lançamentos:** criar (receita, despesa, transferência, cartão parcelado), editar, excluir (uma parcela ou a compra inteira), classificar em lote (com aprendizado para as próximas importações).
- **Metas de carteira:** criar, alterar, excluir. **Metas de saldo por data:** criar, alterar, excluir.
- **Regras mensais, semanais, quinzenais e anuais** com data inicial para frequências não mensais. É possível criar, editar, excluir, pular/reativar mês, ajustar valor em um mês, vincular/desvincular cartão de crédito.
- **Orçamentos:** definir, alterar, remover.
- **Categorias e subcategorias de um nível** com categoria principal do mesmo tipo. É possível criar, editar, excluir.
- **Contas e cartões:** criar e editar. Também é possível arquivar e reativar contas, pagar a fatura parcial ou integralmente, lançar créditos e débitos, estornar pagamentos avulsos e antecipar parcelas de faturas futuras sem pagamentos.
- **Previsão de valor:** criar, editar, excluir, cancelar e reabrir itens. Vincular ou desvincular um lançamento realizado por vez, inclusive para realização parcial.
- **Preferências:** tema, densidade, privacidade, ciclo mensal (dia 1 a 28), UF e cidade.

Na **edição**, só mudam os campos que você citar: o restante (dia da regra, cartão vinculado, bandeira, tipo da conta, prazo da meta, observações) é mantido.

## Sem chave de API (modo local)
Sem provedor de IA conectado, o agente só: conversa de forma simples, navega entre abas, abre guias passo a passo e capturas anotadas, aplica filtros no extrato, altera preferências (tema, UF, cidade, ciclo mensal), cria metas de carteira simples ("crie uma meta de viagem de R$ 5.000 até dezembro de 2027") e faz análises locais com seus dados. **As demais alterações exigem um provedor conectado** em **Copiloto IA → Conexões → Conector de Provedores**.

## O que o agente NÃO faz (orientar o usuário)
- Reset geral de dados, troca de senha e gestão de chaves de API (**bloqueado** por segurança).
- Importar/conciliar extratos, sincronizar feriados, exportar ou restaurar backup/snapshot.
- Excluir contas e cartões, editar parcelas individuais de uma compra parcelada.
- Gerar ou excluir os diagnósticos salvos do painel de saúde financeira (ele apenas os lê).
- Mudar os seletores de período A/B do Comparativo (ele consulta qualquer período por conta própria).
- Anexar comprovantes a lançamentos.
- Salvar planos de renovação, adicionar bens ou registrar trocas. Essas ações ficam em **Bens**. Projeções já sincronizadas podem aparecer na busca financeira.

## Como o agente evita erro
- Nome de conta, cartão, categoria, meta, regra ou previsão inexistente ou ambíguo → **não prepara nada** e mostra a mensagem com as opções encontradas.
- Antes de editar ou excluir, ele mostra o **Antes → Depois** e espera o clique em **Confirmar e Executar**.
- Em um lote, se uma etapa falhar, as outras continuam salvas e o **Desfazer** reverte as concluídas.
- Valores monetários são sempre em Reais; internamente em centavos. Projeções são estimativas, nunca garantias.
