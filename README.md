# UniVoz

A university ombuds platform built for the **Tecnologia, Ciência e Sociedade (TCS)** course. Our team presented how students and faculty can submit requests, track responses by protocol, and see each step of the process. Campus staff triage cases within their scope, and central administrators monitor deadlines and trends across the university.

**[Download source ZIP](https://github.com/figueiredolucas493-spec/univoz-portfolio/archive/refs/heads/main.zip)** · [Version 0.2.0](https://github.com/figueiredolucas493-spec/univoz-portfolio/releases/tag/v0.2.0) · [Case study](docs/CASE-STUDY.md) · [Screenshots](docs/WALKTHROUGH.md) · [Documentation](docs/README.md)

![UniVoz logo next to an illustration of a university campus](public/previa-univoz.jpg)

## What the team built

- **Role-based access.** The API scopes PostgreSQL queries to the user's university, campus, or own requests. [Access rules](server/scope.ts) · [Integration tests](tests/api.test.ts)
- **Reliable intake and follow-up.** Submission creates the request, timeline, and notifications in one transaction. An idempotency key helps prevent duplicate submissions after retries. [Workflow code](server/demands.ts)
- **Accessible interface and reporting.** Keyboard controls, text scaling, contrast and motion settings support the Portuguese interface. Dashboards and exports share the same filters. [Accessibility tests](tests/browser/accessibility.spec.ts) · [Reporting code](server/report.ts)

The React and TypeScript frontend shares an origin with a Node.js API backed by PostgreSQL. The source includes database migrations and synthetic fixtures. The optional presentation dataset models six months of activity across eight campuses and the Sousa academic unit, using the UEPB campus structure as a reference.

## Run locally

Use Node.js 22.12 or later and Docker with Compose. Extract the ZIP, or clone the repository, then open the project folder.

```bash
npm ci
cp .env.example .env
```

On PowerShell, use `Copy-Item .env.example .env`. In `.env`, replace the example database password in `POSTGRES_PASSWORD` and `DATABASE_URL` with the same local password. Set `ALLOW_LOCAL_FIXTURES=1` to enable the local demonstration accounts.

```bash
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

Open the app and choose a role under **Explorar demonstração**. The starter data is enough to try all four roles. Follow the presentation guide to load 864 synthetic requests for a fuller walkthrough. [Local app](http://localhost:3000) · [Presentation guide](APRESENTACAO.md)

## Evidence and project history

GitHub Actions checks lint, the TypeScript/Vite build, API behavior with PostgreSQL, hosting adapters, independent metrics, and browser journeys with Playwright. [CI](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml) · [Test instructions](TESTING.md) · [Audit](AUDIT_REPORT.md)

The delivery history links branches and pull requests for the demo dataset, interface, hosting, reporting scope, and accessibility work. [Development history](docs/HISTORICO.md) · [Architecture](ARCHITECTURE.md) · [API](API.md) · [Database](DATABASE.md)

## Sobre o projeto

O UniVoz é um projeto acadêmico em equipe da disciplina **Tecnologia, Ciência e Sociedade (TCS)**. A plataforma reúne o registro e o acompanhamento de manifestações por estudantes e docentes, a triagem por campus e os indicadores da administração central. O cenário de demonstração usa dados sintéticos e pode ser reproduzido localmente. [Roteiro em português](APRESENTACAO.md) · [Estudo de caso em português](docs/ESTUDO-DE-CASO.md) · [Índice de documentos](docs/README.md)
