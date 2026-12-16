---
docId: agent-activity
module: audit
version: 1.1.0
screens: ["audit"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen"]
tags: ["atividade", "auditoria", "desfazer", "confirmação", "lote", "ação", "cancelar"]
---

# Atividade do Copiloto e histórico de ações

## Conferir o que o Copiloto fez
Abra **Copiloto IA → Atividade** (`nav.tab.audit`) para conferir as últimas 20 ações. Diferencie uma proposta aguardando confirmação de uma execução concluída, cancelada, com falha ou desfeita. O histórico de conversas serve para reabrir mensagens. Excluir uma conversa não desfaz lançamentos.

## Confirmar e executar ou cancelar
Confira o registro, a conta, o período e os valores antes de escolher **Confirmar e Executar**. Cancele se houver divergência. Se a ação falhar ou a conexão cair, confira a atividade e os dados antes de repetir, para evitar duplicidade.

## Desfazer uma alteração ou um lote parcial
Use **Desfazer** no resultado da execução quando disponível. Em um lote parcial, confira o resultado de cada etapa. As concluídas podem continuar gravadas mesmo com falhas nas demais. O desfazer tenta reverter o que foi gravado. Vínculos criados depois podem impedir a reversão. Para extratos importados, use **Reverter** no histórico da tela Importar.

## Retomar um lote
Em **Atividade**, use **Repetir etapas com falha** quando disponível. As etapas já concluídas ficam de fora. Se o resultado de uma etapa for incerto, confira os registros antes de fazer outra operação.
