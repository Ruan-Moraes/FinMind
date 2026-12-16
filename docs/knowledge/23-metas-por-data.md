---
docId: balance-targets
module: targets
version: 1.2.0
screens: ["targets"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_forecasts_and_simulations", "upsert_balance_target", "delete_balance_target"]
tags: ["saldo planejado", "meta por data", "dia da meta", "verificação", "projeção"]
---

# Metas de saldo por data

## Criar uma meta de saldo para um dia específico
Abra **Previsão → Metas por data** (`nav.tab.targets`) e toque em **Nova meta** (`forecast.btn.addTarget`). Informe nome, saldo planejado e dia da meta. Se disponível, **Usar projetado** preenche o campo com o saldo projetado geral. Confira o valor para a data escolhida e clique em **Salvar meta**.

## Interpretar a diferença entre projeção e saldo real
O cálculo parte do saldo atual e soma ganhos e subtrai gastos previstos até a data escolhida, inclusive. Eventos posteriores podem aparecer no total geral e ficar fora dessa meta. Depois de encerrado o dia da meta, o painel registra o saldo reconstruído para aquela data e o compara com o planejado. Alterações manuais do saldo e arquivamentos anteriores à primeira consolidação podem afetar essa reconstrução.

## Alterar ou excluir
O Copiloto pode consultar, propor cadastro, alteração ou exclusão pelo título. Confira a proposta antes de confirmar. Excluir uma meta por data mantém os lançamentos reais.

Alterar o nome, o valor planejado ou as notas preserva o saldo histórico consolidado. Mudar a data exige uma nova apuração.
