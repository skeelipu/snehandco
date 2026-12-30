(function () {
  const little = location.pathname.includes('little');
  const tabs = little
    ? [['0-3 months', 0, 3], ['3-6 months', 3, 6], ['6-9 months', 6, 9], ['9-12 months', 9, 12], ['1-2 years', 12, 24], ['2-4 years', 24, 48], ['4-6 years', 48, 72], ['6-9 years', 72, 108], ['9-12 years', 108, 144]]
    : [['Everyday'], ['Maternity'], ['Nursing'], ['Occasion Wear'], ['Western Wear']];
  const grid = document.getElementById('product-grid');
  const cards = [...grid.querySelectorAll('article')];
  const months = (s) => { const n = (s.match(/\d+/g) || []).map(Number); const k = /y/i.test(s) ? 12 : 1; return n.length > 1 ? [n[0] * k, n[1] * k] : null; };
  const fits = (c, t) => {
    const text = c.dataset.subcategory + ' ' + c.textContent;
    if (little) { const a = months(c.dataset.age || ''); return !!a && a[0] < t[2] && a[1] > t[1]; }
    if (c.dataset.category.includes('Little')) return false;
    const title = c.textContent; // subcategory "Maternity & Nursing" is too broad
    const kind = ['Everyday', 'Maternity', 'Nursing', 'Occasion Wear', 'Western Wear'].includes(c.dataset.subcategory) ? c.dataset.subcategory : /nursing|feeding/i.test(title) ? 'Nursing' : /maternity|pregnan/i.test(title) ? 'Maternity' : 'Everyday';
    return kind === t[0];
  };
  const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:0 0 20px';
  const empty = document.createElement('p'); empty.textContent = 'No items here yet.';
  const mine = (c) => little ? c.dataset.category.includes('Little') : !c.dataset.category.includes('Little');
  const show = (t) => {
    let n = 0;
    cards.forEach((c) => { const on = mine(c) && (!t || fits(c, t)); c.classList.toggle('tab-off', !on); n += on; });
    empty.hidden = n > 0;
    [...bar.children].forEach((b) => { const on = b.dataset.t === (t ? t[0] : 'All'); b.setAttribute('aria-pressed', on); b.style.background = on ? '#3b2f2a' : 'transparent'; b.style.color = on ? '#fff' : 'inherit'; });
  };
  [null, ...tabs].forEach((t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = b.dataset.t = t ? t[0] : 'All'; b.style.cssText = 'border:1px solid #3b2f2a;border-radius:99px;padding:8px 14px'; b.onclick = () => show(t); bar.append(b); });
  document.head.insertAdjacentHTML('beforeend', '<style>.tab-off{display:none!important}</style>');
  // Replace the page's built-in tabs so only one set shows.
  const old = [...document.querySelectorAll('.cat-tab')];
  if (old.length) { old[0].before(bar); old.forEach((b) => { b.style.display = 'none'; }); } else grid.before(bar);
  grid.before(empty); show(null);
  const count = document.getElementById('results-count');
  const recount = () => {
    const n = cards.filter((c) => !c.hidden && !c.classList.contains('tab-off')).length;
    if (count) count.textContent = 'Showing ' + n + ' approved listing' + (n === 1 ? '' : 's');
    empty.hidden = n > 0;
  };
  new MutationObserver(recount).observe(grid, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  recount();
})();
