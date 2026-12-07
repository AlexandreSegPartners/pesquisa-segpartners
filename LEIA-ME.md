# Pesquisa de Satisfação do Grupo SegPartners

Código da versão publicada, com o formulário de 16 perguntas, acesso por link de convite e painel protegido por senha. O painel reúne filtros, notas, NPS, comentários e exportação CSV.

## Onde editar

| Arquivo | Conteúdo |
| --- | --- |
| `app/survey.ts` | Perguntas, escalas, alternativas e validação das respostas |
| `app/survey-form.tsx` | Etapas e campos do formulário |
| `app/painel/dashboard.tsx` | Indicadores, filtros, comentários e exportação CSV |
| `app/api/respostas/route.ts` | Gravação e leitura das respostas |
| `public/logo.jpeg` | Logo do Grupo SegPartners |
| `app/globals.css` | Estilos do formulário e do painel |
| `drizzle/0000_responses.sql` | Criação da tabela de respostas no Cloudflare D1 |

## Executar em seu computador

Use Node.js 22.13 ou superior. Abra um terminal na pasta do projeto e execute:

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_responses.sql
```

Gere um convite e uma senha exclusivos para teste local. Execute o comando abaixo uma vez. Ele cria o arquivo `.dev.vars` e exibe o link de teste e a senha.

```sh
node -e "const c=require('node:crypto');const f=require('node:fs');const invite=c.randomBytes(24).toString('hex');const password=c.randomBytes(16).toString('base64url');const hash=x=>c.createHash('sha256').update(x).digest('hex');f.writeFileSync('.dev.vars','SURVEY_INVITE_SHA256='+hash(invite)+'\nPANEL_PASSWORD_SHA256='+hash(password)+'\n',{flag:'wx'});console.log('Formulário: http://127.0.0.1:8787/#convite='+invite);console.log('Painel: http://127.0.0.1:8787/painel');console.log('Senha do painel: '+password)"
```

Inicie a aplicação:

```sh
npm start -- --port 8787 --env-file .dev.vars
```

O teste usa um banco local vazio. Para hospedar uma cópia, configure um Cloudflare Worker com a vinculação D1 chamada `DB`, aplique a migração e defina os segredos `SURVEY_INVITE_SHA256` e `PANEL_PASSWORD_SHA256` no ambiente de hospedagem. Use credenciais próprias para cada ambiente. O pacote inclui somente os arquivos-fonte e o esquema, por isso as respostas e as credenciais da pesquisa publicada ficam fora do ZIP.
