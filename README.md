# UniVoz

[![CI](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml)

O UniVoz é um projeto de portfólio sobre ouvidoria universitária. Estudantes e docentes registram manifestações e acompanham seus protocolos. A administração local atende as demandas do campus, e a central acompanha indicadores e gerencia a instituição.

Para ver o fluxo completo, registre uma manifestação como estudante, conclua o atendimento como administrador local e volte ao perfil de estudante para avaliar. O cenário de apresentação inclui 864 demandas fictícias distribuídas por seis meses, com oito campi e a Unidade Acadêmica de Sousa da UEPB. [Perfis de apresentação](APRESENTACAO.md) · [Publicação temporária](docs/PUBLICACAO-DEMO.md)

## Executar localmente

Use Node.js 22.12 ou superior e Docker com Compose.

```bash
npm ci
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env`. No arquivo `.env`, substitua a senha do PostgreSQL em `POSTGRES_PASSWORD` e em `DATABASE_URL`. Defina `ALLOW_LOCAL_FIXTURES=1` para habilitar o acesso com os perfis locais.

```bash
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

Abra o servidor local e escolha um perfil em **Explorar demonstração**. [localhost:3000](http://localhost:3000)

## Decisões de engenharia

A interface em React e a API em TypeScript usam a mesma origem. No PostgreSQL, as consultas restringem a universidade, o campus ou o solicitante conforme o vínculo da sessão. O registro de um protocolo reúne a demanda, o histórico e as notificações em uma transação. O painel e os relatórios compartilham os filtros e as regras de cálculo. [Escopo e decisões verificáveis](docs/ESTUDO-DE-CASO.md) · [Arquitetura](ARCHITECTURE.md) · [Modelo de dados](DATABASE.md) · [API](API.md)

<details>
<summary>Painel administrativo da versão inicial</summary>

![Painel administrativo da versão inicial com protocolos e indicadores fictícios](docs/screenshots/07-dashboard-administrativo.png)

</details>

## Verificação

A CI executa lint, build, testes de API com PostgreSQL, cálculo de referência em Python e jornadas em Chromium. Para repetir as verificações, prepare os bancos locais descritos no guia. [Execução de testes](TESTING.md) · [Histórico da auditoria](AUDIT_REPORT.md) · [Como contribuir](CONTRIBUTING.md)

A demonstração registra manifestações identificadas e usa dados sintéticos. O uso institucional requer homologação das regras de acesso e retenção, dos serviços de e-mail e anexos e da operação de backups. [Escopo implementado](IMPLEMENTATION_STATUS.md) · [Segurança](SECURITY.md) · [Implantação](DEPLOYMENT.md)
