# Segurança e privacidade

| Perfil | Escopo de demandas | Operações |
| --- | --- | --- |
| Estudante | Próprias, no campus da conta | Criar, acompanhar, conversar, anexar, avaliar e reabrir |
| Docente | Próprias, no campus da conta | Mesmas operações e vínculo com unidade acadêmica |
| Administração local | Registradas no campus da conta | Triagem, atribuição, notas, respostas, indicadores e exportações |
| Administração central | Registradas na universidade da conta | Atendimento e gestão de campi, unidades, categorias, contas e auditoria |

- As senhas usam scrypt com salt individual. A autenticação não tem cadastro público. Sessões persistidas contêm somente hash de token, expiram em 12 horas e usam cookie HttpOnly, SameSite e Secure no domínio HTTPS.
- Mutações exigem Origin configurada e JSON quando possuem conteúdo estruturado. A aplicação valida entradas com Zod, usa SQL parametrizado e apresenta descrições e conversas como texto.
- Contadores de tentativa estão no PostgreSQL e são compartilhados entre instâncias. Login e recuperação retornam mensagens genéricas. A recuperação depende de um provedor transacional e fila agendada. Tokens de redefinição são de uso único. O agente de manutenção expira sessões, tokens, janelas de limite e tarefas antigas.
- Consultas de atendimento, relatórios, anexos e notificações são vinculadas à sessão. Os relatórios omitem identificação, assunto e conteúdo pessoal da demanda. CSV neutraliza células interpretáveis como fórmula, e XLSX usa células textuais.
- Anexos têm escopo privado, limite de três arquivos, formatos JPG/PNG/PDF, máximo de 3 MB por arquivo, verificação de extensão, MIME e assinatura. Envio institucional exige veredito de scanner; arquivo sem análise não fica disponível. Downloads usam disposição de anexo e proibição de cache.
- Operações de atendimento e administração geram eventos correlacionáveis. A auditoria do banco rejeita UPDATE e DELETE sobre linhas do log. A separação de contas de banco e a gestão de retenção continuam essenciais para implantação.

A versão atual trabalha com manifestações identificadas. Fluxos de denúncia, confidencialidade, SSO, MFA, termos, retenção, acesso e descarte de dados exigem validação institucional. Um protocolo sozinho não permite consultar registro. O aplicativo não contém população institucional real nos cenários de teste.
