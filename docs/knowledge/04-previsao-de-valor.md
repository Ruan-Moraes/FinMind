---
docId: value-forecast
module: forecast
version: 2.2.0
screens: ["forecast"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_forecasts_and_simulations", "upsert_value_forecast", "delete_value_forecast"]
tags: ["previsão", "ganho previsto", "gasto previsto", "fluxo futuro", "projeção"]
---

# Previsões de ganhos e gastos

## Cadastrar uma previsão de saldo
Em **Previsão** (`nav.tab.forecast`), use **Ganho** (`forecast.btn.addIncome`) para uma entrada esperada ou **Gasto** (`forecast.btn.addExpense`) para uma saída futura. Informe descrição, valor positivo e data prevista. A observação é opcional. Escolha **Salvar ganho** ou **Salvar gasto**. Cancelar descarta o rascunho.

## Evitar dupla contagem
O saldo projetado combina o saldo atual com os ganhos e gastos previstos. Uma previsão não cria um lançamento real. Em **Gerenciar previsão**, use **Vincular lançamento do período** para associar uma movimentação concluída. Se o pagamento for parcial, só a diferença continua prevista. É possível desfazer o vínculo, adiar, cancelar ou reabrir a previsão. Para conferir um alvo em um dia específico, abra **Metas por data**.

## Editar ou excluir pelo chat
Informe o título atual e o que deseja alterar. Se o título for ambíguo, identifique o item antes de confirmar. O Copiloto pode criar, alterar e excluir previsões mediante confirmação.

## Consultar o fluxo de caixa
O calendário projeta os próximos 90 dias e destaca o primeiro dia com saldo negativo. Confira pendências, faturas, recorrências e previsões antes de assumir um novo compromisso.

Para transformar uma previsão de gasto em ganho ou reduzir seu valor abaixo da parte realizada, desfaça os vínculos incompatíveis antes de pedir a alteração ao Copiloto.
