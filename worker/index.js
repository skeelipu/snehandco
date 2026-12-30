// Cloudflare entry. Reuses netlify/functions unchanged.
import subscribe from '../netlify/functions/subscribe.js';
import vote from '../netlify/functions/vote.mjs';
import counts from '../netlify/functions/counts.mjs';
import survey from '../netlify/functions/survey.mjs';
import suggest from '../netlify/functions/suggest.mjs';
import adminExport from '../netlify/functions/admin-export.mjs';

import { api, session } from './app.js';

import { catalogue, product, renewalCheck } from './shop.js';

const fns = { vote, counts, survey, suggest, 'admin-export': adminExport };

export default {
  async scheduled(event, env) {
    await renewalCheck(env);
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', { status: 400 }); }
    if (path.startsWith('/api/')) return api(req, env, path);
    if (/^\/+admin(\.html)?\/*$/i.test(path) && !(await session(req, env))?.admin) return Response.redirect(url.origin + '/sign-in?next=admin', 302);
    const name = url.pathname.match(/^\/\.netlify\/functions\/([\w-]+)$/)?.[1];
    if (name === 'subscribe') {
      const r = await subscribe.handler({ httpMethod: req.method, body: await req.text() });
      return new Response(r.body, { status: r.statusCode, headers: r.headers });
    }
    if (fns[name]) return fns[name](req);
    const page = path.match(/^\/(catalogue_women|catalogue_little|product)(\.html)?$/)?.[1];
    if (page && req.method === 'GET') {
      if (page === 'product' && !url.searchParams.get('id')) return Response.redirect(url.origin + '/catalogue_women', 302);
      const res = await env.ASSETS.fetch(new Request(url.origin + '/' + page)); // no cache headers, always render fresh
      return page === 'product' ? product(env, res, url.searchParams.get('id')) : catalogue(env, res, page === 'catalogue_little');
    }
    return env.ASSETS.fetch(req);
  },
};
