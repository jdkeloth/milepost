# Milepost — Universal Miles, Cards & Travel Points Ledger

Built by **Chee Loong App Studios**.

Milepost is a global, editorial-grade travel rewards web app for tracking credit card miles, airline frequent flyer programs, flexible bank points, hotel loyalty programs, and everyday retail points — from **Singapore's UOB KrisFlyer & DBS yuu Card** to **Australia's Everyday Rewards, Flybuys, Qantas & Velocity cards**, plus the US, UK, Hong Kong, Japan, Canada, Malaysia, Europe, UAE, and India.

- **Live Web App**: [https://milepost.clappstudio.workers.dev](https://milepost.clappstudio.workers.dev)
- **Edge Hosting & AI**: Cloudflare Workers + Workers Static Assets + Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)
- **Accounts, Sync & Live Catalog**: Supabase Auth (Email + Password, Magic Link, Password Reset, Google Sign-In) + Supabase Postgres with per-user Row Level Security (`milepost_*` tables)

## Key Highlights

- **58 Global Cards & 33 Loyalty Brands with Visual Artwork**: Every credit card and loyalty brand renders visually on the page with custom metallic card art and brand emblems — including Singapore (DBS yuu, UOB KrisFlyer, Citi PremierMiles, HSBC Revolution, OCBC 90°N, Amex KrisFlyer Ascend, etc.), Australia (Woolworths Everyday Rewards, Coles Rewards / Flybuys Mastercard, Qantas Premier Platinum, Amex Qantas Ultimate, ANZ FF Black, CommBank Ultimate Awards, Westpac Altitude Velocity Black, NAB Qantas Signature, Amex Explorer), US, UK, HK, JP, CA, MY, EU, AE, and IN.
- **Dedicated Multi-Page Navigation**: Every card, brand, ledger purchase, redemption goal, About, and Privacy page has its own clean URL (`/{country}/card/{slug}`, `/{country}/brand/{slug}`, `/{country}/entry/{id}`, `/{country}/goal/{id}`, `/{country}/about`, `/{country}/privacy`) with animated top-bar transitions.
- **Country Sub-Links & 11 Languages**: Automatic edge country routing (`/sg`, `/au`, `/us`, `/uk`, `/hk`, `/jp`, `/ca`, `/my`, `/eu`, `/ae`, `/in`, `/global`) with local language support (e.g. `/sg` supports English, 中文, Bahasa Melayu, and தமிழ்; `/ae` supports RTL العربية).
- **Designed Non-Emoji Holiday Themes & Creator Studio**: Custom architectural SVG holiday motifs per country, controlled globally by the creator account (`milepost_admins`) alongside live catalog publishing for new or updated cards.
- **Dedicated Creator Login & Command Hub (`/creator`)**: Private studio portal for Maintenance Mode & single-switch AI/Antigravity Update Lock, Google Ads & GA4 Tag Hub + UTM builder, live Cloudflare D1 WebApp Visit analytics, App Store linkages, Administrator User Management, Help Ticket inbox, Holiday Theme global controls, and Live Card Catalog publishing.
- **Public Help Center (`/help`)**: Searchable beginner guides, platform links, and direct support messaging open to all users with or without an account.
- **Milepost AI Assistant**: Built-in floating AI guide that explains card rules, rounding blocks, portal stacking, and optimal card picks in plain language.

## AI / Antigravity Single-Switch Maintenance Mode

When Antigravity or Google AI updates Milepost, public access can be paused with a single switch while keeping discreet Creator access live (`/creator`, clicking the Chee Loong App Studios logo on the maintenance screen, or pressing `Shift + C`):

```sql
-- Enable Maintenance Lock during Antigravity / Google AI updates
UPDATE public.milepost_app_settings
SET maintenance_enabled = true,
    maintenance_source = 'antigravity',
    maintenance_title = 'We Will Be Right Back',
    maintenance_message = 'Milepost is receiving an upgrade. We will be back shortly!'
WHERE id = 'global';

-- Restore Public Access
UPDATE public.milepost_app_settings
SET maintenance_enabled = false
WHERE id = 'global';
```

## Supabase Auth Setup (Brevo SMTP + Google Sign-In)

1. **Redirect URLs** (*Supabase Dashboard → Authentication → URL Configuration*):
   - **Site URL**: `https://milepost.clappstudio.workers.dev`
   - **Additional Redirect URLs**: `https://milepost.clappstudio.workers.dev/**` and `http://localhost:5173/**`
2. **Brevo Free SMTP (300 emails/day, no domain required)** (*Supabase Dashboard → Project Settings → Authentication → SMTP Settings*):
   - Host: `smtp-relay.brevo.com` · Port: `587`
   - Username: your Brevo login email · Password: your Brevo SMTP key (`xsmtpsib-...`)
   - Sender Email: your verified Brevo sender email · Sender Name: `Milepost`
3. **Google Sign-In** (*Supabase Dashboard → Authentication → Providers → Google*):
   - Authorized Redirect URI in Google Cloud Console: `https://iwtnjpcoyciqoultrwrt.supabase.co/auth/v1/callback`
   - Paste your Google OAuth Client ID and Client Secret into Supabase and toggle Google **On**.

## Local Development & Deployment

```bash
npm install
npm run typecheck
npm run dev
npm run build
npm run deploy
```
