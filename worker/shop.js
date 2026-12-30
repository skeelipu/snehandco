// Real listings, buying, emails and the 90-day renewal check.
import { PRICING } from './pricing.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DAY = 864e5, SITE = 'https://snehandco.com';
const db = (env) => (sql, ...a) => env.DB.prepare(sql).bind(...a);

export async function mail(env, to, subject, textContent) {
  try {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ sender: { name: 'Sneh & Co', email: env.SENDER_EMAIL }, to: [{ email: to }], subject, textContent }) });
    if (!r.ok) console.log('mail failed', r.status);
    return r.ok;
  } catch (e) { console.log('mail failed', e.message); return false; }
}

const LIST = `SELECT m.*, l.status, (SELECT id FROM photos WHERE listing_id=l.id LIMIT 1) photo FROM listing_meta m JOIN listings l ON l.id=m.id WHERE l.status IN ('approved','sold') AND m.price IS NOT NULL`;

export async function catalogue(env, res, little) {
  const { results } = await db(env)(LIST + ' AND m.kind=? ORDER BY l.created DESC LIMIT 100', little ? 'little' : 'women').all();
  const cards = results.map((x, i) => `<article class="product-card rounded-md border bg-surface-container-lowest overflow-hidden flex flex-col" data-category="${little ? 'Sneh Little' : 'Sneh Everyday'}" data-subcategory="${esc(x.sub)}" data-age="${little ? esc(x.band) : ''}" data-brand="${esc(x.brand)}" data-size="${esc(x.size)}" data-colour="${esc(x.colour)}" data-location="${esc(x.location)}" data-condition="" data-price="${x.price}" data-order="${i + 1}">
<div class="aspect-[3/4] overflow-hidden relative"><a href="/product?id=${x.id}"><img class="w-full h-full object-cover" alt="${esc(x.title)}" src="/api/public-photo/${x.photo}"></a>
<button aria-label="Save ${esc(x.title)}" type="button" class="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface-container-lowest border"><span class="material-symbols-outlined">favorite_border</span></button></div>
<div class="p-3"><h3 class="font-title"><a href="/product?id=${x.id}">${esc(x.title)}</a></h3><p>${esc(x.brand)} · Size ${esc(x.size)}</p><p><strong>₹${x.price}</strong> ${x.status === 'sold' ? '<b style="color:#b3261e">SOLD</b>' : ''}</p></div></article>`).join('');
  return new HTMLRewriter().on('#product-grid', { element: (e) => { e.setInnerContent(cards, { html: true }); } }).transform(res);
}

export async function product(env, res, id) {
  const x = await db(env)(LIST + ' AND l.id=?', String(id)).first();
  const body = !x ? '<p style="padding:40px">This item is not available.</p>' : `<section style="max-width:560px;margin:0 auto;padding:24px;display:grid;gap:10px">
<img src="/api/public-photo/${x.photo}" alt="${esc(x.title)}" style="width:100%"><h1 style="font-size:28px">${esc(x.title)}</h1><p>${esc(x.brand)} · Size ${esc(x.size)} · ${esc(x.colour)}</p><p><strong>₹${x.price}</strong> + ₹${PRICING.buyerDelivery} delivery = <strong>₹${x.price + PRICING.buyerDelivery}</strong></p><p>Delivered within 48 hours in Bengaluru.</p>
<button aria-label="Save garment" type="button"><span class="material-symbols-outlined">favorite_border</span></button>
${x.status === 'sold' ? '<p><b style="color:#b3261e">SOLD</b></p>' : `<form id="buy-form" data-id="${x.id}" style="display:grid;gap:8px"><input name="phone" required placeholder="Mobile number"><textarea name="address" required placeholder="Delivery address in Bengaluru"></textarea><p>Pay on delivery. Returns only for undisclosed damage, within 48 hours.</p><button style="background:#3b2f2a;color:#fff;padding:12px">Place order</button></form>`}</section>`;
  return new HTMLRewriter().on('main', { element: (e) => { e.setInnerContent(body, { html: true }); } }).transform(res);
}

// Public photos and renewal replies (no sign-in).
export async function publicApi(req, env, path) {
  const q = db(env);
  const pid = path.match(/^\/api\/public-photo\/([\w-]+)$/)?.[1];
  if (pid) {
    const row = await q("SELECT p.bytes FROM photos p JOIN listings l ON l.id=p.listing_id WHERE p.id=? AND l.status IN ('approved','sold')", pid).first();
    return row ? new Response(new Uint8Array(row.bytes), { headers: { 'content-type': 'image/jpeg' } }) : new Response('Not found', { status: 404 });
  }
  if (path !== '/api/renew') return null;
  const t = new URL(req.url).searchParams.get('t') || '';
  const page = (h) => new Response(`<!doctype html><meta name="viewport" content="width=device-width"><body style="font-family:system-ui;padding:24px">${h}`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  const r = await q("SELECT r.listing_id, COALESCE(m.title,'your garment') title FROM renewals r JOIN listings l ON l.id=r.listing_id LEFT JOIN listing_meta m ON m.id=l.id WHERE r.token=? AND l.status IN ('pending','approved')", t).first();
  if (!r) return page('This link has expired.');
  if (req.method !== 'POST') return page(`<p>Still selling “${esc(r.title)}”?</p><form method="post"><button name="a" value="yes">Yes, keep listed</button> <button name="a" value="no">No, remove</button></form>`);
  const yes = (await req.formData()).get('a') === 'yes';
  await env.DB.batch([yes ? q('INSERT INTO listing_meta (id,renewed) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET renewed=excluded.renewed', r.listing_id, Date.now()) : q("UPDATE listings SET status='withdrawn' WHERE id=?", r.listing_id), q('DELETE FROM renewals WHERE token=?', t)]);
  return page(yes ? 'Kept listed for 90 more days.' : 'Listing removed.');
}

export async function buy(req, env, me, json) {
  const q = db(env), b = await req.json();
  const phone = String(b.phone || '').replace(/\D/g, ''), address = String(b.address || '').trim().slice(0, 300);
  if (!/^(91)?[6-9]\d{9}$/.test(phone) || address.length < 15) return json({ error: 'Enter a valid mobile number and full address' }, 400);
  const x = await q('SELECT m.title, m.price, l.email seller FROM listing_meta m JOIN listings l ON l.id=m.id WHERE l.id=?', String(b.id)).first();
  const sold = x && (await q("UPDATE listings SET status='sold' WHERE id=? AND status='approved'", String(b.id)).run()).meta.changes;
  if (!sold) return json({ error: 'Sorry, this item is sold or unavailable' }, 409);
  const id = crypto.randomUUID().slice(0, 8);
  await env.DB.batch([q("INSERT INTO orders (id,buyer,item,status,created) VALUES (?,?,?,'Confirmed',?)", id, me.email, `${x.title} · ₹${x.price + PRICING.buyerDelivery} incl. delivery`, Date.now()),
    q('INSERT INTO order_info VALUES (?,?,?,?)', id, String(b.id), phone, address)]);
  const what = `Order #${id}: ${x.title}. Item ₹${x.price} + delivery ₹${PRICING.buyerDelivery} = ₹${x.price + PRICING.buyerDelivery}, pay on delivery. Delivery within 48 hours.`;
  await Promise.all([
    mail(env, me.email, `Order placed #${id}`, `${what}\nTrack it: ${SITE}/orders`),
    mail(env, env.ADMIN_EMAIL, `New order #${id}`, `${what}\nBuyer: ${me.email}, ${phone}\n${address}\nSeller: ${x.seller}\n${SITE}/admin`),
    mail(env, x.seller, 'Your item is sold', `"${x.title}" is sold. We will contact you about pickup.`),
  ]);
  return json({ ok: true });
}

export async function renewalCheck(env) {
  const q = db(env);
  const { results } = await q(`SELECT l.id, COALESCE(m.title,'Your garment') title, l.email FROM listings l LEFT JOIN listing_meta m ON m.id=l.id WHERE l.status IN ('pending','approved') AND COALESCE(m.renewed,l.created)<? AND NOT EXISTS (SELECT 1 FROM renewals r WHERE r.listing_id=l.id) LIMIT 50`, Date.now() - 90 * DAY).all();
  for (const x of results) {
    const t = crypto.randomUUID();
    await q('INSERT INTO renewals VALUES (?,?,?)', t, x.id, Date.now()).run();
    if (!(await mail(env, x.email, 'Still selling on Sneh & Co?', `"${x.title}" has been listed for 90 days. Reply here: ${SITE}/api/renew?t=${t}`)))
      await q('DELETE FROM renewals WHERE token=?', t).run(); // retry tomorrow
  }
}
