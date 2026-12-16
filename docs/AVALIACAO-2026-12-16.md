# Avaliação do FinMind · 16/12/2026

Revisão do commit `98e8fe3` com base em [requisitos](../REQUIREMENTS.md), [roadmap](../ROADMAP.md), código e execuções locais. Priorizei perda de dados e divergências que podem passar despercebidas. Não usei dados reais, Turso nem credenciais de IA.

## Atualização após as correções locais

O parecer e os resultados abaixo documentam o estado anterior das funcionalidades. A implementação posterior seguiu a ordem no fim deste relatório. Os [testes de integridade financeira](../tests/integration/financial-integrity.test.ts) cobrem os principais casos de regressão. O [teste de cartão](../tests/e2e/credit-card-installments-and-invoice-pay.spec.ts) verifica o pagamento parcial e a quitação do restante no navegador.

Antes de atualizar uma instalação existente, faça uma cópia do banco. Aplique o esquema com `pnpm db:upgrade:sqlite` no SQLite existente ou `pnpm db:push:turso` no Turso, conforme o ambiente. A atualização inclui as seis colunas iniciais e a chave de pagamento da [segunda avaliação](REAVALIACAO-2026-12-16.md) e não tenta deduplicar débitos antigos nem inferir vínculos de pagamento por valor. A conferência de metas vencidas usa os dados disponíveis na primeira consolidação. Recalibrações e arquivamentos anteriores sem histórico podem limitar a precisão.

## Parecer original

Antes de usar o FinMind como registro financeiro principal, corrigiria a quitação de faturas e a recuperação de dados. A interface pode indicar sucesso mesmo quando houve débito duplicado, dívida ocultada ou exclusão indevida. O principal ganho de produto agora seria permitir conferir como cada valor foi calculado e desfazer operações com segurança.

## P0 · Bloqueios reproduzidos

Os cenários abaixo usaram os serviços do projeto com Prisma e SQLite temporário. Simulei sessão, revalidação da página e sincronização da IA. Os valores são fictícios.

| Cenário | Resultado observado | Critério de correção |
|---|---|---|
| Enviar duas solicitações simultâneas para pagar a mesma fatura de R$ 100 | As duas retornaram sucesso. O banco registrou dois débitos de R$ 100. | Uma única baixa e um único débito, inclusive em tentativas simultâneas e reenvios. |
| Conciliar uma saída de R$ 10 classificada como pagamento com uma única fatura aberta de R$ 100 | A sugestão veio selecionada com confiança 92/100 e sem exigir atenção. Confirmar o lote marcou a fatura como paga por R$ 10. | Exigir revisão quando valor, cartão ou período divergirem. Manter R$ 90 a pagar se houver suporte a pagamento parcial. |
| Adicionar outra compra de R$ 100 ao período de uma fatura de R$ 100 já paga | O total exibido passou a R$ 200, o estado permaneceu pago e o limite usado ficou em zero. | Bloquear a alteração silenciosa. Oferecer ajuste explícito com saldo devedor e trilha de alterações. |
| Restaurar um backup com um lançamento preexistente conciliado e desfazer o lote | A reversão informou um lançamento restaurado. A consulta ao banco encontrou zero. | Restaurar o lançamento pendente com seus vínculos originais, remover apenas registros criados pelo lote e conferir as contagens reais. |
| Confirmar a restauração com cabeçalho válido, versão 1, data válida e objeto de dados vazio | O serviço aceitou o arquivo e removeu a conta e os lançamentos existentes. A interface exige confirmação, mas a validação permite que o conteúdo esteja incompleto. | Rejeitar coleções essenciais ausentes antes de apagar dados. Distinguir uma coleção vazia de uma ausente e oferecer cópia de segurança antes da substituição. |

### Onde corrigir

- **Pagamento manual.** A [validação de pagamento](../src/features/accounts/services/account-card-mutations.ts#L168) ocorre antes da transação de banco. A atualização usa apenas o ID. Garantir que só uma operação consiga mudar o estado, vincular o débito à fatura e conferir o total dentro da mesma operação.
- **Conciliação.** O [seletor de fatura](../src/features/reconciliation/engine/item-decision-builder.ts#L119) escolhe a primeira candidata por pontuação, sem corte mínimo ou critério de competência. A [gravação](../src/features/reconciliation/engine/batch-item-persister.ts#L47) não confere o valor devido e cria o débito mesmo se a fatura já estiver paga. Compartilhar as regras de baixa com o pagamento manual e validar a titularidade da fatura.
- **Compras posteriores.** A [criação](../src/features/transactions/services/transaction-mutations.ts#L79) e a [edição](../src/features/transactions/services/transaction-manage-mutations.ts#L38) reutilizam faturas pagas. O [resumo](../src/features/accounts/services/accounts-cards-repo.ts#L94) exclui integralmente essas faturas do limite utilizado.
- **Reversão.** A [restauração](../src/features/dashboard/services/snapshot-import.ts#L45) gera novos IDs, mas copia o histórico interno do lote em `summaryJson` sem remapeá-lo. A [reversão](../src/features/reconciliation/actions/reconciliation-confirm.actions.ts#L160) procura os IDs antigos e exclui os demais lançamentos do lote. Remapear também contas, categorias, faturas, arquivos e lotes anteriores. Abortar se alguma referência necessária não puder ser resolvida.
- **Backup.** O [esquema](../src/features/dashboard/domain/snapshot-schema.ts#L36) converte listas ausentes em listas vazias. A [prévia](../src/features/dashboard/components/snapshot-backup-card.tsx#L49) trata listas ausentes como zero. Validar estrutura e referências na prévia e no servidor. O exportador também omite conversas e auditoria do Copiloto que a restauração apaga. Explicitar o escopo do backup e oferecer preservação ou exportação separada.

## P1 · Coerência dos números

| Achado | Evidência e impacto | Mudança recomendada |
|---|---|---|
| Previsto e realizado misturados | **Reproduzido.** Uma despesa pendente de R$ 100 aparece no [resumo mensal](../src/features/analytics/services/monthly-analytics-repo.ts#L32), enquanto a conta permanece com R$ 1.000. O histórico também soma pendências e o orçamento usa o resumo. | Exibir realizado, comprometido e projetado separadamente. Efetivar uma pendência deve mudar a coluna sem duplicar o valor. |
| Resultado histórico variável | **Reproduzido.** Uma meta vencida de R$ 1.000 passou de exata para abaixo ao mudar o saldo atual para R$ 800. O [cálculo](../src/features/planning/domain/value-forecast-calculator.ts#L85) usa o saldo de hoje para todas as datas. | Guardar o saldo na data da meta ou reconstruí-lo pelo histórico, incluindo ajustes de saldo. Uma compra posterior não deve mudar o resultado anterior. |
| Previsões já realizadas | O [projetor](../src/features/planning/domain/value-forecast-calculator.ts#L115) soma todas as previsões, inclusive antigas. Uma receita já recebida pode permanecer projetada. | Vincular previsão a lançamento, permitir realização parcial, adiamento e cancelamento. Somar só o que falta. |
| Transferência inconsistente | O [formulário](../src/features/transactions/hooks/use-transaction-form.ts#L46) pode escolher a mesma conta nas duas pontas. O [esquema](../src/features/planning/schemas/finance-schemas.ts#L14) torna ambas opcionais. | Exigir duas contas ativas, distintas e do usuário. Exigir conta para receita ou despesa bancária e cartão para compra a crédito. |
| Parcelamento incompleto em caso de falha | O [serviço](../src/features/transactions/services/transaction-mutations.ts#L63) grava grupo, faturas, parcelas e anexo em operações separadas. | Usar uma transação única. Simular falha na segunda parcela e verificar que nenhum registro parcial ficou salvo. |
| Edição desloca parcela | Pela [geração de datas](../src/features/credit-cards/domain/installment-builder.ts#L66), uma compra em 26/01 com fechamento dia 25 gera a segunda parcela em 26/03 na fatura de março. A edição recalcula essa data para abril mesmo ao alterar só a descrição. | Conservar a fatura quando data e cartão não mudarem. Testar o exemplo e a virada de ano. |
| Período fiscal incorreto ao abrir | O [painel](../src/features/analytics/services/dashboard-data-loader.ts#L23) usa o mês civil como padrão. Se o ciclo começa dia 20, em 05/12 abre 20/12 a 19/01, excluindo o dia atual. | Abrir o ciclo que contém hoje, mantendo a seleção manual. Aplicar o mesmo calendário às conciliações de recorrências. |
| Privacidade incompleta | A [confirmação de exclusão de meta](../src/features/planning/components/value-forecast-targets-section.tsx#L73) força a exibição do valor mesmo no modo oculto. | Respeitar a preferência também em confirmações, prévias e mensagens. |

Também reproduzi a transferência para a própria conta, a mudança da segunda parcela de março para abril após editar a descrição e a abertura do ciclo de dezembro em 05/12 com início configurado para o dia 20. Os demais riscos desta seção vêm da leitura do código.

## P2 · Funcionalidades incompletas e oportunidades

| Prioridade dentro do produto | Entrega sugerida | Benefício |
|---|---|---|
| 1 | **Extrato de fatura** com compras, créditos, pagamentos, saldo residual, estorno e estados aberta, fechada, vencida e paga. A [tela](../src/features/credit-cards/components/credit-cards-section.tsx#L57) hoje reduz a situação a aberta ou paga. | Conferir o valor com o banco e entender quanto ainda compromete o limite. |
| 2 | **Calendário de caixa** com saldo projetado por dia, primeiro dia negativo e origem de cada compromisso. Incluir frequências semanal, quinzenal e anual. O [cadastro](../src/features/planning/schemas/finance-schemas.ts#L65) não oferece essas opções previstas em RF-11 e RF-12. | Descobrir se haverá dinheiro no vencimento, mesmo quando o mês termina positivo. |
| 3 | **Conferência de importação** com saldo anterior, efeito do lote, saldo bancário e diferença antes da calibração. Mostrar o que será criado, alterado e desfeito. | Identificar um lançamento faltante antes que um ajuste no saldo inicial esconda a diferença. |
| 4 | **Contas arquivadas** com reativação e revisão de vínculos com conta padrão, regras e reservas de Bens. A [listagem](../src/features/accounts/components/accounts-cards-tab.tsx#L19) usa apenas contas ativas. | Recuperar uma conta arquivada por engano sem recriar o histórico. |
| 5 | **Antecipação de parcelas e subcategorias**. Não encontrei fluxo para antecipar parcelas (RF-10) nem hierarquia de categorias (RF-06). | Simular a antecipação e detalhar gastos sem perder o total da categoria principal. |

## Desempenho e Copiloto

- O [carregamento inicial](../src/features/analytics/services/dashboard-data-loader.ts#L68) envia o conteúdo integral dos comprovantes do período. Carregar apenas os metadados e buscar o arquivo ao abrir. Medir o tamanho da resposta com 30 comprovantes.
- A [consulta de saldos](../src/features/accounts/services/accounts-cards-repo.ts#L16) percorre todo o histórico efetivado para cada conta. O painel ainda solicita o mês selecionado novamente no comparativo padrão. Agregar movimentos por conta e reaproveitar resumos do mesmo período.
- O [executor de lotes do Copiloto](../src/features/ai-agent/tools/tool-executors-batch.ts#L80) admite sucesso parcial e reversão parcial. Oferecer nova tentativa só das etapas que falharam, com indicação persistente das que ficaram gravadas. Evitar repetir uma operação financeira já concluída.
- O [pagamento pelo Copiloto](../src/features/ai-agent/tools/tool-executors-accounts.ts#L221) identifica o débito mais recente pelo valor e pela conta. Dois pagamentos de mesmo valor na mesma conta podem tornar a reversão ambígua. Devolver o ID do débito gerado pelo próprio serviço de pagamento.

## Validação local

- TypeScript, ESLint e build de produção passaram.
- Vitest passou nos 185 testes distribuídos por 49 arquivos.
- Playwright passou nos 43 cenários no Chrome. Foram 42 na execução padrão e um de cadastro em execução separada com autenticação habilitada, convite temporário e banco vazio.
- As reproduções adicionais foram executadas com scripts temporários, fora da suíte permanente. A suíte existente passou sem detectar esses casos. Não foi feita medição de desempenho em produção.

## Ordem de entrega

1. Unificar pagamento manual e importado, impedir débitos repetidos e tratar lançamentos em faturas pagas.
2. Garantir que exportar, restaurar e reverter preserve lançamentos, vínculos e saldos. Incluir um lote com registros novos e conciliados no mesmo teste.
3. Alinhar saldo, orçamento, comparativo, metas e Copiloto com a mesma definição de realizado e previsto.
4. Completar os fluxos de cartão, recorrência e recuperação de contas antes de ampliar automações.
