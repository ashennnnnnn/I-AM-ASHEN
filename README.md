# ASHEN OS · Eclipse

This is the Next.js source for the I-AM-ASHEN repository. It keeps the existing Supabase data model and the YouTube feed route. The original Analytics project is separate.

## GitHub and Vercel

1. Unzip the package. Copy its contents into the checkout of I-AM-ASHEN, keeping all nested folders intact. Commit the resulting changes. If uploading through GitHub on desktop, drag the extracted folders and files together into the upload area. The project root should show app/, components/, lib/, public/, supabase/, package.json, package-lock.json and tsconfig.json alongside each other. Opening app/ should show page.tsx, layout.tsx, globals.css, api/ and admin/. Uploading only the ZIP file or the top-level loose files will fail.
2. In Vercel, use the directory containing both app/ and package.json as the Next.js Root Directory. Use the default framework build command. Leave the separate Analytics project alone.
3. Set YOUTUBE_API_KEY privately in Vercel for automatic stream detection. The channel handle defaults to ashencrm and ANALYTICS_URL defaults to https://ashenanalytics.vercel.app. A new deployment picks up changes to environment variables.
4. Check the home page, /admin and /api/feed after deploying. Check the mobile layout and the update of a published card on a second page load.

## Local build

Use Node 22 or 24. Run npm ci, npm run build, then npm start. For development run npm run dev. The home page uses the viewer's device time.

## Data and editing

The existing owner's Supabase account and tables were configured for the earlier connected release. No SQL migration is needed. supabase/ashen_os.sql is a reference for an empty database only. The URL and publishable browser key are in lib/project-config.ts. The optional NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY variables can override both. Never add secret keys to the browser config. To edit the website, open /admin directly and sign in. The dashboard is unlinked and marked noindex. Supabase still checks owner access. The profile text, URLs, featured partners, setup and stream override all use the existing tables. Uploaded media is public. Only use artwork intended for visitors.

The production feed combines the existing analytics endpoint and YouTube Data API. It is cached for 15 minutes, so status changes can lag. A live stream takes priority on the featured card. With no stream key, the latest cached uploads still work and no false offline label appears. For service outages the included lib/snapshot.json contains a Dec 17, 2026 UTC public-channel snapshot. The private design preview uses this snapshot in place of the server feed. The current store links, ASHEN17, website business email, ValoFPS and Discord invite are stored in Supabase. Edit these or add Valorant settings through /admin.

## Controls

Swipe or drag the featured card, use its dots, or use the left and right arrow keys while focused. Open a window by tapping a tile. Drag its title bar with a mouse, minimize to its app, or close with Escape. A dot identifies minimized apps. The glass dock responds to pointer distance and presses. Settings remembers theme, sound and clock preferences on the device. Motion is always enabled, with gentler transitions for devices using Reduce Motion. Older saved motion settings are ignored. Interface sound starts muted.

## Music and interface sounds

Press Play in the top bar to start After Hours. The cover opens the full player, with a playlist, seek slider, previous and next, volume, mute, and repeat. On devices that control volume in hardware, use the device buttons. The playlist cycles after playback starts. Opening an embedded YouTube video pauses music. Press Play to resume. No music service credentials are needed.

Keep public/music/ in the deployment. It contains all three stereo MP3s. To change the lineup, edit the tracks array in components/Music.tsx and add the matching audio files to public/music/. Supply duration in seconds and the filename without its extension. The artwork is CSS. The interface sound switch is independent of music. It enables short Web Audio cues and remembers the setting on the visitor's device. A returning visitor may need to tap a control before the browser allows hover sounds.
