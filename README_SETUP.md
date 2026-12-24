# ATNewslo — Setup & Go-Live Guide (Plain English)

**Project Folder:** `D:\GenZvani\app`
**Target:** Markapur District (21 Mandals, 2 Divisions, 4 Constituencies) → Andhra Pradesh & Telangana

## 1. Run on Your Windows Laptop (2 Minutes)
Open PowerShell inside `D:\GenZvani\app`:
```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```
Open **http://localhost:3000** in Chrome!
* **Consumer App (PWA):** `/`
* **Login UI:** `/login`
* **Citizen Reporter Portal (Voice-to-Text + GPS + Press Card):** `/reporter`
* **3-Level Editorial CMS & AI Draft Desk:** `/admin`
* **Legal / Compliance Pages:** `/privacy`, `/terms`, `/editorial-policy`, `/grievance`, `/delete-account`

## 2. Connect Your Supabase Database (Project: `nmnybpwgwkhdtoolmuxc`)
1. Open your Supabase Dashboard → **SQL Editor** → **New Query**.
2. Open `D:\GenZvani\app\supabase\migrations\001_schema_and_seed.sql`, copy everything, paste into SQL Editor, and click **Run**.
3. Go to **Project Settings → API** and copy your `anon public` key and `service_role` key privately into **`.env.local`** *(never share keys in chat!)*.

## 3. Add Cloudflare R2 & Gemini API Keys (Privately in `.env.local`)
1. **Google AI Studio (`aistudio.google.com`):** Create API key → paste into `GEMINI_API_KEY`.
2. **Cloudflare R2 (`dash.cloudflare.com`):** Create bucket `genzvaani-media` → generate R2 API token → paste into `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. Enable public `.r2.dev` URL → paste into `NEXT_PUBLIC_R2_PUBLIC_URL`.
3. Generate any long random password for `CRON_SECRET`.

## 4. Push to GitHub (`vaanigenz`) & Deploy Live (₹0 Free!)
```powershell
git init
git add .
git commit -m "Initial ATNewslo v1 launch"
git branch -M main
git remote add origin https://github.com/vaanigenz/atnewslo.git
git push -u origin main
```
*(Because `.env.local` is in `.gitignore`, your secret keys will NOT upload to GitHub.)*
Then connect `vaanigenz/atnewslo` to **Cloudflare Pages** (or Vercel) and paste your `.env.local` variables into the dashboard **Environment Variables**.

## 5. Free-Tier 20K MAU Survival Checklist
* Schedule a free daily ping (e.g., cron-job.org) to `GET https://your-domain/api/cron/ingest-news` with header `Authorization: Bearer <CRON_SECRET>` so **Supabase Free** never pauses after 7 idle days.
* Keep `/api/weather` & future `/api/cricket` cached at Cloudflare edge (`s-maxage`).
* Keep **L2 + L3 human approval mandatory** on every Politics, Crime, Health, or Sensitive story!
