# Situação de implementação

| Escopo | Situação | Evidência ou dependência |
| --- | --- | --- |
| Aplicação React responsiva e API com PostgreSQL | Implementado e validado localmente | Build, lint, integração e jornadas Chromium |
| Identidade de estudante, docente, administração local e central | Implementado e validado localmente | Sessões e escopo testados por API e navegador |
| Rascunhos, perguntas por categoria, protocolo, atendimento, notas e avaliação | Implementado e validado localmente | Suite de jornadas e teste de concorrência |
| Campi, hierarquia, categorias, SLA em horas corridas, perfis e comunicados | Implementado | Testes cobrem leitura de abas, cadastro de campus e escopo central. Outros caminhos de gestão têm cobertura parcial |
| Indicadores centrais, filtros e exportações CSV/XLSX/PDF | Implementado e validado localmente | Base determinística PostgreSQL e consulta de referência independente |
| Evolução de satisfação, recorrência, comparação avançada de períodos | Pendente | Indicadores e visualizações adicionais da especificação |
| Anexos privados | Implementado e validado com fixtures locais | Scanner institucional ainda indisponível |
| Recuperação de senha | Implementado e validado com transporte de teste | Falta homologar provedor de e-mail e agendamento Netlify |
| Site Netlify | Configuração implementada e adaptador testado localmente | Requer projeto, PostgreSQL externo, domínio e segredos |
| Marca original | Bloqueado | As imagens aparecem na conversa. Falta disponibilizar o PNG horizontal como arquivo |
| Políticas avançadas de SLA, denúncia, anonimato, SSO/MFA, retenção e RLS | Pendente | Definição institucional e implementação complementar |
| Relatórios extensos em fila, armazenamento de anexos externo e alertas operacionais | Pendente | Exportação síncrona e armazenamento privado no PostgreSQL nesta entrega |
| Acessibilidade WCAG 2.2 AA completa | Pendente de homologação | Verificações automatizadas e navegação responsiva parciais |
| Backup e restauração | Validados com dados sintéticos locais | Homologação de restauração do banco de produção pendente |
