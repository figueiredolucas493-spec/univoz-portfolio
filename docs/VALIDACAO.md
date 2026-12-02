# Verificação da versão de portfólio

Em 2 de dezembro de 2026, lint, build, 10 testes unitários e de integração e seis testes de navegador passaram. O inventário completo do npm retornou zero alertas na data da consulta.

As verificações usam PostgreSQL 17 e dados sintéticos em ambientes descartáveis. A infraestrutura de demonstração e seus acessos ficam fora do repositório.

| Verificação | Abrangência |
| --- | --- |
| Lint e build | ESLint, TypeScript strict e bundle Vite |
| Testes unitários e de integração | Regras de domínio, transições, idempotência, concorrência, escopo, permissões, anexos com verificação de teste, recuperação com transporte simulado e exportações |
| Navegador | Jornadas de estudante, docente, administração local e central, sessão, retentativa e acessibilidade automatizada |
| Dependências | Inventário consultado com `npm audit` no registro npm |
| Publicação | Revisão dos arquivos versionados para excluir credenciais, arquivos de ambiente reais, dados persistidos, logs e artefatos de implantação |

[Como repetir as verificações](../TESTING.md)
