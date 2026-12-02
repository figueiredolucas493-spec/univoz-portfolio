# Relatório de auditoria do UniVoz

**Data da verificação** · 2 de dezembro de 2026
**Versão** · 0.1.0, primeira implementação do projeto
**Ambiente** · Node.js 24.22.3, PostgreSQL 17.12 e Chromium 156 em ambiente local isolado

## Escopo e método

O relatório examina a implementação inicial do projeto com revisão de fonte, testes no PostgreSQL, navegação real no Chromium e cálculos de referência separados do código da API.

A revisão considerou as migrações, regras de negócio, rotas REST, dados de demonstração, interação dos perfis, downloads, filtros e testes. A equipe de implantação ainda precisa conduzir homologação independente sob as políticas e serviços da instituição.

## Achados e correções

| Gravidade | Problema e causa | Correção realizada | Arquivos afetados | Evidência |
| --- | --- | --- | --- | --- |
| Alto | O painel retornava 500 no PostgreSQL. A expressão de data da série usava um alias sem `AS`, provocando SQLSTATE 42601. | Definição explícita de aliases nas duas agregações temporais. | `server/analytics.ts` | Duas falhas iniciais reproduzidas no PostgreSQL. A suíte da API passou após a alteração e os gráficos abriram no Chromium. |
| Alto | A chave de reenvio podia ser substituída durante a edição de um rascunho. Uma chamada original atrasada perdia a referência à submissão anterior. | Registro transacional da chave e impressão digital do payload em tabela própria. Repetição idêntica devolve o resultado original. | `db/001_initial.sql`, `server/demands.ts` | Dois envios simultâneos geram um registro e um evento. Teste repete a criação original após o envio do rascunho e verifica que o protocolo permanece o mesmo. |
| Alto | Uma reabertura removia a avaliação anterior, eliminando a evidência daquele ciclo e alterando consultas retrospectivas. | Avaliação vinculada ao evento de conclusão e preservada após reabertura. A satisfação usa o ciclo vigente no corte. | `db/001_initial.sql`, `server/demands.ts`, `server/analytics.ts` | O teste reabre uma demanda avaliada, detecta um ciclo reaberto e confirma que a avaliação anterior permanece no banco. |
| Médio | O volume e os indicadores do PDF eram consultados em transações separadas, o que permitia divergência após uma alteração concorrente. | Uma transação de leitura repetível para a população, indicadores e linhas da exportação. Metadados também incluídos em CSV e XLSX. | `server/analytics.ts`, `server/report.ts` | API e gráficos executados com o mesmo recorte de referência. Exportações CSV, XLSX e PDF foram abertas ou analisadas no teste. |
| Médio | O gráfico omitia dias sem eventos, produzindo espaçamento visual inconsistente. | Série diária com grade de dias e zeros no recorte selecionado. | `server/analytics.ts`, `src/charts.tsx` | A massa de fevereiro retorna os 28 dias e inclui dias sem manifestações, conservando os totais. |
| Médio | As consultas de indicadores repetiam a mesma população em várias rodadas SQL. O p95 inicial chegou a 10,69 s na maior rodada. | Um único agregado PostgreSQL com CTE de população materializada e recorte reaproveitado. | `server/analytics.ts`, `scripts/load.ts` | Rodada posterior de 1.000 chamadas comparáveis retornou p95 de 7,06 s. O ambiente local continua com fila elevada no pico. |
| Médio | A recuperação consultava o provedor de e-mail no fluxo de resposta para contas conhecidas, o que introduzia diferença de tempo observável. | Solicitação genérica e fila local. Uma função programada realiza a entrega e a expiração de tokens. | `db/002_recovery_queue.sql`, `server/auth.ts`, `netlify/functions/auth-maintenance.ts` | Contas existentes e inexistentes devolveram o mesmo corpo. A entrega ocorreu após a resposta no teste. A redefinição aceitou o token uma vez e revogou a sessão antiga. |
| Médio | O pacote inicial do navegador carregava os gráficos no login e ultrapassava 880 kB minificados. | Carregamento sob demanda de páginas e gráficos administrativos. | `src/main.tsx`, `src/overview.tsx`, `src/charts.tsx` | A saída do Vite passou a ter cerca de 379 kB no pacote inicial e 452 kB num pacote separado para gráficos, antes de gzip. |
| Médio | A análise automatizada encontrou contraste insuficiente no rodapé de acesso. | Texto do rodapé escurecido. | `src/styles.css`, `tests/browser/accessibility.spec.ts` | A regra `color-contrast` apontou o rodapé. A nova execução passou na tela de acesso e no formulário em 390 px. |
| Baixo | O seletor Playwright por texto de rótulo incluía as opções de um select. A corrida no teste de sessão também permitia que uma requisição anterior encerrasse a tela antes da ação observada. | Controles verificados pelo papel acessível e sincronização com a conclusão do carregamento inicial. | `tests/browser/journeys.spec.ts` | Falhas de teste reproduzidas com traço e captura. O teste de sessão agora aguarda os dados iniciais e provoca a invalidação antes de navegar. |
| Baixo | Parte do banner de campus exibia uma faixa de fundo à direita. O nome do campus cortava no menu lateral. | Foto alinhada à borda e campus com duas linhas disponíveis. | `src/styles.css` | Capturas do painel comparadas antes e após a alteração. |

Nenhum achado crítico foi reproduzido nos cenários executados. Isso não representa uma certificação de segurança.

## Resultados verificáveis

- `npm run build` e `npm run lint` verificam o aplicativo no TypeScript strict e no ESLint. Os adaptadores da Netlify também foram empacotados localmente com esbuild para Node 22.
- Os 10 testes unitários e de integração passaram. A cobertura medida para `server/*.ts` e `src/domain.ts` foi de 94,40% das linhas, 79,49% das ramificações e 90,27% das funções. A integração em PostgreSQL verificou protocolo único sob concorrência, retenção de históricos, expiração e revogação de sessões, transições inválidas, notas internas, anexos autenticados e exportações. Foram feitas verificações de isolamento entre solicitantes, campi e universidades.
- Os seis testes Playwright passaram. As jornadas cobriram acesso, estudante, docente, administração local, administração central, indisponibilidade de conexão e sessão. A listagem foi verificada em 360, 390, 768, 1024, 1280, 1440 e 1920 px. O axe executou o conjunto selecionado de regras WCAG 2.x em login e formulário. Foram salvas nove capturas em `docs/screenshots/`.
- A consulta independente SQLite, em `scripts/reference_metrics.py`, calculou os valores esperados sem importar código do UniVoz. A massa equivalente no PostgreSQL retornou 8 demandas, 4 abertas, 2 em atendimento, 3 concluídas e 2 atrasadas. Resolução foi 42,86%, SLA 50%, reabertura 25% e satisfação 4,0 de 5 com 3 avaliações. Primeira resposta foi 26 h, e média e mediana de resolução foram 96 h. A suíte confirmou limites de data, prazos ausentes, períodos vazios, mensagens duplicadas e campus selecionado.
- A consulta de referência também separou fechamento por evento e registro por coorte e confirmou média consolidada de 3,8 dias no cenário ponderado de 10 registros em 2 dias e 90 em 4 dias.
- Um backup lógico foi restaurado em outro banco descartável. Origem e destino apresentaram 1.646 demandas, 1.751 eventos de histórico e duas migrações aplicadas. A soma inclui os dois tenants sintéticos.
- O inventário de dependências de produção consultado via `npm audit --omit=dev` retornou zero avisos naquela execução.

| Concorrência local | Registros | p50 | p95 | Requisições/s | Erros HTTP |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 145 | 383 ms | 568 ms | 161,3 | 0 |
| 500 | 645 | 1.501 ms | 2.408 ms | 197,7 | 0 |
| 1.000 | 1.645 | 4.084 ms | 7.062 ms | 134,7 | 0 |

As chamadas foram processadas em um ambiente de 2 CPUs com 90% de listagem e 10% de dashboard, sessões sintéticas e pool de quatro conexões. O ensaio mediu o handler e o banco, excluindo transporte HTTP externo e funções frias. O p95 no pico requer investigação e teste de carga dedicado em homologação. O resultado local não define a capacidade da Netlify nem um SLA institucional.

## Riscos residuais e pendências

- **Implantação** · Configurar domínio, PostgreSQL com TLS, usuário restrito e pool, segredos, scanner, remetente e monitoramento. O adaptador foi testado localmente. O deploy Netlify e a entrega de e-mail real permanecem pendentes.
- **Privacidade** · Homologar retenção, descarte, base legal e tratamento de conteúdo sensível. A versão usa manifestações identificadas. Denúncia, confidencialidade, SSO, MFA e RLS adicional permanecem fora desta versão.
- **Escala** · Reproduzir a carga no ambiente escolhido e medir gargalos de banco e filas. Pesquisa textual, grandes relatórios, exportações assíncronas e armazenamento de arquivos externo merecem validação conforme o crescimento.
- **Indicadores** · Aprovar horas corridas, tratamento de reabertura e ausência de pausas. Variação histórica de dimensões mutáveis, recorrência e comparação avançada de períodos continuam pendentes.
- **Acessibilidade** · Revisão manual com leitores de tela, interoperabilidade móvel e conformidade WCAG 2.2 AA completa ainda precisam de homologação.
- **Identidade visual** · A imagem de campus é ilustrativa. Os anexos da logomarca foram exibidos no chat, mas o arquivo PNG original não ficou acessível ao executor. O componente está preparado para receber o arquivo horizontal.
- **Cobertura** · O objetivo de 90% de ramificações em todos os módulos críticos permaneceu pendente. Casos adicionais de falha de serviços externos, concorrência administrativa e acessibilidade são necessários.

Consulte `IMPLEMENTATION_STATUS.md` para o estado por escopo e `DEPLOYMENT.md` para implantação e recuperação.
