---
docId: monthly-budgets
module: budgets
version: 1.0.0
screens: ["budgets", "modal:BUDGET"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_budgets", "upsert_budget", "delete_budget"]
tags: ["orçamento", "teto", "limite mensal", "alerta", "consumo"]
---

# Orçamento e limites de gastos por categoria

## Definir um limite mensal
Confira mês e ano no cabeçalho. Se a categoria de despesa ainda não existir, use **Nova categoria** em Limites.
1. Abra Metas → Limites (`nav.tab.budgets`).
2. Clicar em **Definir limite** (`goals.btn.createBudget`) para abrir o modal (`openModalType: "BUDGET"`).
3. Selecionar a categoria de despesa (`modal.budget.section.category`), informar o **Teto Máximo no Mês (R$)** (`modal.budget.input.limit`) e clicar em **Salvar Limite** (`modal.budget.btn.submit`).

## Conferir consumo e ajustar o teto
O limite acompanha os gastos da categoria no mês, com faixas de alerta em torno de 70% e 90%. O teto serve para acompanhar o consumo. Atingi-lo não bloqueia compras. Salvar novamente para a mesma categoria e período atualiza o limite existente. Para consultar pelo chat, informe a categoria e o mês. O Copiloto pode propor alteração ou remoção para confirmação.
