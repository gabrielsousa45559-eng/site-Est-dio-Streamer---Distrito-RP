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

## Painéis autenticados

- Login OAuth do Discord e avatar/nome do perfil conectado.
- Painel pessoal com nível e categoria, metas semanal/mensal, progresso de horas aprovadas, posição nos rankings, histórico de lives e métricas, comprovantes, ausências e vouchers.
- Área staff protegida por `DISCORD_STAFF_ROLE_IDS`, com filtros por Level 1–4, metas individuais, métricas pendentes e edição de nível/situação do cadastro.
- Os dados privados passam pelo bot com bearer token; o site não acessa diretamente o Supabase.
