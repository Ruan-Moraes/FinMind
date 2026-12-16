---
docId: monthly-rules
module: fixed
version: 1.1.0
screens: ["fixed", "modal:STATIC_RULE"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_static_rules", "upsert_static_rule", "set_static_rule_month", "delete_static_rule"]
tags: ["fixos", "regra", "recorrência", "dia útil", "salário", "assinatura", "pular mês"]
---

# Receitas e gastos fixos

## Cadastrar uma regra mensal ou usar dia útil
Abra **Metas → Fixos** (`nav.tab.fixed`).
- Em **Fixos**, escolha **Receita fixa** ou **Gasto fixo** para cadastrar uma regra (`modal.staticRule.input.description`, `modal.staticRule.input.amount`).
- **Custo fixo no cartão:** um custo estático pode ser vinculado a um cartão de crédito (ex.: assinaturas cobradas no cartão); enquanto não for lançado no mês, ele é somado ao limite usado daquele cartão.
- No campo de vencimento/recebimento, suporta **Dia Fixo** (1 a 31) ou **Dia Útil** (1 a 23, ex.: 5º dia útil), com opção **Regra CLT (considerar sábado como dia útil)** e prévia em tempo real considerando os feriados configurados em Configurações.

## Ajustar só este mês, pular ou reativar
- **Menu contextual (`⋯`) por regra fixa:** Cada item na tabela **Regras Fixas Mensais** possui um menu `⋯` organizado em *Apenas neste mês* (**Ajustar valor neste mês**, **Pular neste mês / Reativar neste mês**) e *Regra mensal fixa* (**Editar regra fixa**, **Excluir regra**).
- **Ajuste de valor em mês específico (`monthlyOverrides`):** Também pode ser feito clicando diretamente no valor da linha, alterando o valor apenas daquele mês sem afetar os próximos meses (com opção de restaurar ao valor base).
- **Pular mês com Desfazer (`skippedMonths`):** Qualquer regra fixa pode ser pulada em um mês específico, exibindo um banner imediato de confirmação com botão **Desfazer** em 1 clique. A regra deixa de compor os custos/ganhos estáticos, a margem livre e o ritmo das metas apenas naquele mês e volta automaticamente a contar no mês seguinte.

## Alterar uma regra pelo Copiloto
- **Regras fixas:** criar, **editar** (informando a descrição atual em `matchDescription`; dia, tipo de dia, conta, categoria e cartão não citados são mantidos), vincular ao cartão (`cardName`) ou desvincular (`removeCard`), excluir, e ações pontuais por mês: **pular**, **reativar**, **ajustar valor só naquele mês** e **voltar ao valor base** (`set_static_rule_month`). Criar uma regra com a mesma descrição de outra existente é recusado para evitar duplicidade. Dia útil vai de 1º a 23º.

## Escolher a frequência
Para regras semanais, quinzenais ou anuais, informe a data inicial. As duas primeiras se repetem a cada 7 ou 15 dias. O valor é por ocorrência e o total do mês depende de quantas ocorrências caem nele. Use a frequência mensal para vencimento em dia útil.
