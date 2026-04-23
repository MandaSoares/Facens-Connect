# FACENS Connect

Plataforma acadêmica para gestão e descoberta de eventos da FACENS, com experiência Web e Mobile, inscrição de alunos, administração de eventos e integração com Supabase.

## Visão geral

O projeto está organizado em duas aplicações:

- Web Admin + Web Experience (React + Vite)
- Mobile App (Expo + React Native)

Além disso, a pasta Supabase concentra migrations, funções SQL e políticas de segurança (RLS).

## Principais funcionalidades

- Catálogo de eventos com destaque por categoria
- Inscrição de alunos em eventos
- Gestão administrativa de eventos
- Indicador de evento esgotado quando não há vagas
- Visualização de inscritos para administradores
- Preferências e notificações de evento
- Integração com autenticação e banco no Supabase

## Stack técnica

### Web

- React 18
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Supabase JS

### Mobile

- Expo Router
- React Native
- TypeScript
- Supabase JS

### Backend (BaaS)

- Supabase (Auth, Postgres, Storage, RLS)
- SQL migrations versionadas em supabase/migrations

## Estrutura do repositório

~~~text
facens-connect/
├─ src/                       # aplicação web
├─ facens-connect-mobile/     # aplicação mobile (Expo)
├─ supabase/
│  ├─ migrations/             # migrations SQL
│  └─ functions/              # edge functions
├─ public/
└─ README.md
~~~

## Pré-requisitos

- Node.js 20+
- npm 10+
- Conta e projeto Supabase
- Expo Go (opcional, para teste mobile)

## Variáveis de ambiente

Crie os arquivos de ambiente necessários com as chaves do seu projeto Supabase.

### Web (raiz)

~~~env
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
~~~

### Mobile (facens-connect-mobile/.env)

~~~env
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
~~~

## Executando localmente

### 1) Web

~~~bash
npm install --include=dev --legacy-peer-deps
npm run dev
~~~

Depois, abra a URL informada no terminal (geralmente porta 8080+).

### 2) Mobile

~~~bash
cd facens-connect-mobile
npm install
npm run start
~~~

## Banco de dados e migrations

As alterações de banco estão em supabase/migrations.

Para aplicar no ambiente configurado:

~~~bash
npx supabase db push
~~~

Ou execute migrations específicas diretamente no SQL Editor do Supabase quando necessário.

## Qualidade e testes

### Web

~~~bash
npm run lint
npm run test
npm run build
~~~

### Mobile

~~~bash
cd facens-connect-mobile
npm run lint
~~~

## Publicação no GitHub

Se você ainda não inicializou o repositório Git localmente:

~~~bash
git init
git add .
git commit -m "feat: prepare FACENS Connect for publication"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPO.git
git push -u origin main
~~~

## Observações

- Arquivos temporários e locais foram removidos da raiz.
- O arquivo .gitignore foi reforçado para evitar commit de artefatos locais.
- Em caso de erro de dependências, utilize instalação com --legacy-peer-deps.

## Licença

Uso acadêmico e institucional FACENS.
