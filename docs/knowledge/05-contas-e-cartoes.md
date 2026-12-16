---
docId: accounts-and-cards
module: accounts
version: 2.1.0
screens: ["accounts", "modal:ACCOUNT"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_financial_overview", "upsert_account"]
tags: ["conta", "carteira", "banco", "saldo inicial", "ajustar saldo", "arquivar"]
---

# Contas bancárias e dinheiro em mãos

## Onde encontrar
- Abra Contas (`nav.tab.accounts`). Para gerenciar cartões, toque em Cartões e faturas (`nav.tab.cards`).

## Contas Bancárias (`modal:ACCOUNT`)
- Botão **Nova Conta** (`accounts.btn.createAccount`) abre o modal `openModalType: "ACCOUNT"`.
- Campos: **Nome da Conta** (`modal.account.input.name`), **Tipo de Conta** (`modal.account.section.type`: `CHECKING`, `SAVINGS`, `CASH`), cor e **Saldo Inicial** (`modal.account.input.initialBalance`), confirmando em `modal.account.btn.submit`.
- Use **Editar Saldo** no rodapé da conta para ajustar o saldo ou editar os dados da conta.
- O saldo atual é calculado dinamicamente: `saldo inicial + receitas concluídas + transferências recebidas - despesas concluídas - transferências enviadas`.
- Contas podem ser **arquivadas** (preservando histórico sem compor o saldo consolidado ativo) ou excluídas.

## Alterar dados pelo Copiloto
- **Contas e cartões:** criar ou editar (informando o nome atual em `matchName`). Na edição, só os campos citados mudam (tipo da conta, bandeira, limite, dias e cor são mantidos). Nomes duplicados são recusados. Arquivar/excluir contas e cartões **não** é feito pelo agente — use a tela.

## Recuperar uma conta
Abra as contas arquivadas, confira os vínculos e escolha **Reativar**. O saldo volta a compor o total das contas ativas.
