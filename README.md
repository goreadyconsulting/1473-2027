# The Crossing · 1473 / 2027

Player: https://goreadyconsulting.github.io/1473-2027/
Keeper: https://goreadyconsulting.github.io/1473-2027/admin/

A fullscreen wordless, animated violet rift framed by an ancient archway, followed by a continuous 3D bridge suspended in a star-filled realm of floating ruins and aurora lead to an interactive runestone with eleven 2027 destinations. Tap to advance along the bridge or drag to look around. Tap a rune to inspect its object directly: native emoji, location, lore and limitation. Use View All Objects / Inventory for the complete board. No picture reels, photographic backgrounds or separate TV mode.

[Implementation plan](IMPLEMENTATION_PLAN.md) is the source of truth. Historic picture files are retained for compatibility but the current journey does not load them.

## Live event

The keeper starts an eight-hour session at **14:00 UK on 31 December**. The shared server clock reaches zero at 22:00 when started on time. Pausing freezes the main clock and active malfunction. Times shift if the start is delayed or paused.

| UK time | Action |
| --- | --- |
| 15:00 | Destroy 1 |
| 16:15 | Destroy 1 |
| 17:30 | Destroy 2 |
| 18:45 | Destroy 1 |
| 20:00 | Destroy 2 |
| 20:15–21:30 | Omkar appearance and negotiations, performed in person |
| 21:40 | Final choice opens |
| 22:00 | Countdown expires; keeper retains transfer control |

Malfunctions default to 120 seconds. Players inspect an object, press DESTROY and confirm. A successful required number of destructions stabilises the portal. Failure destroys two random available objects once. The final surviving object is protected. The keeper can configure challenge duration, failure losses, event times and visual-glitch intervals.

Final selection is separate from destruction: players confirm one object, then wait. **Only the keeper's TRANSFER & CLOSE PORTAL starts the ten-second ending.** It transfers the chosen icon and fades to persistent black. Reopen final choice to change a confirmed object. Reset restarts the whole experience.

## Keeper console

Use the existing keeper key on a phone or separate browser. The key remains in browser session storage and is sent only to the isolated gateway. It is never included in player code or public state.

Before the event, use **Get player access code** in the keeper console. Open the copied paired iPad link on the player device or enter the code in its first decision confirmation. The link carries only the player access code, not the keeper key. Unpaired players can inspect all available objects but cannot destroy or select without a valid code. An optional four-digit PIN is configured privately in Vault and can be reused until rotated. Existing long bearer codes stay run-bound; a reset clears saved pairing in the player browser.

Start, pause, resume, stop, reset, recall the iPad, trigger/stabilise a malfunction, trigger a visual glitch, edit/add/remove/restore objects, and override final choice. Removed objects are recoverable through the Removed filter. Editing a location swaps its object with the destination's object.

Glitch content can be added or edited in the console as messages or direct HTTPS image/video URLs. Video is muted. Glitches never mutate inventory and their overlay does not intercept touches. Remote media requires an available host and connection.

## Operation

Open the player on the iPad before the event and touch the portal to enable sound and screen-wake support where available. Keep the player and keeper online to synchronise decisions. The cached shell and saved journey support display after a connection loss and refresh; server commands and live overrides need connectivity. A pause must reach the server to halt the game clock. Test the actual iPad and event network in rehearsal.

The isolated Supabase schema is larp_portal. Public state and commands use the larp-portal Edge Function. Keeper and player RPCs are service-only; the gateway validates command types, keeper authentication, player access code and explicit confirmations bound to the current run. The optional short player PIN is stored in the private Vault secret named larp_portal_player_pin; it is not hard-coded into the repository. Without a configured PIN, the gateway issues the original run-bound HMAC-derived bearer code with 144 bits of entropy. Short PINs are for a private event only and are much less secure. No database service key is shipped to browsers.

Canonical content: portal-content.json. Icons: native emoji selected by the existing icon_key. No object picture assets are fetched. Legacy cached seven-location clients remain supported by the default API view; current clients request ?view=inventory.

Migrations are versioned in supabase/migrations. The original setup and historic data migrations in supabase/larp_portal precede these upgrades; do not rerun old destructive seeds over a live game. The deployed keeper key is unchanged.

## Performance

The 3D bridge and floating islands use instanced geometry, a static shadow map, adaptive rendering resolution and reduced idle frame rate. The entry uses a cached procedural backdrop and bounded canvas resolution; the sky is rendered with a single shader dome. Scene fades are short and runes open object details immediately; the procedural environment does not need photographic downloads. Game timings and keeper controls remain unchanged.

## Verification

Run node --test tests/*.test.cjs. Browser QA runs tests/browser-world.cjs against a local HTTP server with a mocked API, leaving the real game untouched. It checks the portal/walkway, clickable runes, direct emoji object reveal, journey recovery, eleven-object layouts, pairing and rejected invalid code, confirmations, shared clocks, inventory management, malfunctions, media and manual finale. tests/backend-smoke.cjs checks the live public API and rejected commands without changing inventory.
