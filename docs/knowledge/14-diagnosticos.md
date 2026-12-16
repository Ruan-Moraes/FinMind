---
docId: health-reports
module: reports
version: 1.0.0
screens: ["reports"]
relatedTools: ["navigate_to_section", "guide_feature_workflow", "capture_annotated_screen", "query_health_reports", "generate_financial_report"]
tags: ["diagnóstico", "saúde", "nota", "relatório", "riscos", "plano de ação"]
---

# Diagnóstico de saúde financeira

## Gerar e salvar diagnóstico financeiro
Em **Copiloto IA → Diagnóstico** (`nav.tab.reports`), confira o período e toque em **Gerar diagnóstico** (`ai.btn.generateHealth`). Leia a nota de 0 a 100, pontos fortes, riscos e plano de ação. Use os dados do período para interpretar a avaliação. A nota é uma síntese do relatório.

## Encontrar um relatório salvo
Use busca, datas, faixa de nota e provedor. Confira a ordenação e as páginas de quatro resultados. Se nada aparecer, remova filtros e confira se o diagnóstico foi gerado no painel. O chat consulta relatórios salvos com `query_health_reports`. Uma análise criada na conversa por `generate_financial_report` fica fora da lista de diagnósticos. A criação e a exclusão no painel dependem do usuário.
