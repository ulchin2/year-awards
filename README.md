# Year Awards 🏆

Uma premiação personalizada entre amigos, inspirada no Oscar: crie a cerimônia
do seu grupo, invente categorias ("maior emocionado do ano", "maior sumido do
grupo", "NPC do grupo"…), indique os amigos, vote em segredo e revele os
vencedores um envelope de cada vez, com confete.

**▶ Demo ao vivo:** https://year-awards.onrender.com
_(plano gratuito: se ninguém acessou nos últimos minutos, o primeiro
carregamento pode levar uns 30 segundos pra acordar)_

![Cerimônia do Year Awards revelando o vencedor](docs/screenshots/ceremony.png)

## Screenshots

| Dashboard | Categorias e votação |
| --- | --- |
| ![Dashboard com votações abertas](docs/screenshots/dashboard.png) | ![Categoria com indicados e voto](docs/screenshots/award-voting.png) |

| Cerimônia | No celular |
| --- | --- |
| ![Revelação do vencedor na cerimônia](docs/screenshots/ceremony.png) | ![Votação no celular](docs/screenshots/mobile.png) |

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS (mobile-first, tema
  escuro com dourado)
- **Backend:** Node.js + TypeScript + Express + Zod
- **Banco:** PostgreSQL + Prisma
- **Auth:** e-mail/senha (bcrypt, mínimo 8 caracteres) com sessão JWT em
  cookie `httpOnly`; `JWT_SECRET` obrigatório (em produção, aleatório com
  32+ caracteres, senão o servidor não sobe), rate limit em login/cadastro/
  convite e headers de segurança via helmet

## Como rodar

Pré-requisitos: Node.js 20+ e Docker (para o Postgres).

```bash
# 1. Banco de dados
docker compose up -d

# 2. Backend (terminal 1)
cd backend
cp .env.example .env   # ajuste o JWT_SECRET
npm install
npx prisma migrate dev --name init
npm run dev            # API em http://localhost:3333

# 3. Frontend (terminal 2)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Sem Docker? Aponte `DATABASE_URL` no `backend/.env` para qualquer PostgreSQL
(local ou hospedado) e rode os mesmos comandos.

## Deploy no Render (grátis)

O repo já vem com `render.yaml` (Blueprint): um web service que serve a API e
o frontend buildado na mesma origem, mais um PostgreSQL. O `JWT_SECRET` é
gerado pelo Render e as migrations rodam na subida (`prisma migrate deploy`).

1. Crie uma conta em [render.com](https://render.com) e conecte seu GitHub.
2. No dashboard: **New > Blueprint**.
3. Selecione o repositório `year-awards` e confirme (**Apply**).
4. Aguarde o build e o primeiro deploy. A URL pública aparece no serviço
   `year-awards` (algo como `https://year-awards.onrender.com`).

Limites do plano grátis (aproximado, confira no Render): o web service dorme
após ~15 minutos sem acesso e a primeira visita depois disso demora ~30-60s
para acordar. O PostgreSQL grátis tem tamanho limitado (~1 GB) e expira após
um período (historicamente ~30-90 dias), então faça backup ou migre para um
plano pago antes de guardar dados que importam.

## O que funciona no MVP

- Cadastro, login, logout e perfil (nome, apelido, foto por URL)
- Criar premiação pública ou privada; criador vira administrador
- Convite por código e link (`/join/CODIGO`), convites temporários com
  expiração e limite de usos; admin pode trocar o código para revogar os
  links já compartilhados
- Participantes: lista, remoção pelo admin, quem já votou (sem revelar o voto)
- Categorias: participante sugere, admin aprova/edita (nome, descrição,
  foto e limite)/exclui, abre/fecha indicações, limite de indicados
- Indicações: membros do grupo, nomes personalizados se o admin habilitar,
  foto opcional do indicado por upload ou URL (sem foto, usa a do perfil),
  sem duplicar, sem fila de aprovação (qualquer membro indica)
- Votação: aberta por padrão, um voto por categoria (constraint no banco),
  troca de voto enquanto aberta, admin encerra manualmente ou define um
  prazo (na criação ou no painel) e ela fecha sozinha, progresso de participação
- Resultados: vencedor, votos e percentual, 2º/3º colocados, empates sinalizados;
  ocultos até encerrar se a configuração estiver ligada
- Cerimônia: palco para projetor em tela cheia, uma categoria por vez,
  indicados apresentados um a um em tela cheia, envelope animado,
  foto grande do vencedor,
  confete e fanfarra; espaço/clique avança (compatível com passador)
- Dashboard: minhas premiações, votações abertas, pendências do admin,
  premiações públicas

Regras de permissão (ADMIN / PARTICIPANT / visitante) são verificadas no
backend. Votos individuais nunca são expostos pela API: só agregados e a lista
de quem já votou.

## Testes e build

```bash
cd backend && npm test        # regras de negócio (ranking, empates, permissões)
cd backend && npm run build   # typecheck + compilação
cd frontend && npm run build  # typecheck + build de produção
```

## Estrutura

```
year-awards/
├── backend/
│   ├── prisma/schema.prisma   # User, Award, AwardMember, Category, Nominee,
│   │                          # Vote, Invitation, AwardSettings
│   └── src/
│       ├── domain/rules.ts    # regras puras testáveis
│       ├── middleware/auth.ts # sessão e papéis
│       └── routes/            # auth + awards (categorias, indicações, votos)
├── frontend/
│   └── src/
│       ├── pages/             # Dashboard, AwardDetail, Ceremony, Auth, Profile, Join
│       └── i18n/locales/      # traduções: pt-BR.json, en.json (adicione a sua!)
└── docker-compose.yml         # PostgreSQL local
```

## Traduções / Translations

O app fala português (pt-BR) e inglês, com seletor de idioma no topo, e
aceita traduções da comunidade: cada idioma é um arquivo JSON em
`frontend/src/i18n/locales/`. Quer ver o Year Awards no seu idioma?
O passo a passo está em [docs/translations.md](docs/translations.md) —
copiar o `pt-BR.json`, traduzir os valores, registrar o idioma e abrir um PR.

The app speaks Portuguese (pt-BR) and English, with a language switcher in
the header, and welcomes community translations: each language is one JSON
file in `frontend/src/i18n/locales/`. See
[docs/translations.md](docs/translations.md) to add yours.

## Roadmap

Histórico de vencedores, estatísticas por participante, ranking de quem mais
ganhou, premiações anuais recorrentes, categorias sugeridas por IA,
retrospectivas e compartilhamento de resultados em imagem.
