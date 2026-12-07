# Revisão do repositório

A revisão usou estudos de manutenibilidade para orientar verificações concretas no UniVoz. O relatório *Echoes of AI* examina qualidade e evolução de código gerado. *Refining ChatGPT-Generated Code* avalia correção e manutenibilidade no mesmo experimento. Esses trabalhos motivaram a revisão de documentação redundante, caminhos de execução duplicados e testes que poderiam deixar cenários de fora. [Echoes of AI](https://doi.org/10.1007/s10664-026-10889-1) · [Refining ChatGPT-Generated Code](https://doi.org/10.1145/3643674)

- O README mostra um roteiro executável e aponta para as decisões sustentadas por código, SQL e testes. O estudo de caso descreve situações específicas da ouvidoria. [README](../README.md) · [Estudo de caso](ESTUDO-DE-CASO.md)
- Os servidores Node.js de desenvolvimento e publicação compartilham a conversão de requisições e respostas HTTP. O teste de publicação executa o servidor e verifica a entrega de arquivos e a sessão com origem HTTPS. [Adaptador HTTP](../server/node-http.ts) · [Teste de publicação](../tests/hosting/production.test.ts)
- Capturar imagens durante as jornadas passou a ser uma operação explícita. A CI exercita a base de apresentação e verifica temas, navegação e filtros. [Execução de testes](../TESTING.md) · [Workflow de CI](../.github/workflows/ci.yml)
- Cada mudança tem um commit com finalidade verificável e pode passar por pull request antes de entrar na branch principal. [Como contribuir](../CONTRIBUTING.md)
