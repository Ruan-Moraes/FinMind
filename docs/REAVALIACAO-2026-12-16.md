# FinMind · Segunda avaliação de 16/12/2026

Revisei a árvore de trabalho baseada em `98e8fe3`, incluindo as mudanças posteriores à [primeira avaliação](AVALIACAO-2026-12-16.md). Na segunda avaliação, recomendei bloquear a publicação até resolver os quatro P0. Encontrei falhas quando uma segunda operação alterava registros associados.

## Atualização após a correção

Os casos abaixo registram o comportamento anterior às correções. Os [testes permanentes de integridade](../tests/integration/financial-integrity.test.ts) verificam as nove falhas, incluindo casos de reenvio após restauração, mudança de destino, pagamentos antigos e edição de lançamentos novos e conciliados.

Para atualizar o banco, faça uma cópia antes de iniciar a nova versão. Use `pnpm db:upgrade:sqlite` para o arquivo SQLite existente ou `pnpm db:push:turso` no ambiente do Turso. Em SQLite novo, use `pnpm db:push`. A coluna `Transaction.paymentKey` e o índice único por usuário preservam a identificação de cada novo pagamento.

A atualização não deduz vínculos individuais nem corrige lançamentos anteriores. Pagamentos antigos sem vínculo entram na verificação pelo valor agregado. Lotes com referências de reversão ausentes são arquivados na cópia restaurada para preservar os movimentos disponíveis.

## P0 · Integridade do extrato e recuperação

### 1. O extrato de uma conta pode baixar uma pendência de outra

Criei uma despesa pendente de R$ 100 em A, com saldo inicial de R$ 1.000. Selecionei B, com saldo zero, como destino de um CSV com a mesma data, descrição e valor. Usei a sugestão automática sem alteração.

```csv
Data;Descrição;Valor
05/12/2026;MERCADO PAO DE ACUCAR;-100,00
```

A sugestão veio selecionada com confiança 99/100, sem revisão. A prévia de B ficou em zero antes e depois. A confirmação reduziu A para R$ 900. Ao substituir a pendência por uma compra de cartão já concluída, o motor também sugeriu conciliar com 99/100 e o banco não recebeu o débito.

O [carregamento](../src/features/reconciliation/actions/reconciliation-process.actions.ts#L43) busca lançamentos de todos os instrumentos. A [seleção](../src/features/reconciliation/engine/reconciliation-pipeline.ts#L170) ignora a conta e a [gravação](../src/features/reconciliation/engine/batch-item-reconcilers.ts#L97) prefere a origem anterior.

**Aceite** — Restringir candidatos por conta, cartão, direção e tipo de operação. Revalidar ao confirmar. Ao trocar o destino, invalidar a prévia. No exemplo, A deve continuar com R$ 1.000 e B deve receber a saída se o usuário confirmar o lançamento novo.

### 2. Excluir um conciliado pode inutilizar um backup novo

Conciliei o CSV com a pendência da própria conta. Excluí a transação pelo serviço normal, exportei e tentei restaurar a cópia sem modificá-la. A exclusão e a exportação tiveram sucesso, mas a importação recusou o arquivo. A [exclusão](../src/features/transactions/services/transaction-manage-mutations.ts#L142) deixa o ID antigo no histórico do lote. A [validação](../src/features/dashboard/domain/snapshot-links.ts#L23) exige esse registro para remontar a reversão.

**Aceite** — Bloquear a exclusão enquanto o lote estiver ativo ou encerrar explicitamente a possibilidade de reversão. Conferir o arquivo antes de oferecê-lo para download. Prever recuperação dos históricos já inconsistentes sem eliminar movimentos válidos.

### 3. Reverter um lote sobrescreve edições posteriores

Após a mesma conciliação, alterei a descrição para “Corrigido” e o valor para R$ 200. A [reversão](../src/features/reconciliation/actions/reconciliation-confirm.actions.ts#L253) retornou sucesso e restaurou a pendência de R$ 100, perdendo a edição. O ID e o lote ainda coincidiam.

**Aceite** — Guardar a versão dos registros após confirmar. Antes de restaurar ou excluir, conferir se foram alterados, inclusive os novos. Em caso de conflito, preservar os dados e indicar a divergência antes de desfazer o lote.

### 4. Um backup incoerente pode ocultar uma dívida

Em um arquivo de teste com compra de R$ 100 sem pagamento, alterei apenas o estado da fatura para `PAID`. A [restauração](../src/features/dashboard/services/snapshot-import.ts#L38) aceitou a cópia. O painel passou a indicar fatura paga, pagamento de R$ 0 e limite usado de R$ 0. Este caso exige um arquivo inconsistente.

**Aceite** — Conferir a soma líquida de compras e créditos, valor pago e estado antes da substituição. Preservar a quitação integral por crédito. Distinguir registros antigos sem vínculo individual de valores efetivamente incompatíveis.

## P1 · Valores incorretos e operações repetidas

| Fluxo | Reprodução e resultado | Critério de correção |
|---|---|---|
| [Créditos e antecipação](../src/features/credit-cards/actions/credit-cards.actions.ts#L122) | Apliquei R$ 40 de crédito e excluí a única compra de R$ 100. O [calendário](../src/features/planning/domain/cash-calendar.ts#L22) somou R$ 40 à conta no vencimento. Antecipar uma parcela de R$ 50 com crédito de R$ 20 também deixou a origem negativa. | Manter crédito excedente no cartão ou impedir a operação. Só aumentar o caixa com uma entrada bancária real. |
| [Recorrências no limite](../src/features/accounts/services/accounts-cards-repo.ts#L163) | Regra semanal de R$ 10 iniciada em 01/12/2026. Ao vincular uma ocorrência à fatura, o limite comprometido caiu de R$ 50 para R$ 10. O teste associou a ocorrência pelo banco. | Abater somente a ocorrência correspondente. Distribuir as demais pelo fechamento de cada fatura. |
| [Reenvio de pagamento parcial](../src/features/accounts/services/account-card-mutations.ts#L195) | Paguei R$ 10 sobre saldo de R$ 100, lancei um ajuste de débito de R$ 10 e reenviei o pedido original com saldo esperado de R$ 100. O total pago chegou a R$ 20. Sem saldo esperado, o serviço também aceita duas chamadas seguidas. | Identificar cada intenção de pagamento com uma chave única persistida. Reenviar a mesma chave deve devolver a baixa original. Permitir dois pagamentos intencionais iguais com chaves distintas. |
| [Meta histórica](../src/features/ai-agent/tools/tool-executors-planning.ts#L528) | Uma meta vencida tinha saldo registrado de R$ 900. Renomeá-la pelo executor do Copiloto apagou esse saldo. A consolidação seguinte gravou R$ 1.000. | Manter o valor consolidado ao editar nome, notas ou alvo. Recalcular ao mudar a data e preservar o saldo anterior para desfazer. |
| [Previsão parcialmente realizada](../src/features/ai-agent/tools/tool-executors-rules-forecast.ts#L107) | Vinculei uma despesa de R$ 100 a uma previsão de gasto de R$ 200. O Copiloto aceitou mudar o tipo para receita e contou a despesa como R$ 100 já recebidos. | Bloquear troca de tipo incompatível e redução abaixo do valor realizado até revisar os vínculos. Validar novamente na confirmação. |

## Cobertura e limites

Executei 15 cenários exploratórios temporários em SQLite isolado, com dados fictícios, autenticação simulada e sem provedores externos. Os testes de CSV usaram o motor local, a prévia e a confirmação dos serviços. Os casos do Copiloto usaram os executores de prévia e gravação. Os cenários registraram o comportamento observado, inclusive os resultados incorretos. Não integram a suíte permanente. Não refiz o percurso no navegador, nem testei Turso remoto ou dados reais nesta rodada.

Na etapa de correção, 14 casos permanentes complementaram os 10 testes de integridade anteriores. Para executar o conjunto isolado, use `pnpm exec vitest run tests/integration/financial-integrity.test.ts` em um banco de testes com o esquema atualizado.
