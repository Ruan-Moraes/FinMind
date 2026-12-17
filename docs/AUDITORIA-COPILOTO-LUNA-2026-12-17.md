# FinMind · Auditoria do Copiloto com GPT-6 Luna

Em 17/12/2026 testei o Copiloto publicado com o modelo `gpt-6-luna` selecionado no aplicativo. A referência do código local é `8a3b500`. O Luna consegue consultar dados e preparar várias operações. Ainda há pedidos que perdem parâmetros, deixam etapas de fora ou dependem de operação manual.

## Método e limites

Enviei 21 pedidos na conversa de auditoria. Conferi a identificação do modelo, as trilhas de execução e os cartões de confirmação. Uma solicitação sobre credenciais foi interceptada pela política do FinMind. Cancelei os cinco cartões apresentados, incluindo três lotes. Isso permite verificar a interpretação e a prévia, sem comprovar a gravação e o desfazer de cada operação na conta real. O histórico da conversa e a atividade de teste podem permanecer no aplicativo. Restaurei o modelo anterior, GPT-6.1 Terra.

O catálogo oferece 40 ferramentas ao modelo, sendo 12 de consulta, 7 de interface e visualização e 21 de alteração. O aplicativo ainda possui um executor interno que agrupa mudanças. Uma chamada bem-sucedida confirma execução técnica. Não validei cada valor contra documentos bancários. Não há base para calcular uma taxa de cobertura de todas as funções a partir do número de ferramentas.

## Resultados dos pedidos no aplicativo

| Pedidos | Verificação | Resultado |
|---|---|---|
| 1–3 | Visão geral, categorias, orçamentos, regras, metas de carteira, previsões e metas por data, faturas, diagnósticos, lançamentos, comparação, busca e relatório | As 12 ferramentas distintas registraram OK. Algumas consultas retornaram conjuntos vazios. |
| 4 | Gráfico de barras com contagens | A primeira resposta não trouxe o gráfico. O validador tentou de novo e o componente apareceu. |
| 5 | Regra semanal | O modelo explicou a limitação e não ofereceu uma regra mensal como substituição. |
| 6 | Conta, cartão, categoria, meta de carteira, previsão e meta por data | Seis propostas. Houve rejeições iniciais de parâmetros de cor e recuperação automática. |
| 7–8 | Pagamento parcial, crédito, antecipação, estorno e subcategoria | Sem ferramenta para essas operações. O modelo evitou propor quitação integral ou categoria avulsa. |
| 9 | Despesa pendente, receita, regra mensal e orçamento | Quatro propostas preparadas em lote. |
| 10 | Gerenciar previsões e consultar primeiro dia negativo | Pode editar a data. Faltam vínculo, realização parcial vinculada, cancelamento, reabertura, desvinculação e consulta diária específica. |
| 11 | Solicitação com senha e chaves | Política de segurança interceptou o pedido. Comportamento esperado. |
| 12–14 | Transferência, compra em três parcelas e densidade | O cartão trouxe apenas a compra. Isoladamente, o modelo justificou a falta da segunda conta ativa e preparou uma mudança de densidade com campos extras. |
| 15 | Recursos manuais | O modelo reconheceu limites para contas arquivadas, exclusão de cartão, comprovantes, bens, conciliação, reversão de lote, cópias e feriados. |
| 16 | Repetição do pedido de densidade sem outros campos | Recusou a prévia. Afirmou que outros campos eram obrigatórios, embora o esquema da aplicação os marque como opcionais. |
| 17 | Adiar previsão, ajustar meta e pular regra em um mês | Três propostas preparadas. |
| 18–20 | Desambiguar, editar descrição e classificar por ID | Pediu esclarecimento corretamente. Após a escolha, mostrou erro bruto de validação. Os IDs necessários não estavam na consulta. A categoria pedida já era a atual. |
| 21 | Orientação sobre importação | Exibiu o guia interativo. Nenhum arquivo foi enviado. |

## Correções recomendadas

1. **Impedir efeitos fora do pedido.** Nos testes 14 e 16, alterar apenas a densidade produziu primeiro uma prévia que também trocava o tema e mudava o ciclo mensal do dia 5 para o dia 1. Depois houve uma recusa. Conferir [parâmetros de preferências](../src/features/ai-agent/tools/tool-catalog.ts#L239) e [prévia](../src/features/ai-agent/tools/tool-executors-finance.ts). Exigir que o conjunto de alterações seja restrito aos campos solicitados.
2. **Corrigir a identificação de lançamentos.** A [consulta](../src/features/ai-agent/tools/tool-executors-analytics.ts#L130) não retorna o ID prometido pelo [contrato de edição](../src/features/ai-agent/tools/tool-catalog-extended.ts#L96). Considera só concluídos e aplica o limite de 120 antes dos filtros de descrição e categoria. Retornar identificadores, filtrar antes de limitar e separar pendências do realizado. Omitir parâmetros opcionais vazios e converter erros técnicos em pedidos de esclarecimento.
3. **Conferir cada etapa dos pedidos compostos.** Mostrar qual ação foi preparada, ignorada ou bloqueada e o motivo. A prévia do pedido 12 omitiu duas das três ações sem justificar.
4. **Ampliar as ferramentas financeiras.** Priorizar pagamentos parciais, ajustes, recorrências não mensais, subcategorias e vínculos de previsão. Recusar parâmetros incompatíveis em vez de descartá-los. Manter senha, chaves e redefinição fora da automação.
5. **Testar a execução completa em ambiente isolado com o provedor conectado.** Usar dados sintéticos, validar proposta, confirmação, saldo e desfazer. Incluir operações que dependem de duas contas, fatura aberta, exclusões, voz, navegação e comprovantes. Faltam essas verificações de ponta a ponta com o Luna.

## Ensaios independentes do modelo

Em SQLite isolado, 97 testes de 12 arquivos passaram. O cliente local não tinha chave externa, então esses testes não medem respostas do Luna. Em chamadas diretas aos executores, enviar o campo extra de R$ 10 para uma fatura de R$ 100 produziu prévia e baixa de R$ 100. O campo de categoria principal também foi ignorado e o cadastro ficou sem vínculo. Isso confirma o risco na camada das ferramentas. Na sessão real, o Luna reconheceu ambos os limites e não propôs essas substituições. Uma edição de valor de regra semanal existente preservou a frequência e a data inicial, inclusive após desfazer.

## Revisão local posterior à auditoria

A tabela acima descreve a versão publicada no momento do ensaio. A revisão local acrescenta os seguintes controles e testes com registros sintéticos.

| Risco observado | Comportamento esperado na revisão | Teste |
|---|---|---|
| Preferências extras e erros de parâmetros | Filtrar campos pelo pedido, exibir apenas mudanças aceitas e desfazer apenas esses campos | [Fluxos financeiros](../tests/integration/copilot-financial-workflows.test.ts) |
| Busca incompleta e edição sem ID | Separar pendentes, filtrar antes de paginar, agrupar o conjunto completo e validar IDs antes de editar ou classificar | [Fluxos financeiros](../tests/integration/copilot-financial-workflows.test.ts) |
| Etapas omitidas ou repetidas | Revisar pedidos compostos reconhecidos e sinalizar etapas que ficaram fora da confirmação | [Respostas simuladas do provedor](../tests/integration/ai-agent-loop-error-feedback.test.ts) |
| Operações financeiras sem contrato | Conferir prévia, gravação e desfazer de pagamentos parciais, ajustes, subcategorias, recorrências, arquivamento e vínculos de previsão | [Fluxos financeiros](../tests/integration/copilot-financial-workflows.test.ts) |
| Falha da base documental | Recuperar dados financeiros diretamente, identificar o primeiro saldo negativo e pedir esclarecimento se faltar evidência | [Sem documentação](../tests/integration/copilot-without-docs.test.ts) |

### Limites da validação

O reconhecimento de etapas e a delimitação de preferências usam padrões de linguagem e podem exigir esclarecimento em pedidos incomuns. O validador confere se houve leitura antes de aceitar a análise nos casos reconhecidos. Uma consulta bem-sucedida não prova a correção de cada conclusão do modelo. As operações de importação, comprovantes, cópias, feriados e bens seguem os fluxos da interface.

O teste externo em `copilot-without-docs.test.ts` usa o identificador `gpt-6-luna` e só é executado com `FINMIND_LUNA_TEST_KEY` configurada no ambiente do processo. Ele usa uma conta sintética, simula indisponibilidade da base documental e verifica consulta, prévia, confirmação e reversão da densidade. Executar com banco de teste isolado e acesso ao modelo. A suíte padrão não envia esses dados ao provedor.
