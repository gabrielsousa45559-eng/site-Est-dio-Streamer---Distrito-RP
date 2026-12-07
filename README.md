# Site Distrito RP — Estúdio Streamer

Aplicação Next.js separada do bot, com páginas públicas, login Discord, área de criador e visão inicial da equipe. O site consulta os dados pelo endpoint REST privado do bot. Não coloque credenciais de MySQL no projeto web.

## Desenvolvimento local

1. Nesta pasta, copie `.env.example` para `.env.local` e preencha as variáveis.
2. Em `bot/.env`, configure `BOT_ONLY_MODE=false` e uma `API_BEARER_TOKEN` longa.
3. Em `.env.local`, use `BOT_API_URL=http://localhost:3000` e o mesmo valor de `API_BEARER_TOKEN` em `BOT_API_TOKEN`.
4. Cadastre no Developer Portal do Discord o redirect `http://localhost:3001/api/auth/callback/discord`.
5. Rode `START.bat` ou, dentro desta pasta, `npm install` e `npm run dev -- --port 3001`.

O site não conseguirá consultar dados até o MySQL estar configurado, as migrações aplicadas e o bot/API ligados. O endpoint da API aceita apenas requests do servidor com bearer token.

## Publicação na Shard Cloud

O arquivo `.shardcloud` define o repositório como uma aplicação Next.js de produção, com build seguido do start na porta 80, conforme a exigência do proxy Shard Cloud. Conecte este repositório e a branch `main` na área Deploys; novos pushes podem disparar o redeploy automático. Configure os valores do `.env.example` como variáveis de ambiente no painel da hospedagem.

## Escopo inicial

- Página pública de transmissões e ranking mensal alimentada pela API.
- Login OAuth do Discord e verificação de cargo staff no servidor configurado.
- Área inicial do criador, visão de relatórios da equipe e página de requisitos/níveis.
- Interface de indisponibilidade explícita quando o banco/API ainda não estiverem prontos.

Os próximos módulos funcionais a integrar são filas de candidatura/métricas/solicitações, histórico detalhado, exportação e CRUD de ausências/vouchers. Esses recursos exigem novos endpoints na API do bot e regras de permissão por cargo.
