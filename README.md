# The Reef

A shared tank of real Florida animals (fresh and salt water mixed) for a few friends. Static page + one Netlify Function + Netlify Blobs.
Site: `treys-reef` (Free Legacy plan). Separate from `treyhemond.netlify.app`.
The reef itself is invite only; the code is open under MIT (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Commands
- `npm run dev` — local tank at `http://localhost:8787/#k=dev` (reloads on save, throwaway data in `.dev-data/`). Add `?awake` for headless browser tests.
- `npm run dev -- demo` — play the `demo` local reef (seed one first with `node scripts/seed.mjs demo storm nest`; options: `storm`, `bloom`, `egg`, `nest`, `baby`, `life`, `bottle`, or a visitor like `rightwhale`; players Trey, Sam, Jo, PIN `1234`).
- `npm test` — runs `test/` in ~1–2s.
- `npm run ship` — runs tests, backs up live to `backups/`, deploys directly to production, and pushes committed changes via `reef-push.sh`. Add `-- --fast` for pure visual/CSS tweaks (skips tests & backup). Set `REEF_SKIP_SAVE=1` only if the live site is too broken to export.
- `npm run draft` — deploys to `preview--treys-reef.netlify.app` (for big UI/schema changes).
- `npm run go-live` — saves live reef and deploys to production.
- `npm run balance` — simulates months of play and prints balance stats.
- `npm run hammer -- <preview url>` — races real requests against a preview's `hammer` lab tank (refuses live).
- `npm run admin -- <site url> players | reset-pin "Sam" | remove-creature <id> | bottles | remove-bottle <id>`
- `npm run admin -- <site url> save | pull-snaps | snapshot | snapshots | restore <name or file>`

## Where things are
| What | File |
|---|---|
| **Every balance number** | `game/balance.mjs` |
| Log jokes | `game/lines.mjs` |
| Hour-by-hour simulation & `upgrade()` | `game/sim.mjs` |
| Group events (storm, algae bloom, mystery egg) | `game/events.mjs` |
| Breeding, nests, baby names | `game/breeding.mjs` |
| Friendships and grudges | `game/bonds.mjs` |
| Reef records | `game/records.mjs` |
| New player's first week | `game/firsts.mjs` |
| Personalities | `game/traits.mjs` |
| Dilemmas | `game/dilemmas.mjs` |
| Monthly chapters | `game/chapters.mjs` |
| Personality & chapter wording | `public/js/shared/story.js` |
| Chapter landmark drawings | `public/js/landmarks.js` |
| Field guide, shells, bottles, visitors (rules) | `game/guide.mjs` |
| Visitors, shell odds, prizes | `public/js/shared/finds.js` |
| Visitor, shell, bottle, prize drawings | `public/js/finds-art.js` |
| Sound (synthesized, off by default) | `public/js/sound.js` |
| Postcards, group photos, news card | `public/js/postcard.js`, `public/js/shared/news.js` |
| Player actions & daily limits | `game/rules.mjs` |
| Conflict-safe saving | `game/store.mjs` |
| Permanent copies, history, restore | `game/snapshots.mjs` |
| Requests, PINs, invite key | `game/api.mjs` |
| Animals, plants, decor lists | `public/js/shared/parts.js` |
| Drawings & tank scene | `public/js/art.js`, `public/js/scene.js` |
| Six places & palettes | `public/js/places.js` |
| Time-of-day lighting | `public/js/light.js` |
| Link preview image | `public/card.png` |
| Screens & styles | `public/js/main.js`, `public/css/reef.css` |
| Suggested names & plaques | `public/js/words.js` |

## How it holds together
- One saved document per reef. Writes use optimistic concurrency; conflicts replay on top of the newer save.
- No background server: the next visit replays missed hours from a saved seed, so everyone sees the same history.
- Live uses `reef-live`; previews share `reef-preview` (with a time machine). Add `?lab=name` before `#` on a preview URL for an isolated test tank (ignored on live).
- Free Legacy Netlify limits pause every site on the account if exceeded: tabs poll every 4 min, stop after 10 idle min, and requests are capped at 60/min.
- `.env` holds `REEF_KEY`, `REEF_SECRET`, and `REEF_ADMIN_KEY`. Keep it private; changing `REEF_SECRET` signs everyone out and breaks PINs.

## Copies of the reef
- Player actions are kept in `actions` until each daily snapshot archives them (then old logs >400 and graves >40 are trimmed).
- Whole reefs are saved as `snap/...` on each daily rollover and before any `VERSION` upgrade, restore, or wipe.
- `npm run admin -- <site> save` exports the live reef to `backups/` and verifies this code opens it; `pull-snaps` downloads any missing `snap/` copies.
- `npm run admin -- <site> restore <name or backups/file.json>` previews changes; add `yes` to apply. Restoring pauses elapsed time and drops players who joined after the snapshot.
- Raise `VERSION` in `game/sim.mjs` only for breaking save-format changes and convert old saves in `upgrade()`. Never commit `backups/` (contains scrambled PINs).

## Extending the game
- **Animal:** must live in Florida. Add to `SPECIES` in `public/js/shared/parts.js` and `ANIMALS` in `public/js/art.js`. Never reuse or remove an ID that a saved reef may hold.
- **Place:** add to `PLACES` in `public/js/places.js` (noon colors + `far`, `mid`, `near`, `front` painters).
- **Group event:** add to `EVENTS` in `game/events.mjs`, lines in `game/lines.mjs`, and wording in `EVENT` in `public/js/main.js`.
- **Dilemma:** add to `DILEMMAS` in `game/dilemmas.mjs` and lines in `game/lines.mjs`.
- **Chapter:** add to `CHAPTERS` in `public/js/shared/story.js` and drawing in `public/js/landmarks.js`.

Code: MIT License (`LICENSE`). Fonts: Barlow Condensed and Courier Prime, SIL Open Font License (`public/fonts/LICENSE.txt`).
