# ASHEN OS — Eclipse
A standalone Next.js creator portal. The existing ASHEN Analytics website and database tables are unchanged.

## Local preview
Install Node.js 20.9+.
```
npm ci
npm run dev
```
Open http://localhost:3000. Defaults are editable placeholders; the site does not invent follower counts or live status.

## Connect your real data
1. Your existing ashen-analytics Supabase project is already connected, and the ASHEN OS migration was applied successfully. Do not run the migration again. The SQL in supabase/ashen_os.sql is retained for reference or a fresh database. It creates separate os_* tables and an image bucket without modifying snapshots or content.
2. Go to Supabase Authentication > Users and create your own email/password user. Disable public signup if not needed for other apps. In SQL Editor run:
   ```sql
   insert into public.os_admins(user_id)
   select id from auth.users where email='YOUR_EMAIL'
   on conflict do nothing;
   ```
3. Copy .env.example to .env.local and optionally override NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. The connected project public URL and publishable key are already configured in lib/project-config.ts. Populate YOUTUBE_API_KEY with the existing Google Cloud key. Do not put secret keys in NEXT_PUBLIC variables. No service role key is required.
4. Confirm ANALYTICS_URL points at your existing public Analytics site (defaults to https://ashenanalytics.vercel.app). Its /api/stats endpoint supplies fallback videos and follower snapshots. No access to Instagram tokens is needed.
5. Restart the development server after editing environment variables. Log in at /admin. Add links, gear, Valorant details, project cards and images. Save each card. Only published cards appear publicly. Lower display order numbers appear first.
6. Deploy this folder as a **separate** Next.js project on Vercel. Import its repository, set the same environment variables, then deploy. Existing Analytics remains online. Do not commit .env.local.

## Live widget
YouTube's public uploads and live search API are cached for 15 minutes to conserve quota. The first page load queries the feed; the active page refreshes it every 15 minutes. Live status can lag; if an API fails or the key is not configured it shows unknown, never falsely claims offline. Depending on traffic, caching and deployment behavior, Google project quota can still be exhausted; monitor actual usage. If a video cannot be embedded, use its YouTube link.

## Security
The browser uses the public Supabase key. RLS allows published content to be read publicly and only explicitly authorized accounts to edit. All admin settings are public display data, so never store API keys/passwords in them. YOUTUBE_API_KEY stays server-side. The public image bucket hosts only images you intend visitors to see. Remove old uploaded images from Supabase Storage if necessary.

## Current placeholders
Athena Gaming, Armory Store, and ValoFPS URLs, current Valorant details, business email, Discord and other social links have not been supplied. Confirm the prefilled equipment before publication. The included portraits are taken from your Analytics ZIP. The visual design is original, with a CSS-rendered obsidian wallpaper; optional Phantom and Crimson themes are available.

## Test
```
npm run build
npm start
```
