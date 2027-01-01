# The Reef

Shared aquarium game (`README.md` has commands & file map).

- **Netlify:** site `treys-reef` (`688f79c0-b837-454e-ac34-84ae3cb0d12d`).
  - Live: `treys-reef.netlify.app` (`reef-live` store).
  - Preview: `preview--treys-reef.netlify.app` (`reef-preview`; use `?lab=name` before `#` for test tanks).
  - Never touch `treyhemond.netlify.app`.
- **Free Legacy plan:** never switch to a credit plan (irreversible). Passing a free limit pauses every site on the account. Keep the 60 req/min rate limit, 4-min poll, and 10-min idle cutoff.
- **Deploy workflow:** iterate locally with `npm run dev` (add `?awake` on localhost for headless Playwright). Default to direct `npm run ship` (or `npm run ship -- --fast` for pure visual/CSS tweaks). Use `npm run draft` only for big UI/schema changes or when asked. Never use the Netlify connector (`deploy-site`), and do not create `live-N` tags or per-release memory notes.
- **GitHub (public):** `treyhemond/the-reef`, branch `florida`. Per-commit auto-push hook is disabled; `npm run ship` and daily `backup.ps1` push via `..\Agent Tools\reef-push.sh` with secret scanning. Keep the GitHub no-reply `user.email` (`140333264+treyhemond@users.noreply.github.com`). Never commit `.env` or `backups/`.
- **Design & data:** real Florida animals only (salt/fresh may mix); dark, uncluttered UI. Raise `VERSION` only on breaking save-format changes (triggers pre-conversion snapshot); never reuse or remove saved IDs.
- **8 GB PC:** run one headless browser at a time.
