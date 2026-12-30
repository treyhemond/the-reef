// Owner's tools. Uses the admin key in .env.
//   npm run admin -- <site> players
//   npm run admin -- <site> reset-pin "Sam"
//   npm run admin -- <site> remove-creature c1a
//   npm run admin -- <site> bottles
//   npm run admin -- <site> remove-bottle b1a
// Copies of the reef:
//   npm run admin -- <site> save              (whole reef into backups/, and checks this code can open it)
//   npm run admin -- <site> pull-snaps        (copies the site's permanent snapshots into backups/<host>/)
//   npm run admin -- <site> snapshot          (keeps a permanent copy on the site)
//   npm run admin -- <site> snapshots         (lists the site's permanent copies)
//   npm run admin -- <site> restore <name>    (or a file: backups/....json. Shows what would change; add yes to do it)
// <site> is a full address, e.g. https://treys-reef.netlify.app
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { checkSave } from '../game/snapshots.mjs';

const [site, cmd, arg, yes] = process.argv.slice(2);
if (!site?.startsWith('http') || !cmd) { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\nimport')[0]); process.exit(1); }
const key = /localhost/.test(site) ? 'dev' : readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/^REEF_ADMIN_KEY=(.+)$/m)[1].trim();
const fail = (why) => { console.error(why); process.exit(1); };
async function ask(body) {
  const res = await fetch(`${site.replace(/\/$/, '')}/api/admin`, { method: 'POST', headers: { 'x-reef-admin': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `The site answered ${res.status} without an explanation.` }));
  if (!res.ok) throw Object.assign(new Error(data.error), { code: data.code });
  return data.result;
}

const dir = new URL('../backups/', import.meta.url);
const host = new URL(site).host.replace(/\W+/g, '-');

async function saveReef() {
  const state = await ask({ do: 'export' });
  if (!state) return console.log('Nothing to save: that reef is empty.');
  mkdirSync(dir, { recursive: true });
  const name = `reef-${host}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`, file = new URL(name, dir), text = JSON.stringify(state, null, 1);
  writeFileSync(file, text);
  console.log(`Saved backups/${name}: ${Object.keys(state.players).length} players, ${state.creatures.length} creatures, ${state.log.length} log lines`);
  checkSave(state, Date.now());
  console.log('Checked: this version of the game opens it with nobody missing.');
}

/** Copies the site's permanent snapshots this PC doesn't have yet. */
async function saveSnapshots() {
  const here = new URL(`${host}/`, dir);
  const names = await ask({ do: 'snapshots' }).catch((err) => { if (/Unknown admin command/.test(err.message)) return null; throw err; });
  if (!names) return console.log('That site is older than permanent snapshots, so there are none to copy yet.');
  mkdirSync(here, { recursive: true });
  const missing = names.filter((n) => !existsSync(new URL(`${n}.json`, here)));
  for (const n of missing) {
    const text = JSON.stringify(await ask({ do: 'read', name: n }));
    if (text === 'null') throw new Error(`Couldn’t read the snapshot ${n}.`);
    writeFileSync(new URL(`${n}.json`, here), text);
    if (missing.length > 40) await new Promise((r) => setTimeout(r, 1100)); // the site allows 60 requests a minute
  }
  console.log(`Snapshots: ${missing.length} new, ${names.length} in all.`);
}

try {
  if (cmd === 'save' || cmd === 'export') {
    // For publishing a fix when the site is too broken to answer.
    if (process.env.REEF_SKIP_SAVE === '1') console.log('SKIPPED saving the reef first (REEF_SKIP_SAVE=1).');
    else await saveReef();
  } else if (cmd === 'pull-snaps') {
    await saveSnapshots();
  } else {
    const body = { do: cmd, name: arg, id: arg };
    if (cmd === 'restore') {
      if (!arg) fail('Restore which one? See: snapshots');
      if (arg.endsWith('.json')) body.state = JSON.parse(readFileSync(arg, 'utf8'));
      body.yes = yes === 'yes';
    }
    const result = await ask(body);
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2));
    if (cmd === 'restore' && !body.yes) console.log('\nNothing changed yet. Add yes at the end to do it.');
  }
} catch (err) { fail(`STOPPED: ${err.message}`); }
