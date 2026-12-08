# Publicar uma demonstração do UniVoz

O UniVoz precisa de um servidor Node.js e um PostgreSQL. O servidor de publicação entrega a interface e a API no mesmo endereço, com sessões protegidas por HTTPS.

## Vercel Hobby com PostgreSQL

A Vercel serve o bundle Vite e encaminha `/api` para uma função Node.js. Para uma demonstração vinculada à sua conta, importe a branch `main` em um projeto Hobby e selecione Node.js 22. Crie um banco PostgreSQL exclusivo para a demonstração. A Vercel lista provedores gratuitos no Marketplace. [Plano Hobby](https://vercel.com/docs/plans/hobby) · [Integrações de armazenamento](https://vercel.com/docs/storage)

1. Aplique as migrações e carregue a massa sintética conforme [APRESENTACAO.md](../APRESENTACAO.md#preparar-o-banco).
2. Nas variáveis de ambiente de **Production**, preencha `DATABASE_URL` com a conexão PostgreSQL com TLS e `APP_ORIGIN` com o endereço público completo em HTTPS, sem a barra final.
3. Publique ou faça um novo deploy. A rota `/api/health` deve devolver `{"status":"ok"}`.

Se a build não receber o domínio público do provedor, defina `UNI_PUBLIC_ORIGIN` com a origem HTTPS completa. A imagem de compartilhamento usará esse endereço.

O deploy temporário por CLI recebe um domínio de produção e expira na data indicada pela Vercel. O UniVoz usa o domínio de produção informado pela Vercel como origem se `APP_ORIGIN` não estiver definida. Um banco temporário da Neon tem prazo próprio de 72 horas. [Deploy temporário](https://vercel.com/docs/deployments/deploy-without-logging-in) · [PostgreSQL temporário](https://neon.com/docs/reference/claimable-neon)

## Render Free

O Blueprint do repositório configura um Web Service e um PostgreSQL 17, ambos com plano **Free**. O banco fica acessível pela rede interna e a aplicação recebe um endereço HTTPS. O banco gratuito expira em 30 dias. O serviço web adormece após 15 minutos sem tráfego e a primeira abertura pode levar cerca de um minuto. Abra o endereço antes da apresentação. O Render exige idade mínima de 16 anos. O Codespaces é a opção para apresentar usando a conta do GitHub. [Limites do plano gratuito](https://render.com/docs/free) · [Regras de elegibilidade](https://render.com/terms)

1. No Render, selecione **New → Blueprint** e conecte este repositório.
2. Confirme o plano **Free** para o serviço e para o banco.
3. Na variável `UNI_PRESENTATION_PASSWORD`, escolha uma senha de demonstração de 16 a 128 caracteres. O primeiro início aplica as migrações e gera os dados de apresentação.
4. Quando o deploy terminar, abra o endereço público. A rota `/api/health` deve devolver `{"status":"ok"}`.
5. Na tela de login, use a instituição `uepb-apresentacao-demo`, o e-mail `central@apresentacao.univoz.test` e a senha que você definiu.

Use os [outros perfis](../APRESENTACAO.md#entrar-e-apresentar) para percorrer registro, atendimento e acompanhamento. O início seguinte preserva os registros existentes. O Render fornece a URL do banco ao app e o domínio `onrender.com` é lido automaticamente. Para um domínio próprio, defina `APP_ORIGIN` com a origem HTTPS exata.

## GitHub Codespaces para apresentar durante a sessão

O Codespace roda a aplicação e o banco no ambiente de desenvolvimento. O link fica disponível enquanto o espaço estiver ativo. O tempo de computação consome a cota do GitHub e o encerramento por inatividade é de 30 minutos por padrão. [Cota e tempo de inatividade](https://docs.github.com/en/codespaces/troubleshooting/troubleshooting-included-usage)

Abra **Code → Codespaces → Create codespace** no repositório. No terminal do Codespace, execute:

```bash
npm ci --include=dev
npm run build

if [ ! -f .env ]; then
  umask 077
  senha_banco="$(openssl rand -hex 24)"
  printf 'POSTGRES_PASSWORD=%s\nDATABASE_URL=postgres://univoz:%s@127.0.0.1:55432/univoz\n' "$senha_banco" "$senha_banco" > .env
  unset senha_banco
fi
set -a
source .env
set +a
export APP_ORIGIN="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
export NODE_ENV=production
export PORT=3000

docker compose up -d --wait
read -rsp 'Senha de demonstração (16 a 128 caracteres): ' UNI_PRESENTATION_PASSWORD
printf '\n'
export UNI_PRESENTATION_PASSWORD
npm run start:demo
```

Na aba **Ports**, abra o endereço da porta **3000**. Se a banca também precisar abrir o link, defina a visibilidade dessa porta como **Public**. A porta do PostgreSQL fica em loopback. A aplicação usa somente os dados sintéticos nesse cenário. [Encaminhamento de portas](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace)

O arquivo `.env` fica no Codespace e é ignorado pelo Git. A senha configurada no primeiro início continua válida na mesma base. O acesso usa os perfis descritos acima.
