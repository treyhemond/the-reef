# The Reef

A shared tank of real Florida animals, fresh and salt water mixed, for a few friends. Static page + one Netlify Function + Netlify Blobs.
Site: `treys-reef` (team `treyhemond`, Free legacy plan). Separate from treyhemond.netlify.app.
The reef itself is invite only, but the code is open: see [CONTRIBUTING.md](CONTRIBUTING.md) to run your own copy or send a change.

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
| A new player's first week | `game/firsts.mjs` |
| Personalities (what each one changes) | `game/traits.mjs` |
| Dilemmas: what an animal gets up to, and the two answers | `game/dilemmas.mjs` |
| Monthly chapters: the goal, who helped, how it ends | `game/chapters.mjs` |
| Names and wording of personalities and chapters | `public/js/shared/story.js` |
| Drawings of what chapters leave behind | `public/js/landmarks.js` |
| Field guide, shells, bottles, rare visitors (rules) | `game/guide.mjs` |
| Visitors and their seasons, shell odds, prizes | `public/js/shared/finds.js` |
| Drawings of visitors, shells, bottles, prizes | `public/js/finds-art.js` |
| Sound (made on the device, no audio files, off by default) | `public/js/sound.js` |
| Postcards, group photos and the news card (drawn on the phone, nothing uploaded) | `public/js/postcard.js` |
| What counts as news | `public/js/shared/news.js` |
| What players may do, daily limits | `game/rules.mjs` |
| Conflict-safe saving | `game/store.mjs` |
| Permanent copies, history, restoring | `game/snapshots.mjs` |
| Requests, PINs, invite key | `game/api.mjs` |
| Animals (diet, colorings, facts), plants, decor lists | `public/js/shared/parts.js` |
| Drawings | `public/js/art.js` (creatures, items), `public/js/scene.js` (tank and gestures) |
| The six places (scenery, colors at every hour) | `public/js/places.js` |
| What time of day it is in the tank | `public/js/light.js` |
| Picture shown when the link is pasted in a chat (works once live) | `public/card.png` |
| Screens | `public/js/main.js`, `public/css/reef.css` |
| Suggested names and plaques | `public/js/words.js` |

## Commands
- `npm run dev` plays locally at http://localhost:8787/#k=dev with a throwaway reef
- `node scripts/seed.mjs demo storm nest` makes a local reef full of grown residents (options: `storm`, `bloom`, `egg`, `nest`,
  `baby`, `life`, `bottle`, or a visitor such as `rightwhale`); play it with `REEF=demo`. Players Trey, Sam and Jo, PIN 1234
- `npm test` checks everything in `test/` (rules, days passing, the log, players, races, new features) in about 5 seconds
- `npm run balance` simulates months of play and prints what the numbers do. To run it in two halves side by side:
  `npm run balance -- 60 1/2` and `npm run balance -- 60 2/2`
- `npm run hammer -- <preview url>` races real requests at a preview, inside its own `hammer` test tank (refuses the live site)
- `npm run admin -- <site url> players | reset-pin "Sam" | remove-creature <id> | bottles | remove-bottle <id>`
- `npm run admin -- <site url> save | snapshot | snapshots | restore <name or file>`: see "Copies of the reef"
- `npm run draft` publishes a preview. `npm run go-live` publishes for real. Both save that site's reef first.

## How it holds together
- The whole reef is one saved document. A save only succeeds if nobody else saved since it was read;
  otherwise the change is redone on top of theirs. Nothing is overwritten.
- No server runs between visits. The next visitor replays the missed hours from a saved random seed,
  so everyone gets the same history, and it is saved once.
- The published site uses the `reef-live` store. Every draft or preview shares `reef-preview`, which has
  a time machine and can be emptied. The live site has neither.
- Adding `?lab=anything` before the `#` in a preview link opens a separate test tank, so tests never touch
  the preview reef. The live site ignores it.
- Netlify pauses **every** site on the account if a free limit is passed. An open tab checks in every
  4 minutes and stops after 10 idle minutes, and each connection is limited to 60 requests a minute.
- `.env` holds the invite key, signing secret and admin key (also set on Netlify). Keep it private.
  Changing `REEF_SECRET` signs everyone out and breaks every PIN.

## Copies of the reef
Nothing here is ever overwritten or deleted by the game.
- **Every action** is noted in the reef's `actions`: who, what they asked for, and how it went. Each daily copy takes that
  day's actions with it, and only then does the reef start a new list and let go of log lines past 400 and graves past 40.
- **Whole reefs** are kept as `snap/...`: the last save of each day, and one right before any conversion to a new save
  format, any restore and any wipe. If the copy can't be stored, the change doesn't happen.
- **Before publishing**, `draft` and `go-live` copy that site's reef and snapshots into `backups/` and check that the new code
  opens it with nobody missing. If not, nothing is published. If the site is too broken to answer, set `REEF_SKIP_SAVE=1`.
- **Restoring:** `npm run admin -- <site url> restore <name>` (from `snapshots`) or `restore backups/<file>.json` shows what
  would change; add `yes` to do it. The reef carries on as if paused: nobody ages or starves for the time in between.
  Players who joined after the copy was made aren't in it, and have to join again.
- **Changing the save format:** raise `VERSION` and convert the old shape in `upgrade` (`game/sim.mjs`). Without a new
  `VERSION`, no copy is made at conversion. Older code refuses to open a newer save.
- Snapshots hold scrambled PINs, so they never go in git.

## Touching the tank
Tap ripples, drag looks around (or stirs the water, when the whole tank already fits), press and hold calls them over, holding a resident pets it, two
fingers zoom (Ctrl and the wheel with a mouse). All of it is local to the screen: nothing is sent, saved or spent.
Feed, then touch the water, is the one gesture that costs an action.

## Free every day
Neither of these costs an action. Limits are in `game/balance.mjs`.
- **Shells:** three are buried for each player each day. Tap the mound.
- **Bottle:** one short note a day. It floats for three days, then it is gone.

The field guide belongs to the whole reef: animals kept, shells found, visitors seen, each with who was first.
Filling it unlocks four decorations (`PRIZES`). A rare visitor passes through behind the reef in its real Florida
season. It touches nothing, and only counts if somebody was there to see it.

## A new player's first week
Three things are certain instead of left to chance: the first thing they dig up is new to the reef, one of their
animals goes missing and comes back, and there is a group event if they haven't seen one. Never a hurricane, and
nothing starts unless somebody has visited in the last day. Numbers are in `game/balance.mjs`.

## Personalities and dilemmas
Every animal has one trait (greedy, clingy, grumpy and so on). It shifts a few odds, shows on the animal's card, and
decides what trouble it gets into. Every few days one of a player's animals does something, and that player gets two
choices. Answering is free. After three days without an answer, the animal decides for itself. No answer can kill an
animal outright. What happened stays on its card (the last three), and on its gravestone.

To add one, add an entry to `DILEMMAS` in `game/dilemmas.mjs` and its log lines in `game/lines.mjs`.

## Monthly chapters
One shared goal at a time, picked by the season. Ordinary actions count toward it, and the ones that suit the chapter
count triple. The goal is sized to how many people have played in the last two weeks. It comes down if people drift
off, but never finishes by itself. A chapter that starts late in a month runs through the next one too.
Finishing leaves a landmark (or a manatee) in the tank for good, with a small permanent effect. An unfinished chapter
keeps the stage it reached. Then comes a recap, and after a week's rest the next one starts. Everything is under
Story in the reef book.

To add one, add an entry to `CHAPTERS` in `public/js/shared/story.js` and a drawing in `public/js/landmarks.js`.

## Group events
The turns needed depend on how many people were active in the last three days. If some drift off, the number comes
down, but the last turn always has to be taken by somebody.

"Send today's news to the group chat" (the report on the way in, the log, and any event) draws the day's biggest
log lines and any event that needs help. The invite link is never in the picture.

## Places
Mangroves, Spring, Coral reef, Shipwreck, Cypress swamp and Under the pier. Each player picks their own view with the
picture button; it is remembered on that device (`reef.place`) and never sent anywhere. Animals, decorations and rules
are the same in all of them.

To add one, add an entry to `PLACES` in `public/js/places.js`: noon colors plus four painters, `far`, `mid`, `near`
(ground level, with something big at each end for couples to hide behind) and `front` (blurred, close to the glass).
Dawn, dusk, night and storm colors are worked out from the noon ones.

## Adding an animal
It has to live in Florida. Add an entry to `SPECIES` in `public/js/shared/parts.js` and a drawing with the same id
to `ANIMALS` in `public/js/art.js`. Never reuse or remove an id that a saved reef might hold.

## History
`main` is the version before Florida; the rework is on `florida`. Reefs saved before then are
converted the first time they open (`upgrade` in `game/sim.mjs`): each made-up creature becomes its nearest real relative.

## Adding another group event
Add an entry to `EVENTS` in `game/events.mjs`, its log lines in `game/lines.mjs`, and its wording in `EVENT` in
`public/js/main.js`.

Code: MIT License (`LICENSE`). Fonts: Barlow Condensed and Courier Prime, SIL Open Font License (`public/fonts/LICENSE.txt`).
