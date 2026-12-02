# API REST

As rotas são de mesma origem e, salvo autenticação e saúde, exigem cookie de sessão. Erros retornam `error` e `correlation`. Uma operação sem escopo sobre registro específico retorna 404. A API retorna 409 quando a versão de atendimento ou o reuso de uma chave de envio é incompatível.

| Método e caminho | Função |
| --- | --- |
| GET /api/health, /api/config | Saúde mínima e capacidades habilitadas |
| POST /api/auth/login, /logout, /recover, /reset, /password | Sessão e credenciais |
| GET /api/auth/me | Identidade e vínculo autenticados |
| GET /api/reference | Catálogos e responsáveis permitidos |
| GET /api/dashboard | Indicadores com filtros |
| GET /api/demands, /api/demands/recent | Listagem paginada e fila recente |
| POST /api/demands | Criar rascunho ou registrar demanda |
| GET, PATCH /api/demands/{id} | Consultar registro ou atualizar rascunho |
| PATCH /api/demands/{id}/treatment | Atendimento ou reabertura autorizada |
| POST /api/demands/{id}/messages, /rating, /attachments | Operações associadas ao registro |
| GET /api/demands/{id}/attachments/{attachment} | Download autenticado |
| GET /api/notifications, PATCH /api/notifications/read | Notificações |
| GET /api/announcements | Comunicados da universidade |
| GET /api/reports/{csv,xlsx,pdf} | Exportação de dados autorizados |
| GET /api/admin/{accounts,audit} | Conta e trilha administrativa paginadas |
| POST, PATCH /api/admin/{campuses,units,categories,accounts} | Cadastros. PATCH exige identificador final |
| POST /api/admin/announcements | Publicação de comunicado |

O registro aceita `{"key":"UUID","submit":true,"form":{...}}`. Alterações de um rascunho incluem a `version` anterior. `form` aceita tipo, IDs de campus, unidade, categoria e subcategoria, assunto, descrição, local e respostas por chave de pergunta. Um PATCH de atendimento inclui `version` e os campos editados. Consulte `src/domain.ts`, `server/demands.ts` e `server/organization.ts` para as validações e enumerações exatas.

Parâmetros compartilhados incluem `q`, `status`, `campus`, `unit`, `category`, `subcategory`, `priority`, `kind`, `role`, `assignee`, `from`, `to` e `overdue=1`. A listagem aceita `page` e `sort`.

O arquivo [docs/openapi.yaml](docs/openapi.yaml) contém o contrato OpenAPI das rotas principais.
