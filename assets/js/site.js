/* Sneh & Co. site behaviour. No dependencies.
   Talks to Netlify Functions: subscribe (Brevo), vote, counts, survey, suggest. */
(function () {
  'use strict';

  var API = '/.netlify/functions/';
  var PAGE = document.body.getAttribute('data-page') || '';
  var MULTI = { 'home-interest': 1, 'everyday-priority': 1 };
  var qs = function (s, r) { return (r || document).querySelector(s); };
  var qsa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- analytics (GA4, existing property) ---------- */
  function track(name, params) {
    try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) { /* ignore */ }
  }

  /* ---------- small utils ---------- */
  var mem = {};
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem(k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch (e) { return k in mem ? mem[k] : d; }
    },
    set: function (k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  function clientId() {
    var id = store.get('sneh_client', null);
    if (!id) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
        : 'c-' + Math.random().toString(16).slice(2) + Date.now().toString(16) + Math.random().toString(16).slice(2);
      store.set('sneh_client', id);
    }
    return id;
  }
  function post(fn, body) {
    return fetch(API + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { success: false }; }); });
  }
  function show(el) { if (el) { el.hidden = false; el.classList.remove('hidden'); } }
  function hide(el) { if (el) { el.hidden = true; } }
  function showErr(el, msg) { if (!el) return; el.textContent = msg; el.hidden = false; el.classList.remove('hidden'); }
  function clearErr(el) { if (el) { el.textContent = ''; el.classList.add('hidden'); } }

  /* ---------- images that fail to load (expired or blocked): hide the broken icon, keep the caption ---------- */
  function imgFailed(t) {
    if (!t || t.tagName !== 'IMG' || t.dataset.failed) return;
    t.dataset.failed = '1';
    t.style.opacity = '0';
    if (t.parentElement) t.parentElement.classList.add('bg-beige');
  }
  document.addEventListener('error', function (e) { imgFailed(e.target); }, true);
  window.addEventListener('load', function () {
    qsa('img').forEach(function (i) { if (i.complete && i.naturalWidth === 0) imgFailed(i); });
  });

  /* ---------- mobile menu ---------- */
  var menuBtn = qs('#menu-btn'), menu = qs('#mobile-menu');
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () {
      var open = menu.classList.toggle('hidden') === false;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      var ico = qs('#menu-ico');
      if (ico) ico.setAttribute('d', open ? 'M5 5l14 14M19 5L5 19' : 'M3 7h18M3 12h18M3 17h18');
    });
  }

  /* ---------- doorframe ruler + mobile progress line ---------- */
  var chapters = qsa('#main > section, #main > article > section');
  var ruler = qs('#ruler');
  var marks = [];
  if (ruler && chapters.length) {
    var shown = chapters.slice(0, 8);
    shown.forEach(function (sec, i) {
      var n = ('0' + (i + 1)).slice(-2);
      var row = document.createElement('div');
      row.className = 'flex items-center gap-1.5';
      row.innerHTML = '<span class="font-label text-label-sm text-muted">' + n + '</span><span class="w-4 h-px bg-charcoal block"></span>';
      ruler.appendChild(row);
      marks.push(row);
      if (i < shown.length - 1) {
        var ticks = document.createElement('div');
        ticks.className = 'flex flex-col items-end gap-2 -my-2';
        ticks.innerHTML = '<div class="w-2.5 h-px bg-hairline"></div><div class="w-4 h-px bg-hairline"></div><div class="w-2.5 h-px bg-hairline"></div>';
        ruler.appendChild(ticks);
      }
    });
    ruler.className = ruler.className.replace('gap-8', 'gap-4');
  }
  var progress = qs('#progress');
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var h = document.documentElement;
      var max = h.scrollHeight - window.innerHeight;
      if (progress) progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
      if (marks.length) {
        var cur = 0, line = window.innerHeight * 0.4;
        chapters.slice(0, marks.length).forEach(function (sec, i) { if (sec.getBoundingClientRect().top <= line) cur = i; });
        marks.forEach(function (row, i) {
          var num = row.firstChild, bar = row.lastChild;
          if (i === cur) {
            num.className = 'font-annotation text-annotation text-charcoal';
            bar.className = 'w-6 h-0.5 bg-terracotta block';
          } else {
            num.className = 'font-label text-label-sm text-muted';
            bar.className = 'w-4 h-px bg-charcoal block';
          }
        });
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- engagement tracking ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cta]');
    if (a) track('cta_click', { name: a.getAttribute('data-cta'), page: PAGE });
  });
  if ('IntersectionObserver' in window) {
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, idx = chapters.indexOf(el);
        var lab = (qs('span.font-label', el) || qs('h1,h2', el) || {}).textContent || '';
        var key = PAGE + ':' + idx;
        if (seen[key]) return;
        seen[key] = 1;
        track('section_view', { page: PAGE, section: lab.replace(/\s+/g, ' ').trim().slice(0, 60), index: idx + 1 });
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    chapters.forEach(function (c) { io.observe(c); });
  }

  /* ---------- polls ---------- */
  var pollBtns = qsa('[data-poll][data-option]');
  var votes = store.get('sneh_votes', {});
  var counts = null;
  var pollIds = {};
  pollBtns.forEach(function (b) { pollIds[b.getAttribute('data-poll')] = 1; b.setAttribute('data-orig', b.textContent.trim()); });

  function hasVoted(poll, opt) {
    var v = votes[poll] || [];
    return opt ? v.indexOf(opt) > -1 : v.length > 0;
  }
  function markVoted(poll, opt) {
    pollBtns.forEach(function (b) {
      if (b.getAttribute('data-poll') !== poll) return;
      var mine = b.getAttribute('data-option') === opt;
      var card = b.closest('[data-card]');
      if (mine) {
        b.setAttribute('aria-pressed', 'true');
        b.disabled = true;
        if (b.dataset.labelDone) b.textContent = b.dataset.labelDone;
        if (card) {
          card.setAttribute('data-selected', 'true');
          var tag = qs('[data-selected-tag]', card);
          if (tag) show(tag);
        }
      } else if (!MULTI[poll]) {
        b.disabled = true;
      }
    });
  }
  function labelFor(poll, opt) {
    var b = pollBtns.filter(function (x) { return x.getAttribute('data-poll') === poll && x.getAttribute('data-option') === opt; })[0];
    return b ? b.getAttribute('data-orig') : opt;
  }
  function pollOut(poll) {
    var out = qs('[data-poll-out="' + poll + '"]');
    if (out) return out;
    var first = pollBtns.filter(function (x) { return x.getAttribute('data-poll') === poll; })[0];
    if (!first || !first.parentElement) return null;
    out = document.createElement('div');
    out.setAttribute('data-poll-out', poll);
    out.setAttribute('aria-live', 'polite');
    first.parentElement.insertAdjacentElement('afterend', out);
    return out;
  }
  function barRow(label, pct, mine) {
    return '<div class="bg-ivory border ' + (mine ? 'border-charcoal' : 'border-hairline') + ' p-3 rounded-sm">' +
      '<div class="flex justify-between gap-3 font-body text-body-sm text-charcoal mb-1.5"><span>' + label + '</span><span class="tabular-nums">' + pct + '%</span></div>' +
      '<div class="w-full h-1.5 bg-beige"><div class="h-full ' + (mine ? 'bg-terracotta' : 'bg-charcoal') + '" style="width:' + pct + '%"></div></div></div>';
  }
  function renderPoll(poll) {
    if (!hasVoted(poll)) return;
    var out = pollOut(poll);
    var cardMode = pollBtns.some(function (b) { return b.getAttribute('data-poll') === poll && b.getAttribute('data-bars') === 'card'; });
    var d = counts && counts.polls && counts.polls[poll];
    var msg = '';
    if (!d) {
      msg = 'Thanks, your vote is recorded.';
    } else if (!d.visible) {
      msg = 'Thanks, your vote is recorded. Results appear once ' + d.needed + ' parents have voted (' + d.total + ' so far).';
    } else if (cardMode) {
      Object.keys(d.counts).forEach(function (opt) {
        var slot = qs('[data-card="' + poll + ':' + opt + '"] [data-bar-slot]');
        var pct = Math.round((d.counts[opt] / d.total) * 100);
        if (slot) slot.innerHTML = '<div class="flex flex-col gap-2"><div class="flex justify-between font-label text-label-sm uppercase tracking-widest text-charcoal tabular-nums"><span>Community votes</span><span>' + pct + '%</span></div><div class="w-full h-2 bg-ivory border border-hairline"><div class="h-full bg-terracotta" style="width:' + pct + '%"></div></div></div>';
      });
      msg = 'Thanks. ' + d.total + ' parents have voted so far.';
    } else {
      var rows = Object.keys(d.counts).sort(function (a, b) { return d.counts[b] - d.counts[a]; }).map(function (opt) {
        return barRow(labelFor(poll, opt), Math.round((d.counts[opt] / d.total) * 100), hasVoted(poll, opt));
      }).join('');
      var unit = MULTI[poll] ? 'picks' : 'votes';
      if (out) out.innerHTML = '<div class="flex flex-col gap-2.5">' + rows + '</div><p class="font-body text-body-sm text-muted mt-3">' + d.total + ' ' + unit + ' so far. Percentages are shares of all ' + unit + '.</p>';
      return;
    }
    if (out) out.innerHTML = '<p class="font-body text-body-sm text-muted">' + msg + '</p>';
  }
  function renderAllPolls() { Object.keys(pollIds).forEach(renderPoll); }

  function loadCounts() {
    return fetch(API + 'counts', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.success) throw new Error('counts');
        counts = d;
        qsa('[data-count]').forEach(function (el) {
          var v = d[el.getAttribute('data-count')];
          if (typeof v === 'number') el.textContent = v.toLocaleString('en-IN');
        });
        renderAllPolls();
      })
      .catch(function () {
        qsa('[data-count]').forEach(function (el) { el.textContent = '—'; });
      });
  }

  pollBtns.forEach(function (btn) {
    var poll = btn.getAttribute('data-poll'), opt = btn.getAttribute('data-option');
    if (hasVoted(poll, opt)) markVoted(poll, opt);
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      var out = pollOut(poll);
      post('vote', { poll: poll, option: opt, client: clientId() }).then(function (r) {
        if (!r || !r.success) throw new Error('vote');
        var chosen = (r.already && r.option) ? r.option : opt;
        votes[poll] = (votes[poll] || []);
        if (votes[poll].indexOf(chosen) < 0) votes[poll].push(chosen);
        store.set('sneh_votes', votes);
        markVoted(poll, chosen);
        if (!r.already) track('poll_vote', { poll_id: poll, option: chosen, page: PAGE });
        if (poll === 'rewear-use' || (poll === 'home-interest' && opt === 'rewear')) track('exchange_interest', { poll_id: poll, option: chosen });
        return loadCounts();
      }).catch(function () {
        btn.disabled = false;
        if (out) out.innerHTML = '<p class="font-body text-body-sm text-error" role="alert">We could not record that. Please try again.</p>';
      });
    });
  });
  if (pollBtns.length || qs('[data-count]')) loadCounts();

  /* ---------- Founding List signup (Brevo via /subscribe) ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function validPhone(v) { return v.replace(/[\s\-().+]/g, '').length >= 10 && /^[+\d\s\-().]+$/.test(v); }
  var ERR_MSG = {
    consent_required: 'Please tick the consent box so we can add you.',
    invalid_email: 'That email address does not look right.',
    invalid_phone: 'Please enter a 10-digit mobile number or include the country code.',
    invalid_whatsapp: 'Please check your WhatsApp number.',
    contact_required: 'Please enter an email address or phone number.'
  };

  qsa('form[data-signup]').forEach(function (form) {
    var wrap = form.closest('[data-signup-wrap]') || form.parentElement;
    var err = qs('[data-form-error]', form);
    var btn = qs('button[type=submit]', form);
    var started = false;
    form.addEventListener('input', function () {
      if (!started) { started = true; track('signup_start', { source: form.getAttribute('data-source') }); }
    }, { once: true });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErr(err);
      var f = form.elements;
      var contact = (f.contact.value || '').trim();
      var whatsapp = f.whatsapp ? (f.whatsapp.value || '').trim() : '';
      if (!contact && !whatsapp) { showErr(err, ERR_MSG.contact_required); f.contact.focus(); return; }
      if (contact.indexOf('@') > -1 ? !EMAIL_RE.test(contact) : (contact && !validPhone(contact))) {
        showErr(err, contact.indexOf('@') > -1 ? ERR_MSG.invalid_email : ERR_MSG.invalid_phone); f.contact.focus(); return;
      }
      if (whatsapp && !validPhone(whatsapp)) { showErr(err, ERR_MSG.invalid_whatsapp); f.whatsapp.focus(); return; }
      if (!f.consent.checked) { showErr(err, ERR_MSG.consent_required); f.consent.focus(); return; }

      var interests = qsa('input[name=interests]:checked', form).map(function (i) { return i.value; });
      var fixed = qs('input[name=interests_fixed]', form);
      if (fixed && interests.indexOf(fixed.value) < 0) interests.push(fixed.value);
      var roleEl = qs('input[name=role]:checked', form);
      var original = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Adding...'; }

      post('subscribe', {
        contact: contact,
        name: (f.name.value || '').trim(),
        whatsapp: whatsapp,
        interests: interests,
        role: roleEl ? roleEl.value : '',
        consent: true,
        source: form.getAttribute('data-source'),
        website: f.website ? f.website.value : ''
      }).then(function (r) {
        if (r && r.success) {
          hide(form);
          qsa('[data-signup-info]', wrap).forEach(hide);
          var ok = qs('[data-form-success]', wrap);
          show(ok);
          if (ok && ok.scrollIntoView) ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
          track('signup_submit', { source: form.getAttribute('data-source'), page: PAGE });
          track('generate_lead', { source: form.getAttribute('data-source') });
        } else {
          throw new Error((r && r.error) || 'failed');
        }
      }).catch(function (ex) {
        if (btn) { btn.disabled = false; btn.textContent = original; }
        showErr(err, ERR_MSG[ex.message] || 'Something went wrong. Please try again in a moment.');
      });
    });
  });

  /* ---------- surveys (anonymous) ---------- */
  var FINAL = { little: 'Help Shape Sneh Little', everyday: 'Send My Answers' };
  qsa('[data-survey]').forEach(function (root) {
    var kind = root.getAttribute('data-survey');
    var total = parseInt(root.getAttribute('data-total'), 10);
    var steps = qsa('[data-step]', root);
    var wrap = root.parentElement;
    var done = qs('[data-survey-done]', wrap), info = qs('[data-survey-info]', wrap);
    var prev = qs('[data-prev]', root), next = qs('[data-next]', root);
    var err = qs('[data-survey-error]', root);
    var step = 1, started = false;

    function showDone() { hide(root); hide(info); show(done); }
    if (store.get('sneh_survey_' + kind, false)) { showDone(); return; }

    function render() {
      steps.forEach(function (s, i) { s.hidden = (i + 1) !== step; });
      var pct = Math.round((step / total) * 100);
      var label = qs('[data-survey-label]', root);
      label.textContent = label.getAttribute('data-prefix') + ' — STEP ' + step + ' OF ' + total;
      qs('[data-survey-pct]', root).textContent = pct + '%';
      qs('[data-survey-bar]', root).style.width = pct + '%';
      qsa('[data-crumb]', root).forEach(function (c) {
        var on = parseInt(c.getAttribute('data-crumb'), 10) === step;
        c.className = on ? 'text-charcoal underline' : '';
      });
      prev.classList.toggle('invisible', step === 1);
      next.textContent = step === total ? FINAL[kind] : 'Next';
      clearErr(err);
    }
    function valueOf(el) {
      var mode = el.getAttribute('data-mode');
      if (mode === 'radio') { var c = qs('input:checked', el); return c ? c.value : ''; }
      if (mode === 'check') return qsa('input:checked', el).map(function (i) { return i.value; });
      return qs('textarea', el).value.trim();
    }
    root.addEventListener('change', function () {
      if (!started) { started = true; track('survey_start', { survey: kind }); }
    });
    prev.addEventListener('click', function () { if (step > 1) { step--; render(); } });
    next.addEventListener('click', function () {
      var el = steps[step - 1];
      var v = valueOf(el);
      var isText = el.getAttribute('data-mode') === 'text';
      if (!isText && (!v || (Array.isArray(v) && !v.length))) { showErr(err, 'Please choose an option to continue.'); return; }
      if (step < total) {
        track('survey_step', { survey: kind, step: step });
        step++; render();
        if (root.scrollIntoView) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var answers = {};
      steps.forEach(function (s) { answers[s.getAttribute('data-field')] = valueOf(s); });
      var hp = qs('input[name=website]', root);
      next.disabled = true; var t = next.textContent; next.textContent = 'Sending...';
      post('survey', { type: kind, answers: answers, website: hp ? hp.value : '' }).then(function (r) {
        if (!r || !r.success) throw new Error('survey');
        store.set('sneh_survey_' + kind, true);
        track('survey_complete', { survey: kind });
        showDone();
        if (done && done.scrollIntoView) done.scrollIntoView({ behavior: 'smooth', block: 'center' });
        loadCounts();
      }).catch(function () {
        next.disabled = false; next.textContent = t;
        showErr(err, 'We could not send your answers. Please try again.');
      });
    });
    render();
  });

  /* ---------- suggestion box ---------- */
  qsa('form[data-suggest]').forEach(function (form) {
    var err = qs('[data-form-error]', form), ok = qs('[data-form-success]', form), btn = qs('button[type=submit]', form);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearErr(err); hide(ok);
      var text = (form.elements.text.value || '').trim();
      if (text.length < 5) { showErr(err, 'Please write a few words so we can understand.'); return; }
      btn.disabled = true;
      post('suggest', { text: text, website: form.elements.website ? form.elements.website.value : '' }).then(function (r) {
        if (!r || !r.success) throw new Error('suggest');
        form.elements.text.value = '';
        show(ok);
        track('suggestion_submit', { page: PAGE });
      }).catch(function () {
        showErr(err, 'We could not send that. Please try again.');
      }).then(function () { btn.disabled = false; });
    });
  });
})();
