import { getStore } from '@netlify/blobs';
import { createApi } from '../../game/api.mjs';
import { blobBackend } from '../../game/store.mjs';

const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];

export default async (req, context) => {
  // Only the published site touches the friends' reef. Drafts, previews and anything
  // unrecognized get a separate store, so testing can't leak into the real one.
  const live = context.deploy?.context === 'production';
  // Automated tests ask for a tank of their own so they never disturb the one Trey is trying out.
  const lab = live ? null : /^[a-z0-9]{1,16}$/.exec(req.headers.get('x-reef-lab') ?? '')?.[0];
  const scope = live ? 'reef-live' : lab ? `reef-lab-${lab}` : 'reef-preview';
  const store = getStore({ name: scope, consistency: 'strong' });
  const handle = createApi({
    backend: blobBackend(store),
    env: { key: env('REEF_KEY'), secret: env('REEF_SECRET'), adminKey: env('REEF_ADMIN_KEY'), live, scope },
  });
  return handle(req);
};

export const config = {
  path: '/api/*',
  method: ['GET', 'POST'],
  // Going over the free plan's function allowance pauses every site on the account,
  // so nobody gets to hold the button down.
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 60 },
};
