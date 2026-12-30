// Manual delivery and damage-return tracking.
import { mail } from './shop.js';
export const DELIVERY = ['Confirmed', 'Pickup booked', 'Picked up', 'Out for delivery', 'Delivered'];
const NEXT = { Requested: ['Approved', 'Rejected'], Approved: ['Picked up'], 'Picked up': ['Received'], Received: ['Refunded'] };
const WINDOW = 48 * 3600e3;

export async function ordersApi(req, env, path, me, q, json) {
  const post = req.method === 'POST';
  if (path === '/api/orders' && !post) {
    const all = me.admin && new URL(req.url).searchParams.has('all');
    const { results } = await (all ? q('SELECT o.*, i.phone, i.address FROM orders o LEFT JOIN order_info i ON i.order_id=o.id ORDER BY created DESC LIMIT 200') : q('SELECT o.*, i.phone FROM orders o LEFT JOIN order_info i ON i.order_id=o.id WHERE buyer=? ORDER BY created DESC', me.email)).all();
    return json(results.map((o) => {
      const open = o.status === 'Delivered' && Date.now() - o.delivered < WINDOW;
      const payout = o.status !== 'Delivered' || open ? 'Hold' : !o.ret || o.ret === 'Rejected' ? 'Release' : ['Requested', 'Approved', 'Picked up', 'Received'].includes(o.ret) ? 'Hold' : 'Cancel';
      return { ...o, canReturn: open && !o.ret, next: NEXT[o.ret] || [], ...(all && { payout }) };
    }));
  }
  if (path === '/api/orders/return' && post) {
    const f = await req.formData(), note = String(f.get('note') || '').trim(), photo = f.get('photo');
    if (note.length < 10 || !photo || photo.type !== 'image/jpeg' || photo.size > 1e6) return json({ error: 'Describe the damage and add a photo' }, 400);
    const pid = crypto.randomUUID();
    const r = await q("UPDATE orders SET ret='Requested', note=?, photo=? WHERE id=? AND buyer=? AND ret IS NULL AND status='Delivered' AND delivered>?",
      note.slice(0, 500), pid, String(f.get('id')), me.email, Date.now() - WINDOW).run();
    if (!r.meta.changes) return json({ error: 'Return window closed or already requested' }, 409);
    await q('INSERT INTO photos VALUES (?,?,?)', pid, 'return', await photo.arrayBuffer()).run();
    const info = await q('SELECT phone FROM order_info WHERE order_id=?', String(f.get('id'))).first();
    await Promise.all([me.email, env.ADMIN_EMAIL].map((to) => mail(env, to, `Return requested #${f.get('id')}`, `Buyer: ${me.email}, ${info?.phone || ''}\n${note.slice(0, 500)}`)));
    return json({ ok: true });
  }
  if (!me.admin || !post) return json({ error: 'Admin only' }, 403);
  const b = await req.json();
  const link = /^https:\/\//.test(b.link || '') ? String(b.link).slice(0, 300) : '';
  if (path === '/api/orders/update') {
    const o = await q('SELECT * FROM orders WHERE id=?', String(b.id)).first();
    if (!o) return json({ error: 'Not found' }, 404);
    if (o.status === 'Cancelled') return json({ error: 'Order is cancelled' }, 409);
    if (b.cancel) {
      if (o.status === 'Delivered') return json({ error: 'Already delivered' }, 409);
      await env.DB.batch([q("UPDATE orders SET status='Cancelled' WHERE id=?", o.id),
        q("UPDATE listings SET status='approved' WHERE status='sold' AND id=(SELECT listing_id FROM order_info WHERE order_id=?)", o.id)]);
    } else if (b.ret) {
      if (!NEXT[o.ret]?.includes(b.ret)) return json({ error: 'Step not allowed' }, 409);
      await q('UPDATE orders SET ret=?, reply=? WHERE id=?', b.ret, String(b.reply || '').slice(0, 300), o.id).run();
      await mail(env, o.buyer, `Return update #${o.id}`, `${o.item}: return ${b.ret}. ${String(b.reply || '').slice(0, 300)}`);
    } else {
      if (o.ret || !DELIVERY.includes(b.status)) return json({ error: 'Step not allowed' }, 409);
      await q('UPDATE orders SET status=?, courier=?, link=?, delivered=? WHERE id=?', b.status, String(b.courier || '').slice(0, 40), link,
        b.status === 'Delivered' ? o.delivered || Date.now() : null, o.id).run();
      if (b.status !== o.status) await mail(env, o.buyer, `Order #${o.id}: ${b.status}`, `${o.item}: ${b.status}. ${link}`);
    }
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}
