import { getStore } from '@netlify/blobs';
import { POLLS } from './_shared/polls.mjs';
import { json, listKeys } from './_shared/util.mjs';
import { timingSafeEqual } from 'node:crypto';

// GET with header  Authorization: Bearer <ADMIN_TOKEN>
// Optional ?type=suggestions | surveys | polls   (default: everything)
export default async (req) => {
  const token = process.env.ADMIN_TOKEN || '';
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(token), b = Buffer.from(given);
  if (!token || a.length !== b.length || !timingSafeEqual(a, b)) {
    return json({ error: 'unauthorized' }, 401);
  }
  const type = new URL(req.url).searchParams.get('type') || 'all';
  const out = {};

  if (type === 'all' || type === 'suggestions') {
    const s = getStore({ name: 'suggestions', consistency: 'strong' });
    out.suggestions = [];
    for (const k of await listKeys(s, '')) out.suggestions.push(await s.get(k, { type: 'json' }));
  }
  if (type === 'all' || type === 'surveys') {
    const s = getStore({ name: 'surveys', consistency: 'strong' });
    out.surveys = [];
    for (const k of await listKeys(s, 's/')) out.surveys.push(await s.get(k, { type: 'json' }));
  }
  if (type === 'all' || type === 'polls') {
    const s = getStore({ name: 'votes', consistency: 'strong' });
    const tally = {};
    for (const k of await listKeys(s, 'v/')) {
      const [, poll, option] = k.split('/');
      if (!POLLS[poll]) continue;
      tally[poll] = tally[poll] || {};
      tally[poll][option] = (tally[poll][option] || 0) + 1;
    }
    out.polls = tally; // raw, ignores the public 20-vote threshold
  }
  return json({ success: true, ...out });
};
