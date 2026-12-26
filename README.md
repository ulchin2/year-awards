# Year Awards 🏆

Uma premiação personalizada entre amigos, inspirada no Oscar: crie a cerimônia
do seu grupo, invente categorias ("maior emocionado do ano", "maior sumido do
grupo", "NPC do grupo"…), indique os amigos, vote em segredo e revele os
vencedores um envelope de cada vez, com confete.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS (mobile-first, tema
  escuro com dourado)
- **Backend:** Node.js + TypeScript + Express + Zod
- **Banco:** PostgreSQL + Prisma
- **Auth:** e-mail/senha (bcrypt) com sessão JWT em cookie `httpOnly`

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

## O que funciona no MVP

- Cadastro, login, logout e perfil (nome, apelido, foto por URL)
- Criar premiação pública ou privada; criador vira administrador
- Convite por código e link (`/join/CODIGO`), convites temporários com
  expiração e limite de usos
- Participantes: lista, remoção pelo admin, quem já votou (sem revelar o voto)
- Categorias: participante sugere, admin aprova/edita/exclui, abre/fecha
  indicações, limite de indicados
- Indicações: membros do grupo, nomes personalizados se o admin habilitar,
  sem duplicar, apoio a indicação existente, aprovação/rejeição pelo admin
- Votação: um voto por categoria (constraint no banco), troca de voto enquanto
  aberta, admin abre/encerra, progresso de participação
- Resultados: vencedor, votos e percentual, 2º/3º colocados, empates sinalizados;
  ocultos até encerrar se a configuração estiver ligada
- Cerimônia: revelação categoria a categoria com cards e confete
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
│   │                          # NominationSupport, Vote, Invitation, AwardSettings
│   └── src/
│       ├── domain/rules.ts    # regras puras testáveis
│       ├── middleware/auth.ts # sessão e papéis
│       └── routes/            # auth + awards (categorias, indicações, votos)
├── frontend/
│   └── src/pages/             # Dashboard, AwardDetail, Ceremony, Auth, Profile, Join
└── docker-compose.yml         # PostgreSQL local
```

## Roadmap

Histórico de vencedores, estatísticas por participante, ranking de quem mais
ganhou, premiações anuais recorrentes, categorias sugeridas por IA,
retrospectivas e compartilhamento de resultados em imagem.
