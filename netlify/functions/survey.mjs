import { getStore } from '@netlify/blobs';
import { SURVEYS } from './_shared/polls.mjs';
import { json, readJson, cleanText } from './_shared/util.mjs';
import { randomBytes } from 'node:crypto';

// POST { type: 'little'|'everyday', answers: {...} } -> { success }
// Stored anonymously: no contact details, no client id, no IP.
export default async (req) => {
  if (req.method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
  const body = await readJson(req);
  if (!body) return json({ success: false, error: 'bad_request' }, 400);
  if (body.website) return json({ success: true });

  const spec = SURVEYS[body.type];
  const a = body.answers;
  if (!spec || !a || typeof a !== 'object') return json({ success: false, error: 'invalid_survey' }, 400);

  const clean = {};
  let answered = 0;
  for (const [field, allowed] of Object.entries(spec.single)) {
    if (a[field] === undefined || a[field] === '') continue;
    if (!allowed.includes(a[field])) return json({ success: false, error: `invalid_${field}` }, 400);
    clean[field] = a[field];
    answered++;
  }
  for (const [field, allowed] of Object.entries(spec.multi)) {
    if (!Array.isArray(a[field]) || !a[field].length) continue;
    const vals = [...new Set(a[field])];
    if (vals.some((v) => !allowed.includes(v))) return json({ success: false, error: `invalid_${field}` }, 400);
    clean[field] = vals;
    answered++;
  }
  for (const field of spec.text) {
    const t = cleanText(a[field], 500);
    if (t) { clean[field] = t; answered++; }
  }
  if (answered < 1) return json({ success: false, error: 'empty_survey' }, 400);

  const store = getStore({ name: 'surveys', consistency: 'strong' });
  const key = `s/${body.type}/${Date.now()}-${randomBytes(4).toString('hex')}-${answered}`;
  await store.setJSON(key, { type: body.type, at: new Date().toISOString(), answers: clean });
  return json({ success: true });
};
