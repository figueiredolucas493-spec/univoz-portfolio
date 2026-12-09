# Como contribuir

Abra uma branch curta a partir da `main` para cada mudança. Use nomes como `feat/filtro-por-campus`, `fix/exportacao-de-prazos` ou `docs/publicacao`. Faça commits que descrevam a mudança feita. Abra um pull request para a `main` com o motivo, os arquivos principais e a evidência de teste. Aguarde os checks do GitHub Actions antes de integrar. O histórico liga cada entrega ao pull request e ao que foi possível verificar. [Histórico de desenvolvimento](docs/HISTORICO.md) [GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow)

| Se você alterar | Verifique |
| --- | --- |
| Interface, navegação ou formulários | `npm run lint`, `npm run build` e `npm run test:e2e` |
| API, regras de negócio ou consultas | `npm test` com o banco descartável PostgreSQL |
| Indicadores e exportações | `npm test` e `python3 scripts/reference_metrics.py` |
| Servidor ou configuração de publicação | `npm run build` e `npm run test:hosting` |

Use registros sintéticos para reproduzir falhas. Inclua os passos de migração ou novas variáveis quando a alteração afetar uma instalação existente. Guarde credenciais e arquivos de ambiente fora do Git. [Preparação dos ambientes de teste](TESTING.md)
