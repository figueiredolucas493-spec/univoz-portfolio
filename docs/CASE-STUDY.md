# UniVoz · Engineering case study

[Português](ESTUDO-DE-CASO.md) · [Visual walkthrough](WALKTHROUGH.md) · [Documentation](README.md)

Our team built and presented UniVoz for **Tecnologia, Ciência e Sociedade (TCS)**. The platform brings submission, triage, follow-up, and reporting into the same workflow for a university ombuds service. Students and faculty can track a request by its protocol number, while campus and central administrators act within the access granted to each role.

## Workflow

1. A student or faculty member drafts a request, chooses a campus and category, reviews the details, and submits it.
2. A campus administrator opens the queue, updates the status, and records a response. The requester can read updates and revisit the timeline.
3. A central administrator filters institutional indicators, exports reports, and reviews administrative changes in the audit log.

## Engineering decisions

| Problem | Implementation | Evidence |
| --- | --- | --- |
| A retry after a network failure could create a duplicate request. | The service uses an idempotency key. A database transaction records the request, timeline, and notifications. | [Intake code](../server/demands.ts) · [API tests](../tests/api.test.ts) |
| Campus staff and central staff need different views. | The API derives the scope from the session and applies it to the queries by university, campus, or requester. | [Access rules](../server/scope.ts) · [Integration tests](../tests/api.test.ts) |
| Reports need to reflect the filters used on screen. | The dashboard and exports share filters. Metric formulas have an independent reference calculation. | [Dashboard](../server/analytics.ts) · [Reports](../server/report.ts) · [Reference calculation](../scripts/reference_metrics.py) |
| People need to read and navigate the interface in different ways. | The panel offers text scaling, spacing, contrast, and reduced motion. A native dialog handles keyboard focus and the app provides written notifications. | [Accessibility panel](../src/accessibility.tsx) · [Playwright tests](../tests/browser/accessibility.spec.ts) |

## Reproduce the presentation

Run React, TypeScript, Node.js, and PostgreSQL locally with the setup guide. Built-in sample accounts let you try all four roles. The optional fixture extends the scenario to 864 synthetic requests across nine campus locations over six months. [Local setup](../README.md#run-locally) · [Presentation dataset](../APRESENTACAO.md#preparar-o-banco) · [Browser evidence](WALKTHROUGH.md)

View the CI results and pull requests for implementation evidence. For an institutional rollout, the audit records follow-up work on retention, file scanning, email, and recovery at the host provider. [CI runs](https://github.com/figueiredolucas493-spec/univoz-portfolio/actions/workflows/ci.yml) · [Development history](HISTORICO.md) · [Audit report](../AUDIT_REPORT.md)
