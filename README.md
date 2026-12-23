# A Silent Machine

Sistema de fichas da mesa de RPG A Silent Machine: cada jogador edita a própria ficha, e o mestre acompanha a mesa inteira ao vivo.

Stack: Next.js 16 (App Router) + TypeScript, Tailwind CSS 4 + shadcn/ui, Supabase (Postgres, RLS, Auth, Storage, Realtime) e Vercel.

## Rodando localmente

1. `npm install`
2. Copie `.env.example` para `.env.local` e preencha com a URL, a publishable key e a secret key do Supabase (a secret key fica só no servidor: é com ela que o mestre cria o acesso de um jogador). O login é por usuário e senha, sem e-mail: no Supabase, deixe o "Confirm email" desligado (Authentication → Sign In / Providers → Email).
3. `npm run dev` e abra http://localhost:3000
