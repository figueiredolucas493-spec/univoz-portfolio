# Execução de testes

Execute `npm run lint` e `npm run build` depois de instalar com `npm ci`. A build usa TypeScript em modo strict.

## Integração

Crie um banco local descartável adicional chamado `univoz_test`. Copie a configuração de desenvolvimento para `.env.test`, ajuste a URL do banco e habilite a massa de testes local.

```sh
node --env-file=.env.test --import tsx scripts/migrate.ts
node --env-file=.env.test --import tsx scripts/seed.ts
npm test
python3 scripts/reference_metrics.py
```

`npm test` exige um banco de testes para rodar a suíte de integração. Os casos usam a API com PostgreSQL real, sem depender de arquivos de deploy. A entrega de e-mail é substituída apenas no teste por um transporte determinístico. Após a build, `npm run test:hosting` usa o mesmo banco descartável para testar a publicação em Node.js.

## Navegador

Com o banco local da aplicação migrado e a massa sintética disponível:

```sh
npx playwright install chromium
npm run test:e2e
```

Em ambiente com Chrome/Chromium instalado, use `CHROMIUM_PATH` para selecionar o executável. O Playwright inicia e encerra seu próprio servidor. Para gerar capturas em `docs/screenshots/`, defina `UNI_CAPTURE_SCREENSHOTS=1` ao executar as jornadas.

## Carga

Use um banco limpo `univoz_benchmark` ou `univoz_test` local. Depois das migrações e do seed, execute o roteiro:

```sh
node --env-file=.env.benchmark --import tsx scripts/load.ts
```

São 100, 500 e 1.000 requisições concorrentes via API em processo com sessões sintéticas de administração central. A massa cresce a cada rodada. A composição é 90% listagem e 10% dashboard. `docs/LOAD_RESULTS.json` registra os resultados locais. O ensaio exclui custos de rede, TLS, escalonamento de instâncias e funções frias.

## Registros da auditoria

Os resultados, a cobertura e os limites de teste estão em [AUDIT_REPORT.md](AUDIT_REPORT.md). A restauração foi exercitada localmente com `pg_dump -Fc` e `pg_restore --exit-on-error` em outro banco descartável. A plataforma ainda requer homologação de recuperação no provedor de produção.

Na revisão 0.2, os testes de aparência exercitam os dois temas, a persistência da seleção, o seletor por teclado, o alinhamento responsivo e as regras automatizadas de acessibilidade. Para incluir a jornada do tenant de apresentação, carregue a base conforme [APRESENTACAO.md](APRESENTACAO.md) e execute o Playwright na mesma sessão que tem `UNI_PRESENTATION_PASSWORD` definida.
