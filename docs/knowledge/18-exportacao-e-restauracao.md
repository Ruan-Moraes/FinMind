---
docId: backup-export
module: settings
version: 1.0.0
screens: ["modal:SETTINGS", "modal:RESET"]
relatedTools: ["open_settings", "guide_feature_workflow"]
tags: ["backup", "snapshot", "restaurar", "exportar", "csv", "json", "redefinir"]
---

# Exportação, backup e restauração

## Baixar o extrato do mês
Selecione o mês e o ano. Em **Extrato**, use **Exportar CSV do mês** ao lado de Importar. O arquivo considera o período selecionado mesmo com busca ou filtros ativos na tela. Em **Configurações → Backup**, há opções de exportação de lançamentos em CSV e JSON. Para restaurar dados, use um snapshot completo.

## Restaurar um snapshot completo
Em **Configurações → Backup**, escolha **Exportar Snapshot** e guarde a cópia em local privado. Para recuperar uma cópia anterior, escolha **Importar Snapshot**, selecione o arquivo do FinMind e confira a prévia antes de confirmar. A restauração substitui os dados atuais. Um backup antigo sem plano de renovação restaura essa parte vazia. Exporte uma cópia atual antes de prosseguir.

## Quando usar Redefinir
A seção **Redefinir** é destinada à limpeza de dados. Para desfazer um lote importado, procure o histórico em **Importar**. Para sair da conta, use o botão de encerrar sessão. O Copiloto não exporta, restaura ou apaga a base pelo chat.
