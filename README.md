# Netflix Tournament — eSports Gaming Platform

Dark-themed Free Fire & PUBG Mobile tournament platform with Easypaisa/JazzCash cashier flows, Firebase + Supabase persistence, strict RS 0 starting balance, and a passcode-protected admin suite.

## GitHub Setup & Deployment

### 1. Connect & Push to GitHub
Use the **GitHub** button in AI Studio to link this project to your GitHub repository and push changes.

### 2. Add Repository Secrets
In your GitHub repository, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
- `VITE_SUPABASE_URL` — your Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — your Supabase anon public key
- `GEMINI_API_KEY` — only needed if deploying the Node/Express Video Studio backend

Never commit `.env` files or private keys to GitHub.

### 3. Automated CI & GitHub Pages Deploy
This repository includes:
- `.github/workflows/ci.yml` — runs `npm run lint` (`tsc --noEmit`) and `npm run build` on every push and pull request.
- `.github/workflows/deploy-pages.yml` — builds and deploys the frontend bundle to **GitHub Pages**.

To enable GitHub Pages:
1. Open your repository **Settings → Pages**.
2. Set **Source** to **GitHub Actions** (do **not** choose "Deploy from a branch", because the raw `main` branch serves uncompiled TypeScript and shows a blank white page).
3. Push to `main` (or trigger **Actions → Deploy Frontend to GitHub Pages → Run workflow**).

> Note: GitHub Pages hosts the static frontend only. If you want the `/api/generate-video` Express backend running too, deploy the repo to a Node.js host (such as Cloud Run, Render, or Railway) with `NODE_ENV=production`, build command `npm run build`, and start command `npm start`.

### 4. Database Setup
- **Supabase**: Run the SQL schema from `src/lib/supabaseSchema.ts` (or copy it from the admin panel's Supabase tab) inside your Supabase SQL Editor.
- **Firebase**: Review and tighten `firestore.rules` before sharing your app broadly with real users.
