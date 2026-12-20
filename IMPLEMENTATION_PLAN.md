# The Crossing · single source of truth

## Live experience

- 1473 ↔ 2027. Start at 14:00 UK on 31 December; eight-hour server-owned countdown. Pausing freezes both the main clock and an active malfunction, so starting late or pausing shifts subsequent wall-clock times.
- Touch an animated, wordless purple entrance; twelve touch steps along a continuously rendered, textured and misty stone bridge with footsteps and subtle camera movement. Reach a carved 3D runestone with eleven distinct interactive destinations; a photographic fallback is available without WebGL.
- Tap an active rune for a three-shot cinematic reel from real modern-world imagery and a location-specific relic reveal. Use View All Objects / Inventory to open the separate readable all-object RPG board. English labels, lore, benefits and limitations appear in exploration and decision screens. Destroy only after explicit confirmation.
- Eleven items and locations are defined in portal-content.json. Use the original stylised item icons and the separate camera icon. Destruction removes the object from the board and its destination; only the keeper can restore it. Never destroy the last available object.
- At a malfunction, bring forward the decision board with the required sacrifices and deadline. Default challenge 120 seconds, failure destroys two random available objects once, configurable. Visual glitches do not affect inventory.
- Planned UK event cues: 15:00 / one; 16:15 / one; 17:30 / two; 18:45 / one; 20:00 / two; 20:15–21:30 / Omkar's in-person appearance; 21:40 final choice; 22:00 keeper-controlled transfer. Final selection is a distinct confirmed action; only the keeper starts the ten-second transfer and then persistent black.
- Separate TV URL with ?display=1 for the read-only shared inventory and event cues. Mirror the iPad for the full cinematic journey.

## Organiser

Separate mobile-first /admin/ page, authenticated using the existing keeper key. Start/pause/resume/stop/reset, recall the player, restore/eliminate objects, add/edit/archive/recover inventory, configurable event schedule/deadlines/failure consequences, glitch library and manual triggers, override/reopen final choice and transfer. Next cue and event history keep the keeper oriented.

The keeper generates a run-bound player access code or paired iPad link. It authorises decisions, not keeper commands. Public viewers can explore but cannot mutate inventory without the bearer code. Reset invalidates the previous code. The code may be copied to the designated iPad or entered in the confirmation dialog; do not distribute it publicly.

## Reliability and implementation

GitHub Pages serves static original HTML/CSS/JS, locally packaged Three.js, images, sounds and inventory artwork. The isolated Supabase larp_portal schema and larp-portal Edge Function remain authoritative; no service key in player code. The gateway derives a high-entropy player code using server-side HMAC and validates keeper access before revealing it. The existing run-bound database RPC validates confirmations and protects the last object.

Both devices poll the shared state; server timestamps and transactions reconcile deadlines even after sleep. Player tabs persist journey position per run and scene version and ignore a stale response following a local decision. Offline cache supports last-known display; live changes require connectivity. Lost connectivity does not stop the server clock; the keeper can pause on another online device.

## Release acceptance
- Test the wordless entrance, walk, runestone, real image reel, location relic, refresh recovery, board/portrait/TV fit, iPad pairing, invalid key, confirmed sacrifices, two-object challenge and failure, keeper override, visual glitch, final transfer and reset.
- Use the mocked automated browser rehearsal, then verify deployed player/keeper and harmless live gateway checks without beginning or resetting the production game.
- Rehearse on the actual physical iPad, TV and venue network before 31 December. The software tests cannot certify physical WebKit/WebGL, AirPlay, screen wake or venue Wi-Fi.
