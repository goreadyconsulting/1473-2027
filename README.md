# The Crossing · 1473–2027

An iPad/TV LARP portal with a separate phone keeper console.

The player first sees the purple portal, steps along the continuous stone walkway,
then chooses from ten destinations. Each destination contains one relic. Items use
a matching painted icon set, with game-style panels for names, descriptions and
drawbacks. The inventory shows available and eliminated relics.

| Destination | Relic |
| --- | --- |
| Cringe 2027 Teenagers | The Talking Glass — smartphone |
| LIDL Store | The Great Softness — toilet paper |
| UK Charity Shop | The Book of All Ages — history book |
| Hospital Room — Dr House | The Healer's Chest — medical kit |
| Airport | The Map of the Whole World — modern world map |
| Black Friday Shopping | The Thunderstick — modern firearm |
| Heavy Traffic in the Dark | The Everlasting Light — portable LED light |
| Pharmacy | The Lover's Protection — contraceptives |
| Outdoor Supply Store | The Purifier's Vessel — water purifier |
| Garden Centre | The Seeds of Plenty — agricultural seeds |

The final three locations replace the earlier provisional placements. The keeper
can edit an item's name, description, drawback and location. Changing location
swaps the two items so there is always one item per destination.

## Timer and keeper controls

The player and mobile keeper show the same server-owned seven-hour countdown.

- **Start:** begins the run and preserves any inventory choices already made.
- **Pause / Resume:** freeze and continue the remaining time.
- **Stop:** ends this run, preserving its remaining time and item availability.
- **Reset:** prepares a new run at 07:00:00 with all ten relics restored.
- **Restore / Restore all:** return eliminated items without changing the clock.
- **Edit:** change item lore or swap its location with another item.
- **Return player to portal:** replays the entrance without resetting the run.

The existing schedule remains: one loss per hour and one extra loss in a randomly
chosen hour. Ten starting relics therefore leave two after eight scheduled losses.
The keeper may manually eliminate another if the story requires a single survivor.

## Local checks and deployment

Serve the repository over HTTP. Run `npm test` for the content, clock and packaging
checks. GitHub Actions runs the full player and phone-browser journey with a mocked
API, including countdown synchronisation and inventory edits.

`tests/backend-inventory.sql` verifies the real Postgres command functions inside a
rolled-back transaction; it does not retain changes to the live session or key.
The applied backend upgrade is recorded in
`supabase/migrations/20261206182513_inventory_game_world.sql`. The matching gateway
source is `supabase/functions/larp-portal/index.ts`.

The new client requests `?view=inventory`. Already-open clients without that view
continue receiving the previous seven-door representation until refreshed. Both
representations use the same authoritative session and item state. The v12 service
worker caches the new icon inventory shell after an online visit.

Keeper authentication remains server-side. No keeper key or server key is in the
repository's player files. Inventory RPC execution is restricted to the gateway's
service role.

## Art

`assets/icons/relics.png` is an original painted inventory sprite sheet generated
for this build, in a five-column, two-row layout. `assets/locations/` contains the
ten original vector destination symbols. The existing purple entrance and 3D stone
route are retained. Older source photography is kept for cached-client compatibility;
the new item and destination screens use icons.
