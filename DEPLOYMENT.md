# Implantação na Netlify

A implantação depende de um projeto Netlify e uma instância PostgreSQL 17 provisionados pelo responsável institucional. Execute a migração uma vez por release com a conta de migração e faça o deploy do repositório na Netlify. O arquivo `netlify.toml` define `npm run build`, publicação de `dist`, as funções e os redirecionamentos.

## Banco e primeiro administrador

1. Provisione banco com TLS, backups e pool de conexões. Configure `DATABASE_URL` com o endereço do banco de migração apenas para executar `npm run db:migrate`.
2. Utilize `npm run db:bootstrap` para a conta inicial de uma universidade. Forneça `UNI_BOOTSTRAP_SLUG` (por exemplo, `uepb`), `UNI_BOOTSTRAP_UNIVERSITY`, `UNI_BOOTSTRAP_CAMPUS`, `UNI_BOOTSTRAP_NAME`, `UNI_BOOTSTRAP_EMAIL` e `UNI_BOOTSTRAP_PASSWORD` pelo gerenciador de segredos ou sessão administrativa. Retire a senha inicial do ambiente ao concluir.
3. Cadastre os demais campi, unidades, categorias e contas em Administração. Execute o bootstrap separadamente para cadastrar outra universidade. O isolamento utiliza as chaves cadastradas, inclusive quando duas universidades têm o mesmo e-mail institucional.
4. Aplique a conta de aplicação de menor privilégio ao banco, conforme [DATABASE.md](DATABASE.md).

## Variáveis das funções

| Nome | Valor |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL da aplicação, com TLS e pool externo |
| `APP_ORIGIN` | Origem HTTPS exata do domínio, sem barra final |
| `NODE_ENV` | `production` |
| `ATTACHMENT_SCANNER_URL` | Endereço HTTPS do scanner privado, se forem habilitados anexos |
| `ATTACHMENT_SCANNER_TOKEN` | Segredo do scanner |
| `RESEND_API_KEY` | Credencial de e-mail transacional, se for ativada recuperação |
| `RECOVERY_FROM_EMAIL` | Endereço do domínio remetente verificado |

O scanner recebe o corpo binário por POST com tipo `application/octet-stream` e deve devolver JSON com a decisão `{"clean":true}` apenas para arquivo aprovado. Configure manutenção programada e verifique as entregas de recuperação em homologação. A instalação de produção não usa `ALLOW_LOCAL_FIXTURES` nem a massa `db:seed`.

## Homologação e recuperação

Faça a primeira implantação em um domínio de homologação com PostgreSQL próprio. Verifique as rotas de login, atualização e download, sessões em HTTPS, isolamento, domínio, agendamento e logs. O smoke test precisa incluir uma conta por papel e pelo menos duas universidades. Migrações devem usar backup verificado e preservar dados.

Faça backup criptografado e confirme retenção, janela de perda e tempo de recuperação com a instituição. Exercite a restauração em banco descartável, reaplique as migrações pendentes, compare contagens e faça um teste de leitura por perfil. A frequência de backups e os objetivos de recuperação dependem da política institucional.

Para a apresentação, a carga documentada em [APRESENTACAO.md](APRESENTACAO.md) cria uma organização de demonstração separada e os acessos de teste. Execute-a depois das migrações no banco que a implantação utiliza.

## Publicação temporária para apresentação

O repositório tem um Blueprint para Render Free e uma configuração para GitHub Codespaces. Ambos usam o mesmo servidor Node, com banco de demonstração isolado. [Passo a passo da publicação](docs/PUBLICACAO-DEMO.md)
