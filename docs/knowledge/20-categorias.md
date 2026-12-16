---
docId: transaction-categories
module: categories
version: 1.1.0
screens: ["categories", "modal:CATEGORY"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_categories", "upsert_category", "delete_category", "categorize_transactions"]
tags: ["categorias", "ícone", "cor", "natureza", "classificação"]
---

# Categorias de receitas e despesas

## Criar ou editar categoria
1. Abra Extrato → Categorias (`nav.tab.categories`).
2. Clicar em **Despesa** (`goals.btn.createExpenseCategory`) ou **Receita** (`goals.btn.createIncomeCategory`) — ou clicar no ícone de lápis em um card de categoria existente para editar.
3. No modal **Nova Categoria** (`openModalType: "CATEGORY"`), preencher:
   - **Nome da Categoria** (`modal.category.input.name`): ex. Alimentação, Transporte, Assinaturas.
   - **Tipo da Categoria** (`modal.category.section.type`): **Despesa** ou **Receita**.
   - **Natureza Padrão** (`modal.category.section.nature`): **Variável** ou **Fixo / Estático**.
   - **Ícone da Categoria** (`modal.category.section.icon`) e **Cor da Categoria** (`modal.category.section.color`).
4. Clicar em **Criar Categoria** (`modal.category.btn.submit`).

## Classificar lançamentos ou excluir uma categoria
Para corrigir uma movimentação, altere sua classificação no Extrato. Para alterar o nome e o ícone em toda a aplicação, edite a categoria. Confira o impacto antes de excluir.
- **Categorias:** criar/editar, **excluir** (`delete_category`: os lançamentos e regras ficam sem categoria e os limites dela são removidos; o cartão mostra o impacto e o Desfazer religa tudo) e classificar lançamentos em lote (com aprendizado para próximas importações).

## Organizar subcategorias
Selecione uma categoria principal do mesmo tipo. Há um nível de subcategorias. O filtro e o limite da categoria principal incluem os lançamentos das subcategorias.
