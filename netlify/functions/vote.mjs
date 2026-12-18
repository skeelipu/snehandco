import { getStore } from '@netlify/blobs';
import { POLLS } from './_shared/polls.mjs';
import { json, readJson, CLIENT_RE } from './_shared/util.mjs';

// POST { poll, option, client }  ->  { success, already }
export default async (req) => {
  if (req.method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
  const body = await readJson(req);
  if (!body) return json({ success: false, error: 'bad_request' }, 400);

  const { poll, option, client, website } = body;
  if (website) return json({ success: true, already: false }); // honeypot: pretend OK
  const cfg = POLLS[poll];
  if (!cfg || !cfg.options.includes(option) || !CLIENT_RE.test(client || '')) {
    return json({ success: false, error: 'invalid_vote' }, 400);
  }

  const store = getStore({ name: 'votes', consistency: 'strong' });
  const voteKey = `v/${poll}/${option}/${client}`;

  if (cfg.multi) {
    if (await store.get(voteKey)) return json({ success: true, already: true });
  } else {
    const idxKey = `i/${poll}/${client}`;
    const prior = await store.get(idxKey);
    if (prior) return json({ success: true, already: true, option: prior });
    await store.set(idxKey, option);
  }
  await store.set(voteKey, '1');
  const cKey = `c/${client}`; // distinct-voter register (no personal data)
  if (!(await store.get(cKey))) await store.set(cKey, '1');
  return json({ success: true, already: false });
};
