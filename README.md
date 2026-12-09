# UniVoz

[![CI](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml)

O UniVoz reúne o registro, o atendimento e o acompanhamento de manifestações universitárias. Estudantes e docentes recebem um protocolo. A administração local atende as demandas do campus. A administração central acompanha prazos e indicadores da instituição.

**[Abrir a demonstração](https://univoz-portfolio.vercel.app/compartilhar.html)** · [Roteiro com os quatro perfis](APRESENTACAO.md#entrar-e-apresentar) · [Histórico das entregas e branches](docs/HISTORICO.md)

A demonstração usa 864 demandas sintéticas distribuídas por seis meses. A estrutura toma como referência oito campi e a Unidade Acadêmica de Sousa da UEPB. O ambiente publicado é temporário. O roteiro local permite recriar o cenário com PostgreSQL.

![Marca UniVoz ao lado de uma ilustração de campus universitário](public/previa-univoz.jpg)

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

| Camada | Onde começar |
| --- | --- |
| Interface e jornadas | [React](src/main.tsx) e [testes no navegador](tests/browser) |
| Triagem e autorização | [API](server/api.ts) e [escopo de acesso](server/scope.ts) |
| Protocolo e histórico | [Regras de atendimento](server/demands.ts) e [migrações PostgreSQL](db) |
| Painel e relatórios | [Indicadores](server/analytics.ts) e [cálculo de referência](scripts/reference_metrics.py) |

## Verificação

A CI executa lint, build, testes de API com PostgreSQL, cálculo de referência em Python e jornadas em Chromium. Para repetir as verificações, prepare os bancos locais descritos no guia. [Execução de testes](TESTING.md) · [Histórico da auditoria](AUDIT_REPORT.md) · [Como contribuir](CONTRIBUTING.md)

A demonstração registra manifestações identificadas e usa dados sintéticos. O uso institucional requer homologação das regras de acesso e retenção, dos serviços de e-mail e anexos e da operação de backups. [Escopo implementado](IMPLEMENTATION_STATUS.md) · [Segurança](SECURITY.md) · [Implantação](DEPLOYMENT.md)
