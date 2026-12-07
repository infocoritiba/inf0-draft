# INFO DRAFT — Hospedagem externa (com banco de dados, login e save por usuário)

Pacote pronto para hospedar o INFO DRAFT em outro site, **com login de verdade e progresso salvo no servidor** — diferente da versão com link do Muse, que perdia o progresso ao recarregar a página.

## O que está neste pacote

- **O jogo completo, idêntico ao original:** seletor de modos (INFO DRAFT e MODO INFO), Draft com 11 rodadas e pacotes de 5 jogadores, formações 4-3-3 / 4-4-2 / 4-2-3-1 / 3-5-2, Copa em 3 níveis (Copa do Brasil, Sul-Americana, Libertadores) e Modo Carreira com as 12 abas (Visão geral, Elenco, Táticas, Calendário, Competições, Mercado, Finanças, Diretoria, Base, Notícias, Estatísticas, Histórico).
- **Login por conta:** cada torcedor cria usuário + senha (a senha é guardada só como hash com sal, nunca em texto puro) e entra com JWT. O save fica no banco, separado por usuário — dá para sair, trocar de celular e continuar de onde parou. Ranking e histórico inclusos.
- **Banco de dados:** Postgres (Supabase, plano gratuito) em produção, SQLite local para testar sem conta nenhuma.
- **Visual:** verde neon estilo FIFA, adaptado para celular.

## Estrutura

```
info-draft-hosting/
├── README.md                 ← este arquivo
├── package.json
├── .env.example              ← copie para .env e preencha
├── vercel.json / render.yaml / Dockerfile
├── db/
│   ├── schema.sql            ← Postgres (Supabase)
│   ├── schema.sqlite.sql     ← SQLite local
│   └── migrate.js            ← aplica o schema (npm run migrate)
├── data/
│   ├── players.json          ← banco histórico (seed)
│   ├── squad2026.json        ← elenco 2026 (seed)
│   ├── market.json           ← mercado mundial (seed)
│   └── clubs.json            ← clubes das competições
├── server/
│   ├── server.js             ← API + auth + jogo (Express)
│   └── db.js                 ← Postgres ou SQLite
├── public/
│   ├── index.html / styles.css / app.js   ← o jogo (frontend)
└── scripts/
    ├── seed.js               ← mostra os dados carregados
    └── smoke-test.js         ← teste de login, isolamento e persistência
```

## O que o Miguel precisa criar (contas gratuitas)

1. **GitHub** (grátis) — para guardar o código e ligar na hospedagem. Se não tiver, crie em https://github.com.
2. **Supabase** (grátis) — o banco de dados. Crie o projeto em https://supabase.com, vá em **Settings → Database → Connection string** e copie a string (modo *Session*). É só ela que vai para a variável `DATABASE_URL`.
3. **Render** (grátis) — onde o servidor + site vão rodar. Crie a conta em https://render.com e conecte o GitHub. O arquivo `render.yaml` já deixa tudo configurado.
4. **Nada de cartão** nos planos gratuitos acima. O plano gratuito do Render "dorme" após inatividade (o primeiro acesso pode demorar ~30 s para acordar) — é normal.

Variáveis de ambiente que você vai preencher no Render:
- `DATABASE_URL` = a connection string do Supabase
- `JWT_SECRET` = uma senha longa e aleatória (o Render pode gerar sozinho, pelo `render.yaml`)

## Como publicar — passo a passo

### 1. Testar no seu computador (opcional, mas recomendado)
```bash
cd info-draft-hosting
npm install
npm test        # sobe o servidor, cria 2 usuários, testa isolamento e persistência
npm start       # abre em http://localhost:3000
```
Sem `DATABASE_URL`, ele usa SQLite local (`data/app.db`). Nenhuma conta é necessária para testar.

### 2. Subir o código para o GitHub
```bash
git init
git add .
git commit -m "INFO DRAFT — hospedagem externa"
# crie um repositório vazio no GitHub e siga as instruções dele para dar push
```

### 3. Criar o banco no Supabase
1. Novo projeto (região mais perto: *South America (São Paulo)*, se aparecer).
2. **Settings → Database → Connection string** → copie (troque `[YOUR-PASSWORD]` pela senha do banco que você definiu).
3. Rode o schema uma vez (no seu computador, com a string no `.env`):
```bash
cp .env.example .env   # edite e cole o DATABASE_URL
npm run migrate
```

### 4. Publicar no Render
1. **New → Web Service** → escolha o repositório do GitHub.
2. Build: `npm install` · Start: `npm start` (o `render.yaml` já preenche isso se você usar *Blueprint*).
3. Em **Environment**, adicione `DATABASE_URL` (a do Supabase) e `JWT_SECRET` (gere uma aleatória).
4. Clique em **Deploy**. Quando terminar, o Render mostra o endereço, ex.: `https://info-draft.onrender.com`.
5. Abra o endereço, crie sua conta e jogue. **Esse é o link para mandar para a torcida.**

### Alternativa (Vercel + Supabase)
Dá para hospedar o frontend na Vercel (`vercel.json` incluso) e o backend no Render, mas o caminho do Render sozinho (passo 4) é mais simples porque o servidor já serve o frontend junto. Use a Vercel só se preferir separar os dois.

## Limitações honestas (leia antes de divulgar)

- **Banco de jogadores é um seed, não os 1.192 completos.** O pacote traz 54 jogadores históricos verificados (incluindo os 10 overalls calibrados por você: Alex 96, Dirceu Krüger 95, Jairo 94, Duílio 94, Aladim 92, Zé Roberto 92, Tostão 90, Pachequinho 89, Keirrison 89 e Lela 89), 6 jogadores confirmados do elenco 2026 e 79 jogadores no mercado. Os arquivos `data/players.json`, `data/squad2026.json` e `data/market.json` têm o formato exato e a meta (151 / 33 / 1.192) — basta completar com os elencos 2025/26 e o jogo lê tudo automaticamente, sem mudar código. **Não inventei jogadores nem passagens**; overalls e valores sem fonte pública estão marcados como estimativas.
- **O save NÃO usa localStorage.** Todo progresso (campanhas do Draft e carreiras) vai para o banco via API. O navegador guarda só o token da sessão.
- **Plano gratuito do Render dorme** quando ninguém usa — o primeiro acesso do dia pode demorar. Se o jogo crescer, vale subir para um plano pago.
- **O jogo não é o app do Muse.** O progresso salvo no Muse (sua conta "Professor mig", campanhas antigas) **não migra automaticamente** para cá — é um site novo, cada torcedor começa criando sua conta.
