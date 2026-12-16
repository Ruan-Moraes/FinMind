---
docId: statement-import
module: import
version: 1.2.0
screens: ["import"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen"]
tags: ["importar", "extrato", "conciliação", "arquivo", "fatura", "duplicados", "lote"]
---

# Importação e conciliação de extratos e faturas

## Importar extrato bancário ou fatura
Abra **Importar** (`nav.tab.import`), **Extrato → Importar** ou **Mais → Importar extratos** no celular. Em **Selecionar arquivos**, escolha PDF, OFX, QFX, CSV, XLS, XLSX ou TXT, até 10 MB por arquivo. Para texto copiado do banco, use **Colar extrato**. Em **Onde registrar?**, escolha Conta ou Cartão e o destino correto. Separe arquivos de destinos diferentes.

## Analisar antes de gravar
Confira a fila e inicie a análise. Se um documento falhar, confira formato e tamanho. Se o PDF não render movimentações legíveis, tente OFX, CSV ou cole o texto. Confira as datas, descrições, sinais e valores reconhecidos antes de aceitar. A análise prepara uma revisão. O chat não importa arquivos nem confirma lotes.

## Revisar duplicados e conciliar pagamentos
Na revisão, confira cada sugestão de categoria e natureza. Vincule uma movimentação a um lançamento existente ou fixo quando corresponder ao mesmo pagamento. Confira divergências de valor e pagamentos parciais. Use **Criar como Novo Lançamento** apenas para uma operação ausente. Para movimentação entre suas contas, confira **Transferência entre Contas Próprias**. Desmarque ou descarte itens repetidos. Confira o resumo e escolha **Confirmar e Atualizar Dados Financeiros**.

## Reverter lote de importação
No histórico de importações, identifique o lote pelo arquivo e pela data. O aviso de duplicidade merece conferência antes de reverter. **Reverter** abre a revisão do impacto. **Confirmar Reversão** remove os lançamentos criados pelo lote e restaura os que foram conciliados. Confira os saldos em seguida.

## Conferir o impacto antes de confirmar
Compare os saldos na prévia e confira a conta de destino das transferências próprias. Em pagamentos de fatura, confira o cartão, a competência e o valor em aberto. Um pagamento parcial mantém o restante devido. Para desfazer um pagamento importado, revise a reversão do lote de origem.

Ao trocar a conta ou o cartão, refaça a análise. Para excluir um lançamento de um lote ativo, reverta o lote primeiro. Uma edição posterior à importação pode impedir a reversão para preservar a correção. Em lotes antigos sem registro do resultado, reverta antes de editar.
