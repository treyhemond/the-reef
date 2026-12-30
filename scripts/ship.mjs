// Fast direct-to-live deploy: `npm run ship` (add `-- --fast` to skip tests and backup for visual/CSS tweaks).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = '688f79c0-b837-454e-ac34-84ae3cb0d12d';
const LIVE = 'https://treys-reef.netlify.app';
const PUSH_SCRIPT = process.env.REEF_PUSH_SCRIPT ?? fileURLToPath(new URL('../../Agent Tools/reef-push.sh', import.meta.url));
const fast = process.argv.includes('--fast');

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
  if (res.error) throw res.error;
  if (res.status !== 0) process.exit(res.status ?? 1);
}

if (!fast) {
  console.log('1/3 Running tests...');
  run('npm', ['test']);

  if (process.env.REEF_SKIP_SAVE === '1') {
    console.log('2/3 SKIPPED saving live reef (REEF_SKIP_SAVE=1).');
  } else {
    console.log('2/3 Backing up live reef...');
    run('node', ['scripts/admin.mjs', LIVE, 'save']);
  }
} else {
  console.log('Fast mode: skipping tests and live backup.');
}

console.log(`${fast ? '1/1' : '3/3'} Deploying to production...`);
run('netlify', ['deploy', '--no-build', '--dir', 'public', '--functions', 'netlify/functions', '--site', SITE, '--prod']);

if (existsSync(PUSH_SCRIPT)) {
  console.log('Syncing committed changes to GitHub via reef-push.sh...');
  const shCmd = process.platform === 'win32' && existsSync('C:\\Program Files\\Git\\bin\\sh.exe')
    ? 'C:\\Program Files\\Git\\bin\\sh.exe'
    : 'sh';
  const push = spawnSync(shCmd, [PUSH_SCRIPT], { stdio: 'inherit' });
  if (push.error || push.status !== 0) {
    console.warn(`GitHub push warned or was skipped (${push.error ? push.error.message : `exit ${push.status}`}). Deploy already completed.`);
  } else {
    console.log('GitHub push completed.');
  }
}
