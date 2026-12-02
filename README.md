# UniVoz

**Plataforma de ouvidoria universitária para registrar, encaminhar e acompanhar manifestações da comunidade acadêmica.**

O UniVoz nasceu de uma questão prática de gestão universitária. Como acompanhar solicitações espalhadas entre formulários, e-mails e diferentes setores sem perder o histórico, o prazo ou a responsabilidade pelo atendimento? Modelei esse cenário como um projeto de portfólio full-stack, com fluxos completos, banco relacional e uma demonstração reproduzível com dados fictícios.

O estudo de caso descreve o cenário, as decisões técnicas e os critérios de validação. [Leia o estudo de caso](docs/ESTUDO-DE-CASO.md)

![Painel administrativo do UniVoz com dados fictícios e gráficos de atendimento](docs/screenshots/07-dashboard-administrativo.png)

## O que o sistema faz

| Perfil | Fluxo principal |
| --- | --- |
| Estudante | Registra uma manifestação, salva rascunhos e acompanha protocolo, mensagens e notificações. Pode avaliar um atendimento concluído. |
| Docente | Envia e acompanha solicitações. Pode vincular a demanda a departamento, laboratório ou setor. |
| Administração local | Faz triagem, atribui responsáveis, registra notas internas, responde e acompanha prazos no campus. |
| Administração central | Consolida indicadores, exporta relatórios e gerencia campi, unidades, categorias, contas e comunicados. |

Cada envio gera um protocolo e um histórico de eventos. Uma demanda reaberta preserva a avaliação do ciclo anterior. As notas internas têm visibilidade restrita à equipe de atendimento.

## Executar localmente

**Requisitos** · Node.js 22.12 ou superior, npm e Docker com Compose. O banco local usa PostgreSQL 17.

1. Clone este repositório pelo botão **Code** do GitHub e acesse a pasta clonada.
2. Instale as dependências e crie o arquivo de configuração local.

```bash
npm ci
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env` para copiar o arquivo.

3. Edite `.env`. Use a mesma senha local em `POSTGRES_PASSWORD` e na URL `DATABASE_URL`. Para evitar codificação adicional na URL, use uma senha gerada com letras e números. Defina `ALLOW_LOCAL_FIXTURES=1`.
4. Inicie o banco, aplique as migrações e carregue os dados de exemplo.

```bash
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

5. Abra [http://localhost:3000](http://localhost:3000) e escolha um dos perfis em **Explorar demonstração**. O botão entra com uma conta local fictícia. O servidor de desenvolvimento usa a interface de loopback por padrão.

Para explorar o fluxo completo, registre uma demanda como **Estudante**, abra o protocolo em **Admin local**, avance o atendimento até a conclusão e volte ao painel do estudante para avaliar. **Admin central** permite explorar os indicadores e exportar CSV, XLSX e PDF.

[Ver formulário de manifestação](docs/screenshots/03-nova-demanda.png) · [Ver tela de atendimento](docs/screenshots/05-atendimento.png) · [Ver gestão no celular](docs/screenshots/09-gestao-mobile.png)

## Arquitetura e decisões

```mermaid
flowchart LR
  UI["React · Vite"] -->|"API REST de mesma origem"| API["TypeScript · Zod"]
  API -->|"SQL parametrizado"| DB[("PostgreSQL 17")]
  API -->|"Quando configurado"| Scanner["Scanner privado de anexos"]
  Worker["Manutenção programada"] --> DB
  Worker -->|"Quando configurado"| Mail["E-mail transacional"]
```

- **Autorização no servidor.** As consultas aplicam o escopo de universidade, campus e solicitante a partir da sessão. As regras valem para detalhes, atendimento e exportações.
- **Integridade transacional.** Protocolo, histórico e notificações são criados juntos. A chave de idempotência protege contra registros duplicados em reenvios.
- **Indicadores reproduzíveis.** O painel e as exportações usam a mesma população filtrada. Uma implementação de referência em Python e SQLite ajuda a conferir as fórmulas com cenários independentes.
- **Infraestrutura adaptável.** A API usa o mesmo núcleo no servidor local e nas funções serverless. Arquivos de configuração e migrações permitem reproduzir o ambiente com credenciais próprias.

| Pasta | Conteúdo |
| --- | --- |
| [`src/`](src/) | Interface React, regras de apresentação, formulários e painéis |
| [`server/`](server/) | Autenticação, autorização, atendimento, métricas e API |
| [`db/`](db/) | Esquema e migrações PostgreSQL |
| [`tests/`](tests/) | Testes unitários, integração e jornadas no navegador |
| [`netlify/`](netlify/) | Adaptadores serverless e manutenção programada |

## Testes e qualidade

O projeto usa TypeScript strict, ESLint, suíte de API com PostgreSQL e Playwright com axe. A CI executa lint, build, testes, cálculo independente dos indicadores e jornadas Chromium.

```bash
npm run lint
npm run build
npm test
npm run test:e2e
```

A suíte de integração usa um banco local descartável chamado `univoz_test`. Configure e migre esse banco conforme o guia antes de rodar os testes. [Guia de testes](TESTING.md) · [Auditoria técnica](AUDIT_REPORT.md) · [Métricas e requisitos](METRICS.md)

## Segurança e limites

O projeto usa scrypt para senhas, cookies de sessão `HttpOnly`, `SameSite` e `Secure` em HTTPS, verificação da origem em mutações, validação de entrada e limitação de tentativas. O repositório contém código, documentação e massa fictícia para uso local. Segredos, dados institucionais e configurações privadas de hospedagem são gerenciados fora do Git.

A demonstração representa um cenário acadêmico de referência. Uma implantação institucional requer homologação de privacidade, acessibilidade, recuperação de conta, scanner de anexos, backups e operação. O fluxo atual registra manifestações identificadas. Denúncias sigilosas e anônimas exigem definição e implementação próprias.

[Segurança](SECURITY.md) · [Arquitetura](ARCHITECTURE.md) · [API](API.md) · [Banco de dados](DATABASE.md) · [Implantação](DEPLOYMENT.md) · [Escopo implementado](IMPLEMENTATION_STATUS.md)

A foto de campus é ilustrativa. [Crédito da foto](https://images.unsplash.com/photo-1562774053-701939374585) · [Licença da fonte Inter](public/inter-license.txt)
