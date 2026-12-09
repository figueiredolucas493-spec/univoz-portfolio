# Histórico de desenvolvimento

O UniVoz é um projeto de portfólio sobre ouvidoria universitária. A estrutura de campi usa a UEPB como referência, e as demandas, contas e avaliações da apresentação são sintéticas. [Escopo implementado](../IMPLEMENTATION_STATUS.md)

## Da primeira versão à demonstração

| Entrega | Decisão e evidência |
| --- | --- |
| Base da ouvidoria | A implementação inicial reuniu autenticação, registro de demandas, triagem e indicadores em React, TypeScript e PostgreSQL. A autorização aplica o escopo da sessão nas consultas. [Commit inicial](https://github.com/figueiredolucas493-spec/univoz-portfolio/commit/013d6de) · [Código de acesso](../server/scope.ts) |
| Cenário de apresentação | A base sintética passou a simular seis meses de atendimento. O PR incluiu tema escuro e um servidor de publicação com teste de sessão HTTPS. [PR #1](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/1) |
| Regressão de contraste | O GitHub Actions identificou baixo contraste durante a troca de tema. A correção sincronizou a cor do texto e do fundo. O teste passou a medir a legibilidade no instante da troca. [PR #2](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/2) |
| Publicação na Vercel | O projeto reutilizou a API em uma função Node.js e manteve a interface e o login na mesma origem. O teste cobre cookies seguros e bloqueio de mutações de outra origem. [PR #3](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/3) · [Teste da Vercel](../tests/hosting/vercel.test.ts) |
| Identidade e atalhos | A tela de login ganhou nova tipografia, uma imagem ilustrativa de campus e atalhos para os quatro perfis da demonstração. A seleção preenche instituição e e-mail. Cada perfil continua entrando com sua senha. [PR #4](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/4) · [PR #5](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/5) |
| Compatibilidade e acessibilidade | O ícone da aba passou a oferecer PNG e ICO. Os controles ganharam feedback breve, com respeito à preferência de movimento reduzido. As verificações medem contraste e exercitam a seleção e a remoção de filtros. [PR #6](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/6) · [PR #7](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/7) |
| Cartão de compartilhamento | O link de apresentação ganhou uma imagem em JPEG com a marca e o campus, além de um endereço próprio para novas mensagens. Os testes exercitam o link com e sem sessão e conferem os metadados da página. [PR #8](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/8) |
| Documentação e integração contínua | O README passou a mostrar por onde começar e como verificar as entregas. O banco de testes passou a usar uma porta alocada pelo runner, corrigindo uma colisão na inicialização do PostgreSQL. [PR #9](https://github.com/figueiredolucas493-spec/univoz-portfolio/pull/9) |

## O que o projeto permite demonstrar

- **Modelagem relacional.** A demanda, o histórico e as notificações são criados na mesma transação. Uma chave de idempotência protege o envio contra repetições. [Regras de atendimento](../server/demands.ts)
- **Autorização por vínculo.** Os testes verificam que os perfis acessam somente os recursos de seu escopo. [Teste de API](../tests/api.test.ts)
- **Indicadores com referência independente.** O painel e os relatórios compartilham os filtros. As fórmulas são conferidas com cenários sintéticos em Python e SQLite. [Métricas](../METRICS.md) · [Verificação de referência](../scripts/reference_metrics.py)
- **Entrega verificável.** A `main` recebe alterações de branches por pull request. O GitHub Actions executa o build, as verificações do banco e as jornadas no navegador. [Branches no GitHub](https://github.com/figueiredolucas493-spec/univoz-portfolio/branches) · [Execuções do GitHub Actions](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml)

[Estudo de caso](ESTUDO-DE-CASO.md) · [Guia de contribuição](../CONTRIBUTING.md) · [Guia de testes](../TESTING.md)
