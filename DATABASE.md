# Banco de dados

As migrações em `db/` são versionadas por nome e aplicadas em transação sob um bloqueio consultivo. Use PostgreSQL 17.

```mermaid
erDiagram
  UNIVERSITY ||--o{ CAMPUS : inclui
  UNIVERSITY ||--o{ ACCOUNT : vincula
  UNIVERSITY ||--o{ CATEGORY : define
  UNIVERSITY ||--o{ ANNOUNCEMENT : publica
  UNIVERSITY ||--o{ AUDIT_LOG : registra
  CAMPUS ||--o{ UNIT : agrega
  UNIT o|--o{ UNIT : contem
  CAMPUS ||--o{ DEMAND : recebe
  ACCOUNT ||--o{ SESSION : autentica
  ACCOUNT ||--o{ DEMAND : registra
  DEMAND ||--o{ DEMAND_HISTORY : transiciona
  DEMAND ||--o{ MESSAGE : conversa
  DEMAND ||--o{ ATTACHMENT : recebe
  DEMAND ||--o{ DEMAND_SUBMISSION : deduplica
  DEMAND_HISTORY ||--o| RATING : avalia
  ACCOUNT ||--o{ NOTIFICATION : recebe
```

Chaves compostas preservam o vínculo institucional entre demanda, campus, unidade, conta, responsável e categoria. Categorias e unidades preservam vínculos de hierarquia por universidade, com validação do tipo de unidade superior na API. A sequência gera número de protocolo sem colisão concorrente e a unicidade é confirmada pelo banco. As lacunas da sequência são esperadas após rollback.

Índices cobrem escopo por campus e solicitante, ordenação, categoria, status/prazo, responsável, histórico cronológico, mensagens e anexos. Usa-se `timestamptz` para instantes e America/Fortaleza na apresentação. Cadastros mantêm estado ativo para preservar histórico.

A autorização é aplicada no SQL gerado pela API. RLS foi considerada e permanece pendente como defesa adicional. Aplique credenciais distintas para migração e execução. O usuário da API precisa apenas de leitura e escrita nas tabelas operacionais, uso das sequências e inserção em auditoria. O proprietário da tabela continua tecnicamente capaz de alterar a estrutura e merece acesso separado.
