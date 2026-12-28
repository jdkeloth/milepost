# GEMINI.md — Engineering & Maintenance Guide for Milepost (Chee Loong App Studios)

This repository powers **Milepost** — the global travel rewards, credit cards, and miles ledger hosted on **Cloudflare Workers + D1 + Workers AI** and backed by **Supabase Auth & Postgres RLS**:
- **Live Web App:** `https://milepost.clappstudio.workers.dev`
- **Dedicated Creator Login & Command Hub:** `https://milepost.clappstudio.workers.dev/creator`
- **Public Help Center (No Account Needed):** `https://milepost.clappstudio.workers.dev/sg/help`
- **Supabase Project Ref:** `iwtnjpcoyciqoultrwrt` (`Chee Loong Justyn co.`)

## 1. Automated AI / Antigravity Single-Switch Maintenance Protocol

Whenever **Antigravity** or **Google AI** performs a breaking upgrade, migration, or major deployment on Milepost, flip the single global Maintenance Switch in `public.milepost_app_settings` before deploying so public visitors see a calm *"We Will Be Right Back"* notice while **only verified Creators** (`public.milepost_admins`) can discreetly sign in (via `/creator`, clicking the Chee Loong App Studios footer logo on the maintenance screen, or pressing `Shift + C`):

```sql
-- 1. Enable Maintenance Lock before updating:
UPDATE public.milepost_app_settings
SET maintenance_enabled = true,
    maintenance_source = 'antigravity', -- or 'google_ai'
    maintenance_title = 'We Will Be Right Back',
    maintenance_message = 'Milepost is receiving an upgrade to bring you new cards and improvements. Thank you for your patience!',
    updated_at = now()
WHERE id = 'global';

-- 2. Disable Maintenance Lock once deployed & verified:
UPDATE public.milepost_app_settings
SET maintenance_enabled = false,
    updated_at = now()
WHERE id = 'global';
```

## 2. Hard Engineering Rules

1. **Official Bank & Brand Logos Only:** Keep authentic unaltered corporate logos in `public/brands/` (`uob.svg`, `dbs.svg`, `posb.svg`, `amex.svg`, etc.) and map new brands in `src/web/lib/brandLogos.ts`.
2. **Chee Loong App Studios Footer Credit:** Keep `/chee-loong-logo.png` placed right before `Chee Loong App Studios` in the bottom-right footer (never re-add internal sandbox/infrastructure footers).
3. **Zero Raw OS Emojis:** Use bespoke architectural SVGs (`BrandMark.tsx`, `HolidayThemes.tsx`, `lucide-react`).
4. **Strict Supabase Security:** Never expose `service_role` keys; keep RLS enabled on every `public.milepost_*` table using `private.is_milepost_admin()` for admin rules.
5. **Verify Before Deploying:** Run `npm run typecheck && ./node_modules/.bin/cf build`.
