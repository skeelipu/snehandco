import { PRICING, quote } from './pricing.js';
import { ordersApi } from './orders-api.js';
import { publicApi, buy } from './shop.js';
// Email-OTP accounts, listings with photos, admin. All data in D1.
const json = (d, status = 200, headers = {}) => Response.json(d, { status, headers });
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function session(req, env) {
  const t = req.headers.get('cookie')?.match(/(?:^|; )sid=([\w-]+)/)?.[1];
  if (!t) return null;
  const email = await env.DB.prepare('SELECT email FROM sessions WHERE token=? AND expires>?').bind(await sha(t), Date.now()).first('email');
  return email && { email, admin: email === env.ADMIN_EMAIL.toLowerCase() };
}
export async function api(req, env, path) {
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const post = req.method !== 'GET';
  const open = await publicApi(req, env, path);
  if (open) return open;
  if (post && req.headers.get('origin') !== new URL(req.url).origin) return json({ error: 'Bad origin' }, 403);
  if (path === '/api/pricing') return json(PRICING);
  if (path === '/api/quote') { const s = new URL(req.url).searchParams; return json(quote(+s.get('original'), s.get('used'), +s.get('price'), s.get('kind'))); }
  if (path === '/api/otp/send' && post) {
    const email = String((await req.json()).email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid email' }, 400);
    const now = Date.now();
    if (await q('SELECT 1 FROM otps WHERE email=? AND sent>?', email, now - 60000).first()) return json({ error: 'Wait one minute' }, 429);
    if ((await q('SELECT COUNT(*) n FROM otps WHERE sent>?', now - 864e5).first('n')) >= 100) return json({ error: 'Daily limit reached' }, 429);
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'Sneh & Co', email: env.SENDER_EMAIL }, to: [{ email }], subject: 'Your Sneh & Co code', textContent: `Your code: ${code}. Valid 10 minutes.` }) });
    if (!r.ok) return json({ error: 'Email could not be sent' }, 502);
    await q('INSERT OR REPLACE INTO otps VALUES (?,?,?,0)', email, await sha(email + code), now).run();
    return json({ ok: true });
  }
  if (path === '/api/otp/verify' && post) {
    const b = await req.json(), email = String(b.email || '').trim().toLowerCase();
    const row = await q('UPDATE otps SET tries=tries+1 WHERE email=? AND tries<5 AND sent>? RETURNING hash', email, Date.now() - 600000).first();
    if (!row || row.hash !== (await sha(email + b.code))) return json({ error: 'Wrong or expired code' }, 401);
    const token = crypto.randomUUID();
    await env.DB.batch([q("UPDATE otps SET hash='' WHERE email=?", email),
      q('INSERT OR IGNORE INTO users VALUES (?,?,?)', email, String(b.name || '').slice(0, 80), Date.now()),
      q('INSERT INTO sessions VALUES (?,?,?)', await sha(token), email, Date.now() + 2592e6)]);
    return json({ ok: true, admin: email === env.ADMIN_EMAIL.toLowerCase() }, 200, { 'set-cookie': `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` });
  }
  const me = await session(req, env);
  if (!me) return json({ error: 'Sign in first' }, 401);
  if (path === '/api/me') return json(me);
  if (path === '/api/buy' && post) return buy(req, env, me, json);
  if (path === '/api/orders' || path.startsWith('/api/orders/')) return ordersApi(req, env, path, me, q, json);
  if (path === '/api/wishlist') {
    if (!post) return json({ items: JSON.parse((await q('SELECT items FROM wishlists WHERE email=?', me.email).first('items')) || '[]') });
    const items = [...new Set((await req.json()).items)].slice(0, 100).map((x) => String(x).slice(0, 120));
    await q('INSERT OR REPLACE INTO wishlists VALUES (?,?)', me.email, JSON.stringify(items)).run();
    return json({ ok: true });
  }
  if (path === '/api/listings' && post) {
    const f = await req.formData(), photos = f.getAll('photo');
    if (!photos.length || photos.length > 4 || photos.some((p) => p.type !== 'image/jpeg' || p.size > 1e6)) return json({ error: 'Add 1 to 4 photos' }, 400);
    if ((await q('SELECT COUNT(*) n FROM listings WHERE email=? AND created>?', me.email, Date.now() - 864e5).first('n')) >= 10) return json({ error: 'Daily limit reached' }, 429);
    const original = +f.get('original'), used = String(f.get('used')), price = +f.get('price'), m = quote(original, used, price, String(f.get('kind')));
    if (!m.ok) return json({ error: `Price not allowed. Maximum ₹${m.max}` }, 400);
    const flags = await check(env, photos.slice(0, 2));
    const id = crypto.randomUUID();
    const rows = [q("INSERT INTO listings VALUES (?,?,?,'pending',?)", id, me.email, `PRICE ₹${price} | original ₹${original} (${used}) | fee ₹${m.commission} | delivery ₹${m.delivery} | payout ₹${m.payout}\nAI CHECK: ${flags || 'no issues seen'}\n` + String(f.get('details')).slice(0, 4000), Date.now())];
    for (const p of photos) rows.push(q('INSERT INTO photos VALUES (?,?,?)', crypto.randomUUID(), id, await p.arrayBuffer()));
    const t = (k) => String(f.get(k) || '').slice(0, 80);
    rows.push(q('INSERT INTO listing_meta VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, t('title') || 'Pre-loved garment', t('brand'), t('size'), t('colour'), t('location'), t('sub'), t('band'), t('kind'), price, Date.now()));
    await env.DB.batch(rows);
    return json({ ok: true, flags });
  }
  if (!me.admin) return json({ error: 'Admin only' }, 403);
  if (path === '/api/listings') return json((await q('SELECT l.*, (SELECT group_concat(id) FROM photos WHERE listing_id=l.id) photos FROM listings l ORDER BY created DESC LIMIT 100').all()).results);
  if (path === '/api/review' && post) {
    const { id, status } = await req.json();
    if (!['approved', 'rejected'].includes(status)) return json({ error: 'Bad status' }, 400);
    await q("UPDATE listings SET status=? WHERE id=? AND status IN ('pending','approved','rejected')", status, id).run();
    return json({ ok: true });
  }
  const pid = path.match(/^\/api\/photo\/([\w-]+)$/)?.[1];
  const row = pid && (await q('SELECT bytes FROM photos WHERE id=?', pid).first());
  return row ? new Response(new Uint8Array(row.bytes), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private' } }) : json({ error: 'Not found' }, 404);
}

// Advisory only: admin always decides.
async function check(env, photos) {
  try {
    const content = [{ type: 'text', text: 'Inspect these used clothing photos. List visible stains, holes, tears, heavy fading or pilling, or unclear photos, in under 30 words. If none, reply only OK.' }];
    for (const p of photos) {
      let bin = ''; for (const b of new Uint8Array(await p.arrayBuffer())) bin += String.fromCharCode(b);
      content.push({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + btoa(bin) } });
    }
    const r = await env.AI.run('@cf/google/gemma-4-26b-a4b-it', { messages: [{ role: 'user', content }], max_tokens: 1000 });
    const out = (r.choices?.[0]?.message?.content || r.response || '').trim();
    if (!out) return 'AI check unavailable';
    return /^ok\.?$/i.test(out) ? '' : out.slice(0, 300);
  } catch (e) { console.log('AI check failed', e.message); return 'AI check unavailable'; }
}
