# The Crossing — 1473 ⇄ 2027

An immersive, wordless, two-screen portal for Saulė's LARP. **The iPad is a magical object held by the player. A phone is the keeper's private admin terminal.**

## Open the experiences

**Player iPad:** https://goreadyconsulting.github.io/1473-2027/

**Organiser mobile:** https://goreadyconsulting.github.io/1473-2027/admin/

The two devices connect to one server-owned session; unlike the earlier single-browser prototype, they do not need to mirror the same screen. **The iPad display contains no instructions, titles, timers, buttons with words, controls, or organiser access.**

## Continuous physically constructed world and real location photography

The approved entry portal image and continuous vortex animation are unchanged.

**After the player touches the portal**, the site now loads one persistent original **WebGL 3D environment** powered by locally vendored Three.js r160 (MIT). A genuine medieval stone photograph is used for both surface albedo and relief maps, with two subtle braziers illuminating the approach. A segmented stone bridge, broken parapets, floating rock formations, spatial lighting, fog and a starfield move in real camera perspective. The huge slab and seven glowing rune sockets are actual 3D meshes in that **same scene**. The camera walks right up to the slab: there is no unrelated AI illustration swapped in between the bridge and rune selector.

**All seven location reels use real photographs** rather than generated fantasy illustration backgrounds. The three cinematic shots for each destination are consistent crops of a **single real photograph**. All 21 local WebP shots are cached for iPad use and the original photographers, licenses and edits are documented in [PHOTOGRAPHY_CREDITS.md](PHOTOGRAPHY_CREDITS.md).

On devices without a usable WebGL context the earlier 2D view remains as a fallback. All ten relic portraits now use individually sourced photographs of the corresponding real-world objects, preserving the same wordless visual language. Their source attributions are also included in PHOTOGRAPHY_CREDITS.md. No new text or organiser controls are displayed on the player iPad. The seven-hour Supabase gameplay and separate admin phone remain unchanged.

## Saulė's ten relics — updated 6 December 2026

The portal's original fantasy-world placeholder destinations have been replaced with the seven specified 2027 locations. **The magical iPad remains completely wordless**; the full name, description and downside of each object are retained in `portal-content.json` and revealed on demand **only in the private phone organiser console**.

| Destination shown only to organiser | Relic |
| --- | --- |
| Cringe 2027 Teenagers | The Talking Glass (Smartphone) |
| LIDL Store | The Great Softness (Toilet Paper) |
| UK Charity Shop | The Book of All Ages (History Book) |
| Hospital Room — Dr House | The Healer's Chest (Modern Medical Kit) |
| Airport | The Map of the Whole World (Modern World Map) |
| Black Friday Shopping | The Thunderstick (Modern Firearm) |
| Heavy Traffic in the Dark | The Everlasting Light (Portable LED Light) |

Three relics were supplied **without a location**. For now they are placed **provisionally** in existing rooms rather than inventing an eighth, ninth or tenth portal: **The Lover's Protection** with the teenagers; **The Purifier's Vessel** with the hospital; **The Seeds of Plenty** at Lidl. These can be changed once Saulė assigns locations.

The new background reels use real photographs of a phone-absorbed group, an actual Lidl store, a UK second-hand bookshop, a generic modern hospital room, an airport terminal, Black Friday shopping and nighttime traffic. They are three coordinated shots of the same photographed scene per destination and are credited in `STORY_VENUE_CREDITS.md`. The hospital scene is a **generic hospital photo**, not a copyrighted frame from *House M.D.*

**Game arithmetic:** 10 starting relics minus 7 hourly losses minus 1 extra loss at a random hour = **2 survivors**. The fixed seven-hour timing is unchanged. To end with one final relic, the keeper must **manually eliminate** one of the two survivors; the iPad's current final single-relic reveal appears when one item remains. The site does not silently add a ninth automatic loss.

## Player journey

1. **Continuous vortex.** The screen is entirely occupied by an original blue-violet spiral portal, inspired by the reference clip. The player taps anywhere to cross.
2. **The space between worlds.** First-person spatial 3D stone walkway floating outside space. Tap anywhere to take each step. The camera moves in actual perspective, shakes/bobs and plays faint footsteps. Twelve steps approach the same 3D stone dial for selection.
3. **Huge rune slab.** Seven rune sockets carved into stone, each opening a destination.
4. **Destination reel.** A sequence of **three real photographic crops of the same physical location**. A restrained film-reel motion preserves spatial continuity, with a consistent scene rather than unrelated generated fantasy images. The player can tap to skip.
5. **Location and relics.** The world appears behind any active relic images assigned to it. Tapping a relic brings it forward for closer viewing. Tapping the small rune orb returns to the stone slab. Text is deliberately absent.
6. **Relic dissolution.** When a server-side elimination happens, the object appears as a ghostly image and disintegrates. At the secret double hour, two separate dissolutions play.
7. **Final scene.** When the keeper chooses one final surviving relic, that object fills the screen, with an illuminated magic rune and no words.

All illustrations, animations and layout files are shipped with the website. The initial entry is an animated Canvas reconstruction of the supplied colour palette and motion, **not an enlarged copy** of the 220×220 reference video.

## Realistic cinematic artwork (November 2026 upgrade)

The primary player scenes now use **seven original, generated, photo-real WebP assets** (1439 × 810 pixels), bundled locally rather than loaded from temporary remote URLs:

- `assets/cinematics/portal-gate.webp`: weathered stone arch and a luminous blue-violet portal. The original animated Canvas adds restrained motion within the ring, so the iPad's otherwise text-free idle screen still moves continuously.
- `assets/cinematics/void-walk.webp`: a first-person cosmic stone walkway. Touching the screen advances a photo-based perspective push with camera shake and quiet footsteps.
- `assets/cinematics/runestone.webp`: a physically textured seven-rune slab. Seven invisible, accessible touch targets align with the carved glowing sockets.
- `assets/cinematics/grocery-1.webp`, `grocery-2.webp`, `grocery-3.webp`: three realistically rendered supermarket shots for the Forgotten Grocery's cinematic reel and location background.
- `assets/cinematics/portal-grocery.webp`: additional transition art for possible future realm transitions.

The images are a cohesive, *original* Norse-myth-inspired visual set; no licensed *God of War* imagery or third-party copyrighted screenshots are used. Other six realm panoramas and the nine relic portraits are still the original stylized illustrations until individually replaced; the site must not be described as fully photo-real end-to-end.

All seven WebP images are included in the offline service-worker precache. For an iPad that previously loaded the site, refresh online once to install cache `larp-crossing-v8-realistic`.

## Keeper phone

Use the separate `/admin/` URL and the confidential, high-entropy keeper code delivered during setup.

- Start the **seven-hour server clock** (the timer is not started by tapping the iPad).
- Pause or resume the timer; hours and next loss remain synchronized across devices.
- See the exact time remaining, next elimination, count of surviving relics and which randomly selected hour is the **double elimination**.
- See ten relics, their status and the event history.
- **RESTORE** a removed object directly. It immediately returns to the player and may be eliminated at a later hour.
- Optionally eliminate a specific relic manually.
- **RETURN iPAD TO PORTAL** resets only the player's visual journey, not the game clock.
- **RESET ENTIRE SESSION** restores all ten objects and resets the seven-hour clock for a fresh performance.

The keeper code is verified only on the Supabase server against its salted hash. It is **never** placed in public HTML, JavaScript, API URL or source-control settings. The phone remembers it only for the current browser tab via `sessionStorage`.

## Game rules

- **Seven hours (25,200 seconds).**
- **Nine starting relics** — the first nine entries in Saulė's detailed item list, excluding the later-added agricultural seed collection.
- At the completion of each of the **seven** elapsed hours, the server chooses one currently surviving item randomly and removes it.
- At **one secretly randomized hour from 1 to 7**, a **second distinct surviving item** is also removed.
- Seven regular losses + one extra loss = eight, leaving **two surviving relics** after seven hours if no keeper overrides occur. The organiser can eliminate one more manually for a final winner.
- Eliminated items are selected without replacement. The last surviving object is protected against automatic and manual loss.
- Pause freezes elapsed time and the hourly boundary.
- If iPad Safari sleeps or the network drops, the next successful server request reconciles any missed hour boundaries **once**, transactionally.
- Restoring a lost item makes it available for future elimination, but does not undo past hour numbers or restart the clock.
- The server—not a JavaScript timer on the iPad—owns the game outcome.

## Locations

Seven adjustable backend records, now paired with real photographic location reels and assigned relics:

| Location | Active starter relic(s) |
| --- | --- |
| Emberfall Keep | History book, modern firearm |
| The Forgotten Grocery | Giant toilet paper pack |
| Verdant Hollow | Modern world map |
| Stormglass Spire | Portable LED lights |
| Bleakwater Crossing | Water purifier |
| The Quiet Sanctum | Medical kit, contraceptive supplies |
| Echoes of Iron | Smartphone |

The grocery-store example contains **three distinct indoor/store-front images**. Other destinations also have three original illustrated scenes. These names and illustrations are present story placeholders; replace them with Saulė's actual seven venues when available.

## Backend isolation & security

Existing Supabase project `mmheljndcdhzzuobjaxz` hosts the backend in a **dedicated private database schema** `larp_portal` and one Edge Function named `larp-portal`. It does not use or overwrite any existing personal-project tables.

`supabase/larp_portal/migration.sql` creates the session, place, relic, event and hashed admin credential tables plus two privileged SQL functions. All five tables have RLS enabled and **no anonymous grants/policies**. The SQL functions are executable only by the internal service role, reached through the Edge Function; browsers never receive service-role keys.

The public GET operation provides only game data. Admin POST commands are checked against the strong keeper code on the server. The Edge Function accepts browser origins from this GitHub Pages domain and local development origins only.

### Reset, credentials and migration

The legacy local-only game data does not transfer into the new backend and is not silently overwritten at the database level. This is a distinct multiplayer-capable session. The older `app.js` and CSS remain in the repository for rollback reference; the new `index.html` loads `player.js` and `player.css`.

The organiser code is created once with the backend. To rotate it, update `larp_portal.admin_auth` with a new salted hash using the Supabase console. Do **not** store the cleartext code in GitHub.

## iPad/phone deployment checklist

- [ ] Open the player URL on the target iPad in Safari and optionally Add to Home Screen.
- [ ] Open the admin URL on a separate phone; enter the keeper code.
- [ ] Verify iPad portal animation is fully edge-to-edge with **no visible text or timer**.
- [ ] Tap portal and walk by tapping any part of the screen; check camera shake and audible, quiet footfalls.
- [ ] Touch all seven runes, watch all 3-image location reels, and inspect their surviving objects.
- [ ] Start the clock on the phone; check the seven-hour timer and next-loss countdown.
- [ ] Pause, resume, restore and manually eliminate a relic; confirm the iPad reflects changes within a few seconds.
- [ ] Use a controlled test session or short interval test in a **development copy** to rehearse double-hour losses, then restore/reset for the show.
- [ ] Test if the iPad sleeps and reconnects: server catches up automatically.
- [ ] Test with Airplane Mode after first online installation. Visual assets are cached, and the player retains the last online snapshot; **game changes require connectivity**.
- [ ] Reset the session before players arrive, verify the phone remains online, and use a powered iPad for the entire seven-hour show.

## Implementation

- `index.html`, `player.css`, `player.js`: wordless iPad player
- `admin/index.html`, `admin/admin.css`, `admin/admin.js`: phone keeper interface
- `assets/reels/`: 21 original story stills (three per destination)
- `assets/objects/`: illustrated relics
- `supabase/larp_portal/migration.sql`: isolated data, timing and restore rules
- `supabase/functions/larp-portal/index.ts`: authenticated API gateway
- `sw.js`: offline shell
- `IMPLEMENTATION_PLAN.md`: initial design and implementation contract
- `tests/`: static, JavaScript and live read-only backend smoke checks

Run local preview with `python -m http.server 8080`; use `npm test` for source checks. CI also checks the deployed Supabase endpoint without modifying session data.

### Event-day limitation

This is a stylized, cinematic **2.5D browser experience**, not a navigable 3D world. The realm images are original illustrations rather than photographic footage. The final show still requires hands-on iPad touch, audio and Wi-Fi rehearsal; automated tests do not guarantee physical-device performance.
