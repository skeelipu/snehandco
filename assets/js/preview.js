// Wires forms to real endpoints.
(function () {
  const fb = document.getElementById('feedback-form');
  if (fb) {
    fb.querySelectorAll('input').forEach((i) => { (i.closest('label') || i.parentElement.parentElement).style.display = 'none'; });
    fb.addEventListener('submit', async (e) => {
      e.preventDefault(); e.stopImmediatePropagation();
      const parts = [document.querySelector('.rating-pill.bg-primary')?.textContent, ...[...fb.querySelectorAll('select,textarea')].map((x) => x.value)];
      const text = parts.filter(Boolean).map((s) => s.trim().replace(/\s+/g, ' ')).join(' | ');
      try {
        const r = await fetch('/.netlify/functions/suggest', { method: 'POST', body: JSON.stringify({ text }) });
        if (!(await r.json()).success) throw 0;
        fb.hidden = true; document.getElementById('feedback-success').hidden = false;
      } catch { alert('Could not send. Please email hellosnehandco@gmail.com'); }
    }, true);
  }
  const cf = document.getElementById('contact-form');
  if (cf) cf.addEventListener('submit', (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const body = [...cf.querySelectorAll('input,textarea')].map((x) => x.value).filter(Boolean).join('\n');
    location.href = 'mailto:hellosnehandco@gmail.com?subject=Sneh%20%26%20Co&body=' + encodeURIComponent(body);
  }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.getAttribute('onclick') || b.type === 'submit' && b.form) return;
    const label = (b.getAttribute('aria-label') || '') + ' ' + b.textContent;
    const to = /shopping.?bag/i.test(label) ? 'checkout.html' : /sign in|person_outline/i.test(label) ? 'sign-in.html' : null;
    if (to) location.href = to;
  });
  // Sign-up: saves a contact to Brevo only if the visitor ticks the box.
  const su = document.getElementById('signup-mobile')?.form;
  if (su) {
    const box = document.createElement('label');
    box.style.cssText = 'display:flex;gap:8px;margin:8px 0';
    box.innerHTML = '<input type="checkbox" id="launch-updates"> Save my number for launch updates.';
    su.querySelector('[type=submit]').before(box);
    su.addEventListener('submit', () => {
      if (!document.getElementById('launch-updates').checked) return;
      fetch('/.netlify/functions/subscribe', { method: 'POST', body: JSON.stringify({ name: document.getElementById('signup-name').value, contact: document.getElementById('signup-mobile').value, consent: true, interests: ['Sneh Rewear'], source: 'sign-up' }) });
    });
  }
})();
