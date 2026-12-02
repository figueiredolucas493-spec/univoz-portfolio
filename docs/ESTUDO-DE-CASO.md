# Estudo de caso | UniVoz

## Contexto

O projeto parte de uma necessidade plausível em instituições de ensino com vários campi. Estudantes e docentes precisam registrar manifestações e acompanhar respostas. A equipe de atendimento precisa encaminhar casos, manter o histórico e comparar prazos entre unidades. O cenário serviu de base para transformar uma demanda acadêmica em uma aplicação que pode ser executada e avaliada. Os exemplos são fictícios e a solução está apresentada como projeto de portfólio.

## Como a demanda virou software

1. **Mapeei os perfis e o fluxo.** Separei as responsabilidades de quem registra uma manifestação, de quem atende no campus e de quem administra a instituição. Modelei as etapas de registro, triagem, atendimento, conclusão e reabertura.
2. **Modelei os dados e as regras.** Usei chaves compostas no PostgreSQL para preservar vínculos institucionais. Coloquei a autorização na API e tratei a persistência do protocolo e do histórico como uma transação.
3. **Implementei e validei as jornadas.** Usei React e TypeScript na interface, API REST na mesma origem e Playwright para percorrer os fluxos dos perfis. Testes com PostgreSQL exercitam decisões que o navegador sozinho não consegue confirmar.
4. **Preparei a entrega para revisão.** A documentação inclui inicialização local, migrações, exemplos, estratégia de testes e limites para uma implantação institucional.

## Decisões que fazem diferença

| Problema | Decisão | Evidência no código |
| --- | --- | --- |
| Um reenvio pode duplicar a manifestação | Chave de idempotência guardada junto com o resultado do envio | [Atendimento](../server/demands.ts) e [testes de API](../tests/api.test.ts) |
| Pessoas de campi diferentes têm escopos diferentes | Escopo aplicado às consultas com base na sessão | [Escopo de autorização](../server/scope.ts) |
| Uma reabertura pode apagar a avaliação anterior | Vínculo da avaliação com o evento de conclusão de cada ciclo | [Modelo SQL](../db/001_initial.sql) |
| Relatório e painel podem divergir | Recorte compartilhado e leitura consistente na exportação | [Indicadores](../server/analytics.ts) e [relatórios](../server/report.ts) |
| Um filtro digitado pode interromper a abertura de um resultado | A lista aguarda a consulta correspondente ao texto informado | [Interface](../src/overview.tsx) e [jornada de regressão](../tests/browser/journeys.spec.ts) |

## O que a demonstração permite avaliar

É possível registrar uma manifestação, retomar um rascunho, seguir o protocolo até o atendimento e conferir a separação entre os perfis. Os painéis e relatórios permitem examinar volume, prazo, resolução e satisfação com o mesmo conjunto de registros fictícios. A implementação traz evidências de qualidade em testes de integração, regressão, navegação e acessibilidade automatizada.

A transição para uso institucional exigiria acordar regras de acesso e retenção, validar os serviços externos de e-mail e análise de arquivos e medir desempenho com a carga esperada. O projeto já oferece pontos de integração para esses serviços e documentação para a homologação.

## Apresentação para recrutadores

Desenvolvi o UniVoz, uma plataforma de ouvidoria universitária, a partir de um cenário comum na gestão acadêmica: registrar manifestações, distribuir o atendimento e acompanhar prazos em vários campi. Implementei o fluxo full-stack com React, TypeScript e PostgreSQL, incluindo autorização por perfil, protocolos idempotentes, trilha de atendimento e indicadores. O repositório traz uma demonstração local com dados sintéticos e testes automatizados que permitem revisar tanto as decisões de engenharia quanto os fluxos da aplicação.
