# The Crossing · 1473 / 2027

Player: https://goreadyconsulting.github.io/1473-2027/
Keeper: https://goreadyconsulting.github.io/1473-2027/admin/

A purple portal and touch-driven stone walkway lead to eleven future objects. The board fits all remaining objects on an iPad or TV. Cards show painted inventory icons, locations and short descriptions; tap to read the full benefit and limitation.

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

Start, pause, resume, stop, reset, recall the iPad, trigger/stabilise a malfunction, trigger a visual glitch, edit/add/remove/restore objects, and override final choice. Removed objects are recoverable through the Removed filter. Editing a location swaps its object with the destination's object.

Glitch content can be added or edited in the console as messages or direct HTTPS image/video URLs. Video is muted. Glitches never mutate inventory and their overlay does not intercept touches. Remote media requires an available host and connection.

## Operation

Open the player on the iPad before the event and touch the portal to enable sound and screen-wake support where available. Keep the player and keeper online to synchronise decisions. The cached shell supports display after a connection loss; server commands and live overrides need connectivity. Test the actual iPad and event network in rehearsal.

The isolated Supabase schema is larp_portal. Public state and commands use the larp-portal Edge Function. Keeper and player RPCs are service-only; the gateway validates command types, keeper authentication and explicit player confirmations bound to the current run. No database service key is shipped to browsers.

Canonical content: portal-content.json. Artwork: assets/icons/relics.png and assets/icons/camera.png. Eleven location symbols are in assets/locations. Legacy cached seven-location clients remain supported by the default API view; current clients request ?view=inventory.

Migrations are versioned in supabase/migrations. The original setup and historic data migrations in supabase/larp_portal precede these upgrades; do not rerun old destructive seeds over a live game. The deployed keeper key is unchanged.

## Verification

Run node --test tests/*.test.cjs. Browser QA runs tests/browser-world.cjs against a local HTTP server with a mocked API, leaving the real game untouched. It checks the portal/walkway, eleven-object layouts, confirmations, shared clocks, inventory management, malfunctions, media and manual finale. tests/backend-smoke.cjs checks the live public API and rejected commands without changing inventory.
