# The Reef

A shared aquarium for a few friends. Static page + one Netlify Function + Netlify Blobs.
Site: `treys-reef` (team `treyhemond`, Free legacy plan). Separate from treyhemond.netlify.app.

## Where things are
| What | File |
|---|---|
| **Every balance number** | `game/balance.mjs` |
| Log jokes | `game/lines.mjs` |
| Hour-by-hour simulation | `game/sim.mjs` |
| Group events (storm, algae bloom, mystery egg) | `game/events.mjs` |
| Breeding: mixing parents, nests, baby names | `game/breeding.mjs` |
| Friendships and grudges | `game/bonds.mjs` |
| Reef records | `game/records.mjs` |
| Postcards and group photos (drawn on the phone, nothing uploaded) | `public/js/postcard.js` |
| What players may do, daily limits | `game/rules.mjs` |
| Conflict-safe saving | `game/store.mjs` |
| Requests, PINs, invite key | `game/api.mjs` |
| Creature parts, plants, decor lists | `public/js/shared/parts.js` |
| Drawings | `public/js/art.js` (creatures, items), `public/js/scene.js` (tank) |
| Time-of-day and storm colors, who's at the porthole | `public/js/light.js` |
| Picture shown when the link is pasted in a chat (works once live) | `public/card.png` |
| Screens | `public/js/main.js`, `public/css/reef.css` |
| Suggested names and plaques | `public/js/words.js` |

## Commands
- `npm run dev` plays locally at http://localhost:8787/#k=dev with a throwaway reef
- `node scripts/seed.mjs demo storm nest` makes a local reef full of grown residents (options: `storm`, `bloom`, `egg`, `nest`,
  `baby`, `life`); play it with `REEF=demo`. Players Trey, Sam and Jo, PIN 1234
- `npm test` checks rules, races and days passing
- `npm run balance` simulates months of play and prints what the numbers do
- `npm run hammer -- <preview url>` races real requests at a preview, inside its own `hammer` test tank (refuses the live site)
- `npm run admin -- <site url> players | reset-pin "Sam" | remove-creature <id> | export`
- `npm run draft` publishes a preview. `npm run go-live` publishes for real.

## How it holds together
- The whole reef is one saved document. A save only succeeds if nobody else saved since it was read;
  otherwise the change is redone on top of theirs. Nothing is overwritten.
- No server runs between visits. The next visitor replays the missed hours from a saved random seed,
  so everyone gets the same history, and it is saved once.
- The published site uses the `reef-live` store. Every draft or preview shares `reef-preview`, which has
  a time machine and can be emptied. The live site has neither.
- Adding `?lab=anything` before the `#` in a preview link opens a separate test tank, so tests never touch
  the preview reef. The live site ignores it.
- Yesterday's reef is kept in seven rotating `backup-0`..`backup-6` entries in the same store.
- Netlify pauses **every** site on the account if a free limit is passed. An open tab checks in every
  4 minutes and stops after 10 idle minutes, and each connection is limited to 60 requests a minute.
- `.env` holds the invite key, signing secret and admin key (also set on Netlify). Keep it private.
  Changing `REEF_SECRET` signs everyone out and breaks every PIN.

## Adding another group event
Add an entry to `EVENTS` in `game/events.mjs`, its log lines in `game/lines.mjs`, and its wording in `EVENT` in
`public/js/main.js`.

Fonts: Barlow Condensed and Courier Prime, SIL Open Font License (`public/fonts/LICENSE.txt`).
