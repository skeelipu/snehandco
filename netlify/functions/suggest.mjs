import { getStore } from '@netlify/blobs';
import { json, readJson, cleanText } from './_shared/util.mjs';
import { randomBytes } from 'node:crypto';

// POST { text } -> { success }. Anonymous. Reviewed privately; never auto-published.
export default async (req) => {
  if (req.method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
  const body = await readJson(req);
  if (!body) return json({ success: false, error: 'bad_request' }, 400);
  if (body.website) return json({ success: true });
  const text = cleanText(body.text, 600);
  if (text.length < 5) return json({ success: false, error: 'too_short' }, 400);
  const store = getStore({ name: 'suggestions', consistency: 'strong' });
  const key = `${Date.now()}-${randomBytes(4).toString('hex')}`;
  await store.setJSON(key, { at: new Date().toISOString(), text });
  return json({ success: true });
};
