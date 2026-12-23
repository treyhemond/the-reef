# Contributing

Pull requests are welcome: new animals, places, events, log jokes, fixes. For anything big, open an issue first.

## Set up
Needs Node 22 or newer. No accounts or keys.

1. Fork the repo and branch from `florida` (the main line of work; `main` is an old version).
2. `npm install`
3. `npm run dev`, then open http://localhost:8787/#k=dev for a throwaway reef on your own machine.
4. `npm test` before you open the pull request, against `florida`.

`README.md` says where everything lives, and how to add an animal, a place or an event.

## House rules
- Every creature must be a real animal found in Florida. Fresh and salt water may mix.
- Keep the look dark and the screen uncluttered.
- Never reuse or remove an id that a saved reef might hold.
- No trackers, outside scripts or new dependencies without asking first.
- Leave the live and preview sites alone: they hold real people's reefs. Test on your own machine.
- Never put an invite link, PIN or key in an issue or pull request.

`npm run draft`, `go-live`, `admin` and `hammer` need the owner's keys. Merging does not publish the site; the owner
does that by hand.
