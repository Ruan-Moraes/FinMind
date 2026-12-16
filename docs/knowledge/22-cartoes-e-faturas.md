---
docId: credit-cards
module: cards
version: 1.2.0
screens: ["cards", "modal:CARD", "modal:PAY_INVOICE"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_credit_card_invoices", "pay_credit_card_invoice", "upsert_credit_card"]
tags: ["cartão", "fatura", "limite disponível", "parcelas", "fechamento", "vencimento", "pagamento"]
---

# Cartões de crédito e faturas

## Cadastrar um cartão e lançar compras
Abra **Contas → Cartões e faturas** (`nav.tab.cards`). No celular, comece em **Mais → Contas**.
- Botão **Novo Cartão** (`accounts.btn.createCard`) abre o modal `openModalType: "CARD"`.
- Campos: **Nome do Cartão** (`modal.card.input.name`), **Bandeira** (`modal.card.section.brand`), **Limite Total** (`modal.card.input.limit`), **Dia Fechamento** (`modal.card.input.closingDay`) e **Dia Vencimento** (`modal.card.input.dueDay`), confirmando em `modal.card.btn.submit`.
- **Lançar Compra:** cada card de cartão tem o botão **Lançar Compra**, que abre o formulário de lançamento já como despesa no cartão selecionado.
- **Custos fixos no cartão:** regras fixas de despesa vinculadas a um cartão (ex.: assinaturas) entram no **limite usado** do cartão enquanto a fatura do mês não está paga e ainda não foram lançadas; o card mostra "Inclui R$ X em custos fixos vinculados a este cartão".

## Pagar fatura com a conta correta
Confira a fatura do período selecionado e escolha **Pagar Fatura**. Verifique a conta de débito e o valor antes de confirmar. Confira o Extrato para evitar registrar a mesma saída novamente.
- **Faturas:** consultar (`query_credit_card_invoices`: mês, status, total, vencimento) e **pagar** (`pay_credit_card_invoice`) escolhendo a conta pagadora. O pagamento gera um lançamento de despesa na conta e marca a fatura como paga; ao desfazer, a fatura reabre e o lançamento é removido.
O Copiloto pode preparar criação ou edição de cartão. A exclusão depende do usuário na tela.

## Pagamentos parciais e ajustes
Na tela de pagamento, informe o valor parcial ou deixe o campo vazio para quitar o saldo. Por exemplo, ao pagar R$ 10 de uma fatura de R$ 100, ficam R$ 90 em aberto. Em **Extrato e ajustes**, confira compras e pagamentos, aplique créditos ou simule a antecipação de uma parcela. Um ajuste de débito pode reabrir a fatura paga. Use **Estornar pagamento** para pagamentos manuais vinculados e a reversão do lote para pagamentos importados.

O crédito na fatura reduz o valor devido no cartão. O calendário só registra uma entrada bancária quando o dinheiro chega à conta. Uma antecipação, edição ou exclusão que deixaria a fatura negativa será bloqueada.
