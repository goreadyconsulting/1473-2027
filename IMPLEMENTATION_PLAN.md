# The Crossing · single source of truth

## Live experience

- 1473 ↔ 2027. Start at 14:00 UK on 31 December; eight-hour server-owned countdown. Pausing freezes both the main clock and an active malfunction, so starting late or pausing shifts subsequent wall-clock times.
- Touch an animated, wordless purple entrance; twelve touch steps along a continuously rendered, textured and misty stone bridge with footsteps and subtle camera movement. Reach a carved 3D runestone with eleven distinct interactive destinations; a geometric CSS fallback is available without WebGL.
- Tap an active rune to reveal the object immediately, with a simple native emoji, location and lore. Use View All Objects / Inventory to open the separate readable all-object RPG board. English labels, lore, benefits and limitations appear in exploration and decision screens. Destroy only after explicit confirmation.
- Eleven items and locations are defined in portal-content.json. Use native emoji icons for all objects. No object or location pictures are required. Destruction removes the object from the board and its destination; only the keeper can restore it. Never destroy the last available object.
- At a malfunction, bring forward the decision board with the required sacrifices and deadline. Default challenge 120 seconds, failure destroys two random available objects once, configurable. Visual glitches do not affect inventory.
- Planned UK event cues: 15:00 / one; 16:15 / one; 17:30 / two; 18:45 / one; 20:00 / two; 20:15–21:30 / Omkar's in-person appearance; 21:40 final choice; 22:00 keeper-controlled transfer. Final selection is a distinct confirmed action; only the keeper starts the ten-second transfer and then persistent black.

## Organiser

Separate mobile-first /admin/ page, authenticated using the existing keeper key. Start/pause/resume/stop/reset, recall the player, restore/eliminate objects, add/edit/archive/recover inventory, configurable event schedule/deadlines/failure consequences, glitch library and manual triggers, override/reopen final choice and transfer. Next cue and event history keep the keeper oriented.

The keeper reveals the configured player PIN (or a run-bound bearer code when no PIN is configured) and can copy a paired iPad link. It authorises decisions, not keeper commands. Public viewers can explore but cannot mutate inventory without the player code. Reset clears device pairing and invalidates legacy run-bound codes; a configured PIN is reusable until rotated. The code may be copied to the designated iPad or entered in the confirmation dialog; do not distribute it publicly.

## Reliability and implementation

GitHub Pages serves static original HTML/CSS/JS, locally packaged Three.js, procedural textures, sounds and emoji icons. The isolated Supabase larp_portal schema and larp-portal Edge Function remain authoritative; no service key in player code. The gateway reads the optional four-digit PIN from Vault using a service-only RPC, with a high-entropy server-derived HMAC code as the fallback. Keeper authentication is required before the code is revealed. The existing run-bound database RPC validates confirmations and protects the last object.

Both devices poll the shared state; server timestamps and transactions reconcile deadlines even after sleep. Player tabs persist journey position per run and scene version and ignore a stale response following a local decision. Offline cache supports last-known display; live changes require connectivity. Lost connectivity does not stop the server clock; the keeper can pause on another online device.

## Release acceptance
- Test the wordless entrance, walk, runestone, direct object reveal, refresh recovery, board and portrait/landscape fit, iPad pairing, invalid key, confirmed sacrifices, two-object challenge and failure, keeper override, visual glitch, final transfer and reset.
- Use the mocked automated browser rehearsal, then verify deployed player/keeper and harmless live gateway checks without beginning or resetting the production game.
- Rehearse on the actual physical iPad and venue network before 31 December. The software tests cannot certify physical WebKit/WebGL, screen wake or venue Wi-Fi.
