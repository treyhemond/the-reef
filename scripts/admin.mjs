// Owner's tools. Uses the admin key in .env.
//   npm run admin -- <site> players
//   npm run admin -- <site> reset-pin "Sam"
//   npm run admin -- <site> remove-creature c1a
//   npm run admin -- <site> bottles
//   npm run admin -- <site> remove-bottle b1a
//   npm run admin -- <site> export            (saves a copy in backups/)
// <site> is a full address, e.g. https://treys-reef.netlify.app
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const [site, cmd, arg] = process.argv.slice(2);
if (!site?.startsWith('http') || !cmd) { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(1); }
const key = /localhost/.test(site) ? 'dev' : readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/^REEF_ADMIN_KEY=(.+)$/m)[1].trim();
const res = await fetch(`${site.replace(/\/$/, '')}/api/admin`, { method: 'POST', headers: { 'x-reef-admin': key, 'content-type': 'application/json' }, body: JSON.stringify({ do: cmd, name: arg, id: arg }) });
const data = await res.json();
if (!res.ok) { console.error(data.error); process.exit(1); }
if (cmd === 'export') {
  const dir = new URL('../backups/', import.meta.url); mkdirSync(dir, { recursive: true });
  const name = `reef-${new Date().toISOString().replace(/[:.]/g, '-')}.json`; writeFileSync(new URL(name, dir), JSON.stringify(data.result, null, 1)); console.log(`Saved backups/${name}`);
} else console.log(typeof data.result === 'string' ? data.result : JSON.stringify(data.result, null, 2));
