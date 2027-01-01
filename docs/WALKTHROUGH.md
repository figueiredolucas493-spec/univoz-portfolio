# UniVoz · Visual walkthrough

These are captures of the running application with synthetic accounts and requests. The classroom presentation was a team project for Tecnologia, Ciência e Sociedade (TCS). Use the local setup to try the same workflows. [Local setup](../README.md#run-locally) · [Presentation guide in Portuguese](../APRESENTACAO.md)

## Sign-in and role selection

The sign-in screen provides shortcuts to the four presentation roles. An accessibility control sits next to the theme switch. [Sign-in implementation](../src/main.tsx)

![UniVoz sign-in screen with the university illustration, four role shortcuts, and an accessibility control](screenshots/10-login-atual.jpg)

## Request and triage

Students and faculty can draft, review, and submit a request and return to their protocol. Campus administrators triage requests and record replies. The links show synthetic examples captured in the browser journeys. [Student view](screenshots/02-painel-estudante.png) · [Request form](screenshots/03-nova-demanda.png) · [Request details](screenshots/04-detalhe.png) · [Campus triage](screenshots/05-atendimento.png)

## Management and accessibility

The central administrator can filter historical and operational indicators. This view uses the presentation fixture, with 864 synthetic requests over six months. [Dashboard code](../src/overview.tsx) · [Management on a phone](screenshots/09-gestao-mobile.png)

![Central administrator dashboard in dark theme displaying the six-month presentation dataset, filters, and charts](screenshots/11-painel-apresentacao.jpg)

The accessibility panel keeps text, spacing, contrast, and movement preferences in the current browser. It includes a shortcut to written notifications. [Accessibility test](../tests/browser/accessibility.spec.ts)

![Accessibility panel in dark theme with stronger contrast enabled and controls for text size, spacing, and movement](screenshots/12-acessibilidade.jpg)

[Case study](CASE-STUDY.md) · [Documentation index](README.md)
