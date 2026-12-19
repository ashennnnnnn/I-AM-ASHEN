# ASHEN OS · Surf Run

This is the Next.js source for the I-AM-ASHEN repository. It uses the existing Supabase project, a managed music playlist and the YouTube feed route. The original Analytics project is separate.

## GitHub and Vercel

1. Unzip the package. Copy its contents into the checkout of I-AM-ASHEN, keeping all nested folders intact. Commit the resulting changes. If uploading through GitHub on desktop, drag the extracted folders and files together into the upload area. The project root should show app/, components/, lib/, public/, supabase/, package.json, package-lock.json and tsconfig.json alongside each other. Opening app/ should show page.tsx, layout.tsx, globals.css, api/ and admin/. Uploading only the ZIP file or the top-level loose files will fail.
2. In Vercel, use the directory containing both app/ and package.json as the Next.js Root Directory. Use the default framework build command. Leave the separate Analytics project alone.
3. Existing credentials are optional for the default public checks. Set YOUTUBE_API_KEY privately in Vercel for the YouTube gallery and a Data API fallback. To use the official Kick API, set KICK_CLIENT_ID and KICK_CLIENT_SECRET together on the server. Never prefix these secrets with NEXT_PUBLIC_. Redeploy after changing environment variables.
4. Check the home page, /admin and /api/feed, /api/presence?view=live and /api/presence?view=rank after deploying. Check the mobile layout and the update of a published card on a second page load.

## Local build

Use Node 22 or 24. Run npm ci, npm run build, then npm start. For development run npm run dev. The home page uses the viewer's device time.

## Data and editing

The existing owner's Supabase account and tables were configured for the earlier connected release. No SQL migration is needed. For an empty database only, apply supabase/ashen_os.sql and then supabase/music.sql. Both are already applied to the connected project. The URL and publishable browser key are in lib/project-config.ts. The optional NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY variables can override both. Never add secret keys to the browser config. To edit the website, open /admin directly and sign in. The dashboard is unlinked and marked noindex. Supabase still checks owner access. The profile text, URLs, featured partners, setup and featured video all use the existing tables. Project images are public. Music uploads use separate private storage.

## Home screen and featured video

Open /admin and sign in. Under Featured video, paste a YouTube watch link, youtu.be link, Short, replay or video ID. Check the thumbnail, optionally change the player title, and select Save featured video. Use Clear then Hide video card to remove it. Reload the home page to see the change. The first card stays pinned when you stream or upload. Milestones, Discord, Valorant, profile and collaborations follow. The separate YouTube app still shows your uploads.

The production gallery and follower counts use ASHEN Analytics and the optional YouTube key, with a 15-minute cache. The private preview uses the December 17 gallery and follower snapshot from lib/snapshot.json. Both use your Supabase profile, live checks, Discord figures and rank. The original Supabase policies still limit edits to the owner.

## Automatic status

While visible, the site checks both channels on load and every 90 seconds. Live links appear below the clock and in the YouTube window and a live card is added at the end. Simultaneous streams have separate links. A failed check hides the affected badge. The server caches checks for a minute, so detection can take a few minutes. The public YouTube live page and Kick channel endpoint can change or become unavailable. The optional YouTube Data API fallback caches searches for 15 minutes. No manual status or stream link is needed.

The private preview calls the ashen-presence Supabase Edge Function, which validates the public API key in its handler. The Next.js package uses its own /api/presence route with the same checks and a Supabase fallback. Both are read-only. For future changes to the checks keep supabase/functions/ashen-presence/service.ts in sync with the deployed function. The YouTube channel ID and handle are set in that file. The Kick profile and Riot ID are editable under Profile & links.

## Valorant

The fourth card uses AP PC stats from RadianiteDB, checked every five minutes while the page is visible. KDA is (kills + assists) divided by deaths across up to ten recent competitive games. The three figures are totals in kills, deaths and assists order. Current rank can also come from Vaccie. The UI marks saved results when a provider fails. A snapshot for imissher#Ashen is in lib/last-rank.json. Click the card to see the full setup and Tracker.gg link.

## Discord and follower goals

The Discord card reads the public invite in the profile. It asks Discord for approximate online and total member counts on load and every five minutes while the page is visible. When the tab becomes visible again, overdue counts refresh immediately. No bot or API key is required. If Discord becomes unavailable, the invite stays clickable and the card hides the online count. An expired invite needs replacing in the profile.

The goals card links to @ashencrm on YouTube and Instagram. It uses the same counts as the Analytics window. The targets are 10,000 YouTube subscribers and 20,000 Instagram followers. To change them, edit the target values in components/CommunityCards.tsx.

## Controls

Swipe or drag the featured card, use its dots, or use the left and right arrow keys while focused. Open a window by tapping a tile. Drag its title bar with a mouse, minimize to its app, or close with Escape. A dot identifies minimized apps. The glass dock responds to pointer distance and presses. Choose a wallpaper by clicking a swatch, swiping or using the arrow keys. The active colour stays in the centre. Settings remembers theme and clock preferences on the device. Motion is always enabled, with gentler transitions for devices using Reduce Motion. Older saved motion settings are ignored. The home screen draws six moving wave layers. Eclipse, Phantom and Crimson blend smoothly. Choosing a colour in the game updates Settings too.

## Surf Run

Select the little surfer at the bottom left. The desktop slides away and the same waves become the playing surface. Take as long as you need on the start screen.

- Jump with Space, ↑, W, the Jump button or a tap on the open water. The first jump starts the run.
- Duck with ↓, S or the Duck button. Tap for a short duck or hold to stay low.
- The first two gulls teach the two heights. Jump over low gulls and duck under high ones. Later gulls arrive at random intervals and the pace gradually picks up.
- Earn 10 points per second and 25 for each bird you clear. A collision ends the run. Choose Play again to start immediately.
- Press P or the pause icon to pause or resume. The game pauses if you switch tabs. Escape, the close button and Return to website bring back the desktop.
- Best uses sessionStorage for this browser tab and survives a refresh. If storage is unavailable, it lasts until the page reloads. The game sends no scores to Supabase.
- Game sounds use Web Audio after a visitor interacts. The music player keeps its existing play or pause state.

## Music and interface sounds

Press Play in the top bar to start After Hours. The cover opens the full player, with a playlist, seek slider, previous and next, volume, mute, and repeat. On devices that control volume in hardware, use the device buttons. The playlist cycles after playback starts. Opening an embedded YouTube video pauses music. Press Play to resume. No music service credentials are needed.

## Managing the playlist

1. Open /admin and sign in as the owner. Under Music Manager, select Add track. Pick an MP3 up to 25 MB. The title starts with the filename. Edit it and add an artist. A blank artist displays ASHEN OS.
2. Add an optional square JPG, PNG or WebP cover up to 5 MB. A generated illustration is used if you skip this. Use the audio controls to preview the song. Choose Save draft to keep it hidden or Publish track to make it available.
3. The arrows reorder songs. The eye hides a track or publishes it. Select a title or the pencil to preview, rename, change the cover or remove a song. Removal requires confirmation and deletes uploaded media. Hide a track to keep it for later.
4. Keep public/music/ in the deployment. The three original songs are bundled there. Removing a built-in song only removes its playlist entry and any custom cover. Its original MP3 remains in the site files.

The homepage loads published songs from os_tracks when opened and refreshes every 45 seconds while visible, on returning to the tab and after same-origin edits in another tab. Reordering preserves the playing song. Hiding the active song stops it. The player disappears when there are no published tracks. No further deployments are needed for playlist changes.

Uploads live in the private os-music bucket. Only the owner can write, preview drafts or manage media. Published songs are available to all visitors. Previously issued streaming links may remain usable for up to an hour after hiding a song. Only publish music and artwork you have permission to share.

## Interface sounds

Interface sounds are on by default, independent of the music controls. Browsers may require a click, tap or key press before they allow sound. Old mute preferences for the interface are ignored.
