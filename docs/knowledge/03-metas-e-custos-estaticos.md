---
docId: goals-and-static-rules
module: goals
version: 2.0.0
screens: ["goals", "modal:GOAL"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_portfolio_goals", "upsert_portfolio_goal", "delete_portfolio_goal"]
tags: ["meta", "objetivo", "carteira", "patrimônio", "metas juntas", "simulador"]
---

# Metas de carteira e simulação conjunta

## Cadastrar ou editar uma meta de carteira
1. Navegar até `nav.tab.goals`.
2. Clicar em **Nova meta** (`goals.btn.create`) para nova meta, ou no ícone de lápis em um card de meta existente para editar.
3. Preencher:
   - **Título da Meta** (`modal.goal.input.title`): ex. "Reserva de Emergência".
   - **Valor Alvo** (`modal.goal.input.targetAmount`): valor em BRL maior que zero (ex.: `2000,00`).
   - **Mês Alvo** (`modal.goal.select.month`, 1 a 12) e **Ano Alvo** (`modal.goal.input.year`, 2000 a 2100).
   - **Observações** (`modal.goal.input.notes`, opcional).
4. Clicar em **Salvar Meta** (`modal.goal.btn.submit`).

## Simular todas as metas juntas
Abra **Simular receitas e gastos** quando houver uma meta ou **Simular todas as metas juntas** quando houver várias. Compare o ritmo necessário com a sobra mensal. Teste mudanças nas receitas e despesas. A simulação não movimenta dinheiro.
- O cálculo de previsão das metas prioriza o ritmo da linha de base estática (`Ganhos Estáticos - Custos Estáticos`); caso não existam regras, utiliza a média do extrato.
- Com itens em **Previsão**, a simulação também considera ganhos e gastos previstos. Para verificar um saldo em um dia específico, use **Previsão → Metas por data**. Para substituições recorrentes, use **Bens**.

## Alterar uma meta pelo Copiloto
- **Metas:** criar, alterar (informando o nome da meta existente; só os campos citados mudam) e excluir. Se a meta citada não for encontrada ou houver mais de uma parecida, o agente pergunta em vez de criar ou excluir por engano.
