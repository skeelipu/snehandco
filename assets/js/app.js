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
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('#submit-listing-btn'); if (!btn) return;
      stop(e);
      if (!pick.files.length || pick.files.length > 4) return alert('Add 1 to 4 photos (step 3).');
      btn.disabled = true;
      try {
        const details = [...document.querySelectorAll('[id^=step-] input, [id^=step-] select, [id^=step-] textarea')]
          .filter((i) => i.type !== 'file' && (!/radio|checkbox/.test(i.type) || i.checked))
          .map((i) => `${i.name || i.id || i.closest('label')?.textContent.trim().slice(0, 40)}: ${i.value}`).join('\n');
        const f = new FormData(); f.append('details', details);
        for (const file of pick.files) f.append('photo', await shrink(file), 'p.jpg');
        await call('/api/listings', f);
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
