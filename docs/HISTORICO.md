# Histórico de desenvolvimento

O UniVoz é um projeto de ouvidoria universitária desenvolvido e apresentado em equipe na disciplina **Tecnologia, Ciência e Sociedade (TCS)**. A estrutura de campi usa a UEPB como referência, e as demandas, contas e avaliações da apresentação são sintéticas. [Escopo implementado](../IMPLEMENTATION_STATUS.md)

## Da primeira versão à demonstração

A primeira versão reuniu autenticação, registro, triagem e indicadores em React, TypeScript e PostgreSQL. As consultas usam o escopo da sessão para limitar o acesso por instituição, campus ou solicitante. [Commit inicial](https://github.com/figueiredolucas493-spec/univoz-portfolio/commit/013d6de) · [Modelo SQL](../db/001_initial.sql) · [Escopo de acesso](../server/scope.ts)

A [branch principal](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/main) reúne as entregas integradas. Na primeira rodada, as branches de cenário e hospedagem foram etapas intermediárias do mesmo PR. O histórico da `main` mostra quando cada conjunto de mudanças foi integrado. [Histórico da main](https://github.com/figueiredolucas493-spec/univoz-portfolio/commits/main/) · [Branches](https://github.com/figueiredolucas493-spec/univoz-portfolio/branches)

| Branch | O que mudou | Entrega e evidência |
| --- | --- | --- |
| [`feat/apresentacao-uepb`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/apresentacao-uepb) | Introduziu os temas e o cenário sintético de seis meses, com oito campi e a Unidade Acadêmica de Sousa. | [Commit do cenário](https://github.com/figueiredolucas493-spec/univoz-portfolio/commit/7008d9f) · [Carga sintética](../scripts/seed-presentation.ts) |
| [`feat/hospedagem-demonstracao`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/hospedagem-demonstracao) | Adicionou o servidor Node.js de publicação, a configuração do Render e a opção de usar Codespaces com PostgreSQL. | [Commit do servidor](https://github.com/figueiredolucas493-spec/univoz-portfolio/commit/6d88e0f) · [Teste de sessão HTTPS](../tests/hosting/production.test.ts) |
| [`docs/portfolio`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/docs/portfolio) | Reuniu cenário e hospedagem, criou o estudo de caso e incluiu o cenário de apresentação na CI. | [PR #1](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/1) · [Estudo de caso](ESTUDO-DE-CASO.md) |
| [`fix/contraste-transicao-tema`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/fix/contraste-transicao-tema) | Sincronizou a troca de cor do texto e do fundo após um teste identificar baixo contraste durante a transição. | [PR #2](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/2) · [Teste de contraste](../tests/browser/appearance.spec.ts) |
| [`feat/publicacao-vercel`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/publicacao-vercel) | Adaptou a API a uma função Node.js na Vercel, servida na mesma origem da interface. | [PR #3](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/3) · [Teste da Vercel](../tests/hosting/vercel.test.ts) |
| [`feat/identidade-visual`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/identidade-visual) | Redesenhou o login com tipografia consistente e ilustração de campus. | [PR #4](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/4) · [Tela de acesso](../src/main.tsx) |
| [`feat/acesso-demonstracao`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/acesso-demonstracao) | Adicionou atalhos que preenchem instituição e e-mail e levam o foco ao campo de senha. | [PR #5](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/5) · [Teste dos atalhos](../tests/browser/appearance.spec.ts) |
| [`fix/favicon-navegador`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/fix/favicon-navegador) | Publicou o ícone da aba em PNG e ICO e verificou os arquivos servidos. | [PR #6](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/6) · [Teste de hospedagem](../tests/hosting/production.test.ts) |
| [`feat/fluidez-contraste`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/fluidez-contraste) | Melhorou o contraste no tema escuro e acrescentou feedback visual nos filtros, respeitando a preferência de movimento reduzido. | [PR #7](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/7) · [Testes de aparência](../tests/browser/appearance.spec.ts) |
| [`fix/previa-whatsapp-instagram`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/fix/previa-whatsapp-instagram) | Criou o cartão com a marca e o campus e publicou o primeiro endereço dedicado à apresentação. | [PR #8](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/8) · [Imagem inicial](../public/previa-univoz.jpg) |
| [`docs/entrega-portfolio`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/docs/entrega-portfolio) | Revisou o README e eliminou uma colisão do PostgreSQL na CI com uma porta dinâmica. | [PR #9](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/9) · [Workflow](../.github/workflows/ci.yml) |
| [`fix/cartao-compartilhamento-estatico`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/fix/cartao-compartilhamento-estatico) | Após o WhatsApp mostrar apenas o domínio, publicou `/compartilhar.html` com os metadados no HTML inicial e um JPEG de 59 kB. A URL preserva a entrada para o sistema. | [PR #10](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/10) · [Geração da página](../vite.config.ts) · [Imagem publicada](../public/univoz-compartilhar.jpg) |
| [`docs/guia-branches-e-apresentacao`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/docs/guia-branches-e-apresentacao) | Documentou a finalidade de cada branch e as telas que podem ser demonstradas com cada perfil. | [Roteiro da demonstração](../APRESENTACAO.md#roteiro-por-perfil) |
| [`feat/painel-acessibilidade`](https://github.com/figueiredolucas493-spec/univoz-portfolio/tree/feat/painel-acessibilidade) | Adicionou preferências de leitura ao acesso e à barra do sistema, com avisos escritos, estados de foco e contraste ajustável. | [Decisões de interface](revisao-interface.md#painel-de-acessibilidade) · [Testes de acessibilidade](../tests/browser/accessibility.spec.ts) |

No GitHub, abra **Files changed** em um PR para acompanhar as alterações e **Checks** para consultar as verificações. Para seguir a ordem de integração no terminal, use `git log --first-parent --oneline origin/main`.

## Arquivo da entrega acadêmica

O código, as migrações e os dados sintéticos ficam disponíveis para reproduzir a demonstração em um computador local. O estudo de caso em inglês resume as escolhas técnicas e a galeria registra as telas do aplicativo. [Download e instruções](../README.md) · [Case study](CASE-STUDY.md) · [Galeria](WALKTHROUGH.md) · [Índice de documentos](README.md)

## O que o projeto permite demonstrar

- **Modelagem relacional.** A demanda, o histórico e as notificações são criados na mesma transação. Uma chave de idempotência protege o envio contra repetições. [Regras de atendimento](../server/demands.ts)
- **Autorização por vínculo.** Os testes verificam que os perfis acessam somente os recursos de seu escopo. [Teste de API](../tests/api.test.ts)
- **Indicadores com referência independente.** O painel e os relatórios compartilham os filtros. As fórmulas são conferidas com cenários sintéticos em Python e SQLite. [Métricas](../METRICS.md) · [Verificação de referência](../scripts/reference_metrics.py)
- **Entrega verificável.** A `main` recebe alterações de branches por pull request. O GitHub Actions executa o build, as verificações do banco e as jornadas no navegador. [Branches no GitHub](https://github.com/figueiredolucas493-spec/univoz-portfolio/branches) · [Execuções do GitHub Actions](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml)

[Estudo de caso](ESTUDO-DE-CASO.md) · [Guia de contribuição](../CONTRIBUTING.md) · [Guia de testes](../TESTING.md)
