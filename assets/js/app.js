(function () {
  const $ = (id) => document.getElementById(id);
  const page = location.pathname.replace(/^\/|\.html$/g, '');
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const call = async (url, body) => {
    const r = await fetch(url, body && { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) });
    const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
  };

  // Wishlist: kept in this browser.
  const read = () => { try { return JSON.parse(localStorage.getItem('sneh-saved')) || []; } catch { return []; } };
  const itemName = (b) => { const l = b.getAttribute('aria-label') || ''; return l === 'Save garment' ? document.querySelector('h1')?.textContent.trim() : l.match(/^Save (.+)/)?.[1]; };
  const paint = () => {
    const saved = read();
    document.querySelectorAll('button[aria-label^="Save "]').forEach((b) => {
      const on = saved.includes(itemName(b)), icon = b.querySelector('.material-symbols-outlined');
      b.setAttribute('aria-pressed', on);
      if (icon) { icon.style.fontVariationSettings = `'FILL' ${on ? 1 : 0}`; icon.style.color = on ? '#b3261e' : ''; }
    });
    if ($('saved-count-badge')) { $('saved-count-badge').textContent = saved.length; $('saved-count-badge').classList.toggle('hidden', !saved.length); }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.getAttribute('aria-label') === 'Saved garments') { stop(e); alert(read().join('\n') || 'Nothing saved yet'); return; }
    const n = itemName(b);
    if (n) { stop(e); const s = read(); try { localStorage.setItem('sneh-saved', JSON.stringify(s.includes(n) ? s.filter((x) => x !== n) : [...s, n])); } catch {} paint(); }
    if (b.id === 'pay-btn') { stop(e); alert('Payments are not open yet. No order placed.'); }
  }, true);
  paint();

  // Sign in / sign up with an emailed code.
  const start = $('step-phone') || $('step-signup');
  if (start) {
    const up = start.id === 'step-signup';
    const input = up ? start.querySelector('input[type=email]') : $('mobile-input');
    ['type', 'pattern', 'maxlength', 'inputmode'].forEach((a) => input.removeAttribute(a));
    Object.assign(input, { type: 'email', required: true, placeholder: 'Email address (code sent here)' });
    if (!up) { const l = start.querySelector('label'); if (l && !l.contains(input)) l.textContent = 'Email address'; [...input.parentElement.children].forEach((c) => { if (c !== input && c.textContent.includes('+91')) c.remove(); }); }
    document.querySelectorAll('button').forEach((b) => { if (/WhatsApp/.test(b.textContent)) b.hidden = true; });
    let email;
    document.addEventListener('submit', async (e) => {
      if (e.target !== start && e.target.id !== 'step-otp') return;
      stop(e);
      try {
        if (e.target === start) {
          email = input.value.trim(); await call('/api/otp/send', { email });
          start.classList.add('hidden'); $('step-otp').classList.remove('hidden'); $('otp-target').textContent = email;
        } else {
          const code = [...e.target.querySelectorAll('input')].map((i) => i.value).join('');
          const d = await call('/api/otp/verify', { email, code, name: $('signup-name')?.value });
          const next = new URLSearchParams(location.search).get('next');
          location.href = next === 'submit-listing' ? '/submit-listing' : d.admin ? '/admin' : '/';
        }
      } catch (err) { alert(err.message); }
    }, true);
  }

  // Garment submission with real photo upload.
  if (page === 'submit-listing') {
    call('/api/me').catch(() => { location.href = '/sign-in?next=submit-listing'; });
    const pick = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, id: 'photos' });
    const label = document.createElement('label'); label.textContent = 'Upload 1 to 4 photos: '; label.style.cssText = 'display:block;margin:16px 0;font-weight:600'; label.append(pick);
    $('step-3').prepend(label);
    const shrink = async (file) => {
      const img = await createImageBitmap(file), k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: img.width * k, height: img.height * k });
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.75));
    };
    const s2 = $('step-2');
    const [sub, age] = s2.querySelectorAll('select');
    const [price, original] = s2.querySelectorAll('input[type=number]');
    const fill = (el, list) => { el.innerHTML = list.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); };
    const used = document.createElement('select'); used.className = price.className;
    fill(used, [['lt3', 'Used under 3 months'], ['m3to6', 'Used 3 to 6 months'], ['gt6', 'Used over 6 months']]);
    [...s2.querySelectorAll('input[type=text]')].find((i) => i.value === '1 year')?.replaceWith(used);
    const kids = () => document.querySelector('#step-1 input[value="Sneh Little"]').checked;
    const groups = () => {
      fill(sub, (kids() ? ['Baby and toddler clothing', 'Everyday clothing', 'Festive wear'] : ['Everyday', 'Maternity', 'Nursing']).map((x) => [x, x]));
      fill(age, (kids() ? ['0-3 months', '3-6 months', '6-9 months', '9-12 months', '1-2 years', '2-4 years', '4-6 years', '6-9 years', '9-12 years'] : ['Adult']).map((x) => [x, x]));
    };
    const note = document.createElement('p'); note.style.cssText = 'font-weight:600;margin:12px 0'; s2.append(note);
    const calc = async () => {
      const q = await call('/api/quote?' + new URLSearchParams({ original: original.value, used: used.value, price: price.value, kind: kids() ? 'little' : 'women' }));
      note.textContent = `Maximum ₹${q.max}. Fee ₹${q.commission}, delivery ₹${q.delivery}. You receive ₹${q.payout}.` + (+original.value > q.limit ? ` Buying price counted up to ₹${q.limit}.` : '') + (q.ok ? '' : ' Price not allowed.');
    };
    [price, original, used].forEach((el) => el.addEventListener('input', calc));
    document.querySelectorAll('#step-1 input').forEach((i) => i.addEventListener('change', groups));
    document.querySelectorAll('#step-1 input').forEach((i) => i.addEventListener('change', calc));
    groups(); calc();
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('#submit-listing-btn'); if (!btn) return;
      stop(e);
      if (!pick.files.length || pick.files.length > 4) return alert('Add 1 to 4 photos (step 3).');
      btn.disabled = true;
      try {
        const details = [...document.querySelectorAll('[id^=step-] input, [id^=step-] select, [id^=step-] textarea')]
          .filter((i) => i.type !== 'file' && (!/radio|checkbox/.test(i.type) || i.checked))
          .map((i) => `${i.name || i.id || i.closest('label')?.textContent.trim().slice(0, 40)}: ${i.value}`).join('\n');
        const f = new FormData(); f.append('details', details); f.append('original', original.value); f.append('used', used.value); f.append('kind', kids() ? 'little' : 'women'); f.append('price', price.value);
        for (const file of pick.files) f.append('photo', await shrink(file), 'p.jpg');
        const res = await call('/api/listings', f); if (res.flags) alert('Photo check notes: ' + res.flags);
        document.querySelectorAll('[id^=step-]').forEach((s) => s.classList.toggle('hidden', s.id !== 'step-confirm'));
      } catch (err) { alert(err.message); btn.disabled = false; }
    }, true);
  }

  // Admin queue.
  if (page === 'admin') (async () => {
    const list = $('admin-list');
    const rows = await call('/api/listings');
    list.textContent = rows.length ? '' : 'No submissions yet.';
    for (const r of rows) {
      const card = document.createElement('article'); card.style.cssText = 'border:1px solid #ccc;padding:12px;margin:12px 0';
      const text = document.createElement('pre'); text.style.whiteSpace = 'pre-wrap'; text.textContent = `${r.status.toUpperCase()} · ${r.email}\n${r.details}`; card.append(text);
      (r.photos || '').split(',').filter(Boolean).forEach((id) => card.append(Object.assign(document.createElement('img'), { src: '/api/photo/' + id, width: 160 })));
      const row = document.createElement('p');
      ['approved', 'rejected'].forEach((status) => { const b = Object.assign(document.createElement('button'), { textContent: status === 'approved' ? 'Approve' : 'Reject' }); b.style.cssText = 'margin-right:12px;padding:6px 12px;border:1px solid'; b.onclick = async () => { await call('/api/review', { id: r.id, status }); location.reload(); }; row.append(b); });
      card.append(row); list.append(card);
    }
  })();
})();

// Pricing rules shown to sellers; numbers come from worker/pricing.js.
(async function () {
  const page = location.pathname.replace(/^\/|\.html$/g, '');
  if (!['sell', 'listing-standards', 'submit-listing'].includes(page)) return;
  const P = await (await fetch('/api/pricing')).json();
  if (page !== 'submit-listing') {
    const s = document.createElement('section'); s.style.cssText = 'max-width:720px;margin:32px auto;padding:0 20px';
    s.innerHTML = `<h2 style="font-size:24px">Pricing rules</h2><ul><li>Used under 3 months: up to ${P.caps.lt3}% of original price.</li><li>Used 3 to 6 months: up to ${P.caps.m3to6}%.</li><li>Used over 6 months: up to ${P.caps.gt6}%.</li><li>Deducted on sale: ${P.commission}% platform fee and ₹${P.delivery} delivery share.</li></ul>`;
    (document.querySelector('main') || document.body).append(s);
  }
})();
