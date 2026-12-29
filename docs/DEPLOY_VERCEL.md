# Guia de Publicação na Vercel — Cardverse

Como o Cardverse usa Next.js + Supabase + Discord OAuth, siga estes passos para publicar gratuitamente na **Vercel**:

## 1. Subir o código no GitHub
1. Crie um repositório privado ou público no GitHub (ex: `cardverse`).
2. Na pasta `C:\Users\kpnc\.gemini\antigravity\scratch\cardverse`, envie o projeto para o repositório (o arquivo `.env.local` já está ignorado no `.gitignore` e **não** deve ser enviado).

## 2. Importar na Vercel
1. Acesse [vercel.com](https://vercel.com) e clique em **Add New → Project**.
2. Selecione o repositório `cardverse`.
3. Em **Environment Variables**, adicione exatamente as mesmas 4 variáveis do seu `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_DISCORD_IDS`
4. Clique em **Deploy**.

## 3. Atualizar URLs de Redirect após o Deploy
Quando a Vercel gerar o domínio (ex: `https://cardverse-seuuser.vercel.app`):
1. No **Supabase** → **Authentication** → **URL Configuration**:
   - **Site URL**: `https://cardverse-seuuser.vercel.app`
   - **Redirect URLs**: adicione `https://cardverse-seuuser.vercel.app/auth/callback`
2. No **Discord Developer Portal** → **OAuth2** → **Redirects**:
   - Mantenha a URL do Supabase (`https://tluoskhwrsauiqydxxuz.supabase.co/auth/v1/callback`).
