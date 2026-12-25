// Cloudflare entry. Reuses netlify/functions unchanged.
import subscribe from '../netlify/functions/subscribe.js';
import vote from '../netlify/functions/vote.mjs';
import counts from '../netlify/functions/counts.mjs';
import survey from '../netlify/functions/survey.mjs';
import suggest from '../netlify/functions/suggest.mjs';
import adminExport from '../netlify/functions/admin-export.mjs';

const fns = { vote, counts, survey, suggest, 'admin-export': adminExport };

export default {
  async fetch(req, env) {
    const name = new URL(req.url).pathname.match(/^\/\.netlify\/functions\/([\w-]+)$/)?.[1];
    if (name === 'subscribe') {
      const r = await subscribe.handler({ httpMethod: req.method, body: await req.text() });
      return new Response(r.body, { status: r.statusCode, headers: r.headers });
    }
    if (fns[name]) return fns[name](req);
    return env.ASSETS.fetch(req);
  },
};
