---
docId: balance-targets
module: targets
version: 1.0.0
screens: ["targets"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_forecasts_and_simulations", "upsert_balance_target", "delete_balance_target"]
tags: ["saldo planejado", "meta por data", "dia da meta", "verificação", "projeção"]
---

# Metas de saldo por data

## Criar uma meta de saldo para um dia específico
Abra **Previsão → Metas por data** (`nav.tab.targets`) e toque em **Nova meta** (`forecast.btn.addTarget`). Informe nome, saldo planejado e dia da meta. Se disponível, **Usar projetado** preenche o campo com o saldo projetado geral. Confira o valor para a data escolhida e clique em **Salvar meta**.

## Interpretar a diferença entre projeção e saldo real
O cálculo parte do saldo atual e soma ganhos e subtrai gastos previstos até a data escolhida, inclusive. Eventos posteriores podem aparecer no total geral e ficar fora dessa meta. A partir do vencimento, a tela compara o saldo atual com o planejado e indica se ficou acima, abaixo ou igual. Essa comparação pode mudar com o saldo da conta. Ela não congela um extrato histórico.

## Alterar ou excluir
O Copiloto pode consultar, propor cadastro, alteração ou exclusão pelo título. Confira a proposta antes de confirmar. Excluir uma meta por data mantém os lançamentos reais.
