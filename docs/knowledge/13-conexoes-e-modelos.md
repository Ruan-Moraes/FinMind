---
docId: provider-connections
module: providers
version: 1.0.0
screens: ["providers", "modal:SANITY_CHECK"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen"]
tags: ["conexões", "provedor", "chave", "api", "openai", "gemini", "claude", "anthropic", "modelo"]
---

# Conexões e modelos de IA

## Conectar um provedor
Abra **Copiloto IA → Conexões** (`nav.tab.providers`). Selecione OpenAI, Google Gemini ou Anthropic Claude. Insira a chave apenas no campo do provedor e clique em **Validar**. Nunca cole credenciais na conversa. O Copiloto pode orientar a configuração, mas não recebe, altera ou remove chaves pelo chat.

## Atualizar a lista e trocar o modelo
Use **Atualizar** na lista do provedor para consultar os modelos disponíveis. Escolha um modelo compatível e confira a seleção no cabeçalho (`header.model.selector`). Se o modelo salvo sumiu da lista, escolha outro disponível. Um modelo listado pode ter restrições de acesso para aquela chave.

## Resolver falha de conexão
Se a validação falhar, confira o provedor e as permissões da chave. Em caso de limite de uso, confira a cota antes de repetir. Uma demora na resposta pode exigir nova tentativa. O teste de conexão faz uma chamada real. Sem provedor, o modo local cobre apenas parte das solicitações.
