# Renovação patrimonial

Na aba **Bens**, selecione **Adicionar bem**. Informe o preço de um equivalente de hoje e o prazo restante. Para um computador modular, agrupe as peças em “Computador” e cadastre apenas custos que não se sobreponham. Use **Aplicar à simulação** para comparar cenários. **Salvar plano** confirma todas as alterações. Ao sair da aba, o rascunho é descartado.

## Cadastro com valores ocultos

O botão **Adicionar bem** continua disponível com o modo de privacidade ativo, inclusive no primeiro acesso. No celular, com bens já cadastrados, procure **Novo**. O formulário mostra os dados digitados e mantém as projeções ocultas. Use **Aplicar à simulação** e **Salvar plano** para concluir. Para revisar valores, alterar a verba, editar bens existentes ou registrar uma troca, selecione **Mostrar valores** no cabeçalho.

## O que entra no cálculo

- A vida útil é uma referência para o ciclo seguinte. O prazo conta desde o início do planejamento daquele ciclo. O mês atual é o de São Paulo, mesmo ao consultar um extrato antigo.
- A cotação cresce à taxa anual efetiva até a troca. Deduzimos a revenda nominal prevista na data da compra. Atualizar o preço reinicia a data da cotação.
- Projetamos o saldo atual e aportes iguais no fim de cada mês à taxa líquida equivalente mensal. Arredondamos o alvo ao centavo e o aporte para cima. Um prazo vencido indica a necessidade imediata.
- A manutenção é uma provisão mensal fixa separada, consumida no mês. Não conte novamente despesas já cobertas por regras fixas. A conta dedicada deve conter somente a reserva de troca de um bem. Se usar uma aplicação fora do FinMind, atualize o saldo manual e informe o rendimento líquido estimado.
- O indicador de atraso compara o saldo atual com o saldo projetado a partir do aporte necessário original. Alterar a cotação, o prazo, as taxas ou a revenda redefine a referência. Atualizar somente o saldo preserva a comparação.
- O teto mensal cobre manutenção e aportes. A distribuição prioriza bens marcados e depois os demais, por data em cada grupo. A falta prevista supõe a mesma distribuição até a troca, sem antecipar sobras de outros ciclos.
- O plano não cria transações ou metas de saldo. Registre transferências, compras e vendas uma vez no extrato. A conta dedicada acompanha os lançamentos efetivados. O planejamento não deduz valores das metas de carteira. A IA recebe projeções na próxima sincronização da base financeira.
- Em **Registrar troca**, confirme o valor pago, atualize o equivalente e revise o saldo remanescente. O ciclo anterior fica no histórico. O próximo começa no mês atual. Remover um bem encerra o planejamento sem registrar uma compra.

## Implantação

Na Vercel, o build de produção cria e verifica a tabela RenewalPlan após compilar o app. Para implantação manual, aplique a tabela antes de publicar. Use `pnpm db:push` em SQLite local ou `pnpm db:push:turso` no ambiente Turso configurado, após conferir as alterações de esquema. Gere o cliente com `pnpm exec prisma generate`. O plano por usuário inclui uma revisão para impedir gravações concorrentes. Backups antigos sem essa seção restauram um plano vazio.
