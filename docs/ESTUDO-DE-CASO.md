# Estudo de caso do UniVoz

O UniVoz foi desenvolvido e apresentado em equipe na disciplina **Tecnologia, Ciência e Sociedade (TCS)**. Estudantes e docentes precisam acompanhar manifestações registradas em diferentes unidades. A equipe de ouvidoria precisa encaminhar os casos e responder com prazo e histórico. O UniVoz modela esse fluxo com dados sintéticos. [Case study in English](CASE-STUDY.md) · [Capturas da interface](WALKTHROUGH.md)

| Situação | Decisão | Onde verificar |
| --- | --- | --- |
| O cliente reenvia a mesma manifestação após uma falha de conexão. | A chave de idempotência guarda o resultado do envio na mesma transação. | [Atendimento](../server/demands.ts) e [testes de API](../tests/api.test.ts) |
| Um administrador local atua em apenas alguns campi. | As consultas recebem o escopo derivado da sessão. | [Escopo de autorização](../server/scope.ts) |
| Uma demanda pode ser concluída, reaberta e avaliada novamente. | A avaliação pertence ao evento de conclusão de cada ciclo. | [Modelo SQL](../db/001_initial.sql) |
| O painel e o relatório precisam refletir o mesmo recorte. | A exportação reutiliza os filtros e lê os dados em uma transação consistente. | [Indicadores](../server/analytics.ts), [relatórios](../server/report.ts) e [cálculo de referência](../scripts/reference_metrics.py) |
| A consulta por assunto leva tempo quando a pessoa digita. | A busca aguarda uma pausa e oculta resultados da consulta anterior enquanto carrega. | [Interface](../src/overview.tsx) e [jornadas](../tests/browser/journeys.spec.ts) |
| A apresentação precisa funcionar em um servidor Node.js ou na Netlify. | Os adaptadores usam o mesmo núcleo da API. A suíte de publicação exercita o bundle Vite e uma sessão com origem HTTPS. | [Servidor Node.js](../server/production.ts), [função Netlify](../netlify/functions/api.ts) e [teste de publicação](../tests/hosting/production.test.ts) |

Para reproduzir o cenário, use os perfis de estudante, docente e das administrações local e central. O banco de demonstração contém 864 demandas fictícias, mensagens, atribuições, prazos e avaliações ao longo de seis meses. [Roteiro de apresentação](../APRESENTACAO.md)

Para uma implantação institucional, é necessário definir a retenção de dados, homologar e-mail e análise de anexos, validar acessibilidade com usuários e medir o desempenho sob a carga esperada. [Segurança](../SECURITY.md) · [Relatório de auditoria](../AUDIT_REPORT.md)
