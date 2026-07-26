# Reef Quote Builder

Internal quoting tool for Reef Cleaning — Netlify frontend + Supabase storage via Netlify Functions.

## Project location

`C:\Users\hdhto\reef-quote-builder`

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run the migration in `supabase/migrations/20250725000000_initial.sql`.
3. Copy **Project URL** and **service_role** key (Settings → API).  
   The service role key stays **server-side only** (Netlify env).

### 2. Netlify

1. Push this folder to a Git repo (GitHub/GitLab).
2. **Add new site** → Import repo.
3. Build settings (from `netlify.toml`):
   - Build command: `node scripts/write-config.js`
   - Publish directory: `.`
4. **Environment variables** (Site settings → Environment):

| Variable | Value |
|----------|--------|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role secret (not anon) |

5. Deploy. Functions live at `/.netlify/functions/quotes` and `/.netlify/functions/pricing`.

### 3. Local dev

```bash
cd reef-quote-builder
npm install
# Set env vars (PowerShell example):
$env:SUPABASE_URL="https://xxxx.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
npx netlify dev
```

Open the URL Netlify prints (usually `http://localhost:8888`).

Without Supabase env vars, the UI still works; quotes and pricing fall back to **localStorage** only.

## Thumbtack auto-fill behavior

**Fill in what you can** only turns on extras when the pasted customer message clearly asks for them:

- **No pets** / **no dogs** / **pet-free** → pets extra stays **off** (avoids +$15 mistakes).
- Affirmative phrases like **pets in home**, **have pets**, or **with dogs** → pets extra **on**.
- Other extras use stricter patterns (e.g. window cleaning, inside oven) and ignore negated phrases.

Parsing resets scope fields (beds, service, extras, etc.) but keeps customer name/contact fields you already typed.

## Editing pricing

Use the gear icon → **Pricing engine**. Changes auto-save to Supabase (and local cache) after you pause typing.

## Security note

Quotes are read/written through Netlify Functions using the service role. Do not put the service role key in the browser or commit it to git. For a public URL, consider adding Netlify password protection or Supabase Auth later.
