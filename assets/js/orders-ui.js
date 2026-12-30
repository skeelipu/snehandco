(function () {
  const call = async (url, body) => {
    const r = await fetch(url, body && { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
  };
  const el = (tag, text, css) => Object.assign(document.createElement(tag), { textContent: text || '', style: css || '' });
  const box = 'border:1px solid #bbb;border-radius:6px;padding:8px;margin:4px 8px 4px 0';
  const run = async (fn) => { try { await fn(); location.reload(); } catch (e) { alert(e.message); } };
  const select = (list, value) => { const s = el('select', '', box); list.forEach((x) => s.add(new Option(x, x))); if (value) s.value = value; return s; };
  const input = (placeholder, value) => Object.assign(el('input', '', box), { placeholder, value: value || '' });
  const button = (text, fn) => { const b = el('button', text, box + ';cursor:pointer'); b.onclick = () => run(fn); return b; };
  const jpeg = async (file) => {
    const img = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.75));
  };
  const root = document.getElementById('orders-root');
  const admin = root.dataset.admin === 'true';

  (async () => {
    let rows;
    try { rows = await call('/api/orders' + (admin ? '?all' : '')); }
    catch { root.innerHTML = '<p><a href="sign-in.html"><u>Sign in</u></a> to see your orders.</p>'; return; }
    root.textContent = '';
    if (!rows.length) root.append(el('p', 'No orders yet.'));
    for (const o of rows) {
      const card = el('article', '', 'border:1px solid #ccc;border-radius:8px;padding:14px;margin:12px 0');
      card.append(el('h3', `${o.item} · #${o.id}`, 'font-weight:600'), el('p', `Delivery: ${o.status}` + (o.courier ? ` (${o.courier})` : '')));
      const late = !['Delivered', 'Cancelled'].includes(o.status);
      if (late) card.append(el('p', `Deliver by ${new Date(o.created + 48 * 3600e3).toLocaleString('en-IN')}` + (admin && Date.now() > o.created + 48 * 3600e3 ? ' · OVERDUE' : '')));
      if (!admin && o.phone) card.append(el('p', 'Contact number: ' + o.phone));
      if (o.link) card.append(Object.assign(el('a', 'Track shipment', 'text-decoration:underline'), { href: o.link, target: '_blank', rel: 'noopener' }));
      if (o.ret) card.append(el('p', `Return: ${o.ret}` + (o.reply ? ` · ${o.reply}` : '')));
      if (admin) {
        card.append(el('p', `${o.buyer} · ${o.phone || ''} · ${o.address || ''}`), el('p', `Seller payout: ${o.status === 'Cancelled' ? 'None' : o.payout}`));
        if (o.status === 'Cancelled') { root.append(card); continue; }
        if (o.status !== 'Delivered') card.append(button('Cancel order and relist', () => call('/api/orders/update', { id: o.id, cancel: true })));
        if (o.ret) {
          card.append(el('p', 'Damage reported: ' + o.note), Object.assign(el('img'), { src: '/api/photo/' + o.photo, width: 160 }));
          const reply = input('Message to buyer'); if (o.next.length) card.append(reply);
          o.next.forEach((ret) => card.append(button(ret === 'Approved' ? 'Accept return' : ret === 'Rejected' ? 'Reject return' : 'Mark ' + ret, () => call('/api/orders/update', { id: o.id, ret, reply: reply.value }))));
        } else {
          const status = select(['Confirmed', 'Pickup booked', 'Picked up', 'Out for delivery', 'Delivered'], o.status);
          const courier = select(['', 'Porter', 'Delhivery', 'Shiprocket'], o.courier), link = input('Tracking link (https)', o.link);
          card.append(status, courier, link, button('Save', () => call('/api/orders/update', { id: o.id, status: status.value, courier: courier.value, link: link.value })));
        }
      } else if (o.canReturn) {
        const note = input('Damage not shown in listing'), file = Object.assign(el('input'), { type: 'file', accept: 'image/*' });
        card.append(el('p', 'Returns: undisclosed damage only, within 48 hours. No change of mind.'), note, file, button('Request return', async () => {
          if (!file.files[0]) throw new Error('Add a photo of the damage');
          const f = new FormData(); f.append('id', o.id); f.append('note', note.value); f.append('photo', await jpeg(file.files[0]), 'd.jpg');
          await call('/api/orders/return', f);
        }));
      }
      root.append(card);
    }
  })();
})();
