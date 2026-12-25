#!/usr/bin/env python3
"""
Sneh & Co. site generator.

Turns the Stitch export (8 folders, each with code.html) into the static site in the repo root,
re-using Stitch's markup and classes, and wiring in: shared header/footer, logo, favicons,
Brevo signup forms, polls, surveys, live counters and the suggestion form.

Usage (only needed if you change the design):
    python3 build_site.py /path/to/stitch_sneh_co._design_system
    cd tools && npm install && npm run css
"""
import hashlib, html, io, re, sys
from pathlib import Path

from PIL import Image

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('./stitch-export')
OUT = Path(__file__).resolve().parent.parent
IMG = OUT / 'assets' / 'img'
IMG.mkdir(parents=True, exist_ok=True)
SITE = 'https://snehandco.com'
STITCH_LOGO_MD5 = 'c195d0d4'
GA_ID = 'G-089S2098W9'  # existing GA4 property, unchanged

with Image.open(OUT / 'assets' / 'logo-crop.png') as _lg:
    LOGO_W, LOGO_H = _lg.size

# ───────────────────────── loading Stitch pages ─────────────────────────

LINKS = {
    'Home.html': 'index.html', 'SnehEveryday.html': 'sneh-everyday.html',
    'SnehLittle.html': 'sneh-little.html', 'SnehRewear.html': 'sneh-rewear.html',
    'OurStory.html': 'our-story.html', 'Journal.html': 'journal.html',
    'SnehCircle.html': 'join.html', 'Privacy.html': 'privacy.html',
}


def _save_data_uri(m):
    import base64
    raw = base64.b64decode(m.group(2))
    h = hashlib.md5(raw).hexdigest()[:8]
    if h == STITCH_LOGO_MD5:
        return 'assets/logo-crop.png'
    dest = IMG / f'img-{h}.webp'
    if not dest.exists():
        Image.open(io.BytesIO(raw)).convert('RGB').save(dest, 'WEBP', quality=82, method=6)
    return f'assets/img/img-{h}.webp'


def load(folder):
    s = (SRC / folder / 'code.html').read_text(encoding='utf-8')
    s = re.sub(r'data:image/([a-z+]+);base64,([A-Za-z0-9+/=]{60,})', _save_data_uri, s)
    return s


def main_inner(s):
    i = s.index('<main')
    j = s.index('>', i) + 1
    k = s.rindex('</main>')
    return s[i:j], s[j:k]


def top_sections(inner):
    depth, start, res = 0, None, []
    for m in re.finditer(r'<(/?)section\b[^>]*>', inner):
        if not m.group(1):
            if depth == 0:
                start = m.start()
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                res.append(inner[start:m.end()])
    return res


ARROW = ('<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" '
         'aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>')


def clean(s):
    """Tidy a Stitch fragment: drop design-tool attributes, fix links, lazy-load images."""
    s = re.sub(r'<span class="material-symbols-outlined[^"]*"[^>]*>arrow_forward</span>', ARROW, s)
    s = re.sub(r'\s+data-design-text-token="[^"]*"', '', s)
    s = re.sub(r'\s+data-component-(?:id|type|variant)="[^"]*"', '', s)
    s = re.sub(r'href="\.\./[a-z-]+/([A-Za-z]+\.html)"', lambda m: f'href="{LINKS[m.group(1)]}"', s)
    s = s.replace('Sneh Circle', 'Founding List')
    return s


def lazy_images(s, first_eager=True):
    n = [0]

    def sub(m):
        tag = m.group(0)
        n[0] += 1
        if 'loading=' in tag:
            return tag
        if first_eager and n[0] == 1:
            return tag.replace('<img ', '<img fetchpriority="high" decoding="async" ', 1)
        return tag.replace('<img ', '<img loading="lazy" decoding="async" ', 1)
    return re.sub(r'<img\b[^>]*>', sub, s)


# ───────────────────────── shared shell ─────────────────────────

NAV = [
    ('index.html', 'Home'), ('sneh-everyday.html', 'Sneh Everyday'), ('sneh-little.html', 'Sneh Little'),
    ('sneh-rewear.html', 'Sneh Rewear'), ('our-story.html', 'Our Story'), ('journal.html', 'Journal'),
]
NAV_ON = 'font-label text-label-md uppercase tracking-widest text-charcoal border-b border-terracotta pb-1'
NAV_OFF = ('font-label text-label-md uppercase tracking-widest text-muted hover:text-charcoal pb-1 '
           'transition-colors duration-state-change')

BAR_NOTICE = ('<div class="bg-beige border-b border-hairline px-8 py-2.5 text-center"><p class="font-body '
              'text-body-sm text-charcoal">Pre-launch. First edition in development, shaped in public with our '
              'community.</p></div>')
BAR_REWEAR = ('<div class="bg-charcoal text-on-charcoal px-8 py-2.5 text-center"><p class="font-label '
              'text-label-md uppercase tracking-widest">Sneh Rewear is a concept under research. No exchange '
              'service is active yet.</p></div>')


def shell(page, title, desc, main_html, active, bar=BAR_NOTICE, main_cls='flex-1 min-w-0'):
    AC = ' aria-current="page"'
    nav_links = ''.join(
        f'<a href="{h}" class="{NAV_ON if h == active else NAV_OFF}"{AC if h == active else ""}>{t}</a>' for h, t in NAV)
    mobile_links = ''.join(
        f'<a href="{h}" class="block py-3 border-b border-hairline font-label text-label-md uppercase '
        f'tracking-widest {"text-charcoal" if h == active else "text-muted"}">{t}</a>' for h, t in NAV)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(desc)}">
  <link rel="canonical" href="{SITE}/{'' if page == 'index.html' else page}">
  <meta name="theme-color" content="#F8F5EF">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Sneh &amp; Co.">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:url" content="{SITE}/{'' if page == 'index.html' else page}">
  <meta property="og:image" content="{SITE}/assets/logo.png">
  <link rel="icon" href="favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="favicon-32.png">
  <link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;500&family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="assets/css/site.css">
</head>
<body class="bg-ivory text-charcoal font-body antialiased selection:bg-beige" data-page="{page}">
  <div id="progress" class="md:hidden fixed top-0 left-0 h-0.5 bg-terracotta z-40" style="width:0" aria-hidden="true"></div>
  <div class="min-h-screen flex flex-col">
    {bar}
    <header class="bg-ivory border-b border-hairline sticky top-0 z-30">
      <div class="max-w-7xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
        <a href="index.html" class="shrink-0 flex items-center" aria-label="Sneh &amp; Co. Home"><img src="assets/logo-crop.png" width="{LOGO_W}" height="{LOGO_H}" alt="Sneh &amp; Co." class="h-14 w-auto object-contain mix-blend-multiply"></a>
        <nav class="hidden lg:flex items-center gap-7" aria-label="Primary">{nav_links}</nav>
        <div class="flex items-center gap-3">
          <a href="join.html" class="hidden sm:inline-block bg-terracotta text-on-terracotta px-5 py-3 rounded-sm font-label text-label-md uppercase tracking-widest hover:bg-charcoal hover:text-on-charcoal transition-colors duration-state-change shrink-0" data-cta="header-join">Be Part of Our Journey</a>
          <button id="menu-btn" type="button" class="lg:hidden p-2 -mr-2 text-charcoal" aria-expanded="false" aria-controls="mobile-menu" aria-label="Open menu">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path id="menu-ico" d="M3 7h18M3 12h18M3 17h18"/></svg>
          </button>
        </div>
      </div>
      <div id="mobile-menu" class="hidden lg:hidden border-t border-hairline bg-ivory px-5 pb-6">
        {mobile_links}
        <a href="join.html" class="mt-5 inline-block bg-terracotta text-on-terracotta px-5 py-3 rounded-sm font-label text-label-md uppercase tracking-widest" data-cta="menu-join">Be Part of Our Journey</a>
      </div>
    </header>

    <div class="flex-1 flex">
      <aside class="hidden md:flex flex-col items-end w-16 border-r border-hairline bg-ivory py-12 pr-2 select-none shrink-0" aria-hidden="true">
        <div id="ruler" class="sticky top-28 flex flex-col items-end gap-8 w-full"></div>
      </aside>
      <main id="main" class="{main_cls}">
{main_html}
      </main>
    </div>

    <footer class="bg-ivory border-t border-hairline">
      <div class="max-w-7xl mx-auto px-8 py-12 flex flex-col md:flex-row justify-between gap-8">
        <div class="flex flex-col gap-2 max-w-md">
          <img src="assets/logo-crop.png" width="{LOGO_W}" height="{LOGO_H}" alt="Sneh &amp; Co." class="h-16 w-auto self-start mix-blend-multiply" loading="lazy">
          <p class="font-body text-body-sm text-muted">A pre-launch Indian family clothing brand. Built in public, one honest question at a time.</p>
          <p class="font-label text-label-sm uppercase tracking-widest text-charcoal pt-2">Bengaluru</p>
        </div>
        <div class="flex flex-wrap gap-x-8 gap-y-3 items-start">
          <a href="mailto:hellosnehandco@gmail.com" class="font-body text-body-sm text-charcoal hover:underline" data-cta="footer-email">hellosnehandco@gmail.com</a>
          <a href="https://www.instagram.com/sneh_co" target="_blank" rel="noopener" class="font-body text-body-sm text-charcoal hover:underline" data-cta="instagram">instagram.com/sneh_co</a>
          <a href="privacy.html" class="font-body text-body-sm text-charcoal underline">Privacy &amp; DPDP Notice</a>
        </div>
      </div>
      <div class="max-w-7xl mx-auto px-8 pb-8"><p class="font-label text-label-sm uppercase tracking-widest text-muted">© 2026 Sneh &amp; Co., Bengaluru. Pre-launch. No product is for sale.</p></div>
    </footer>
  </div>
  <script src="assets/js/site.js" defer></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag() {{ dataLayer.push(arguments); }}
    gtag('js', new Date());
    gtag('config', '{GA_ID}');
  </script>
</body>
</html>
'''


def write(page, title, desc, main_html, active, **kw):
    main_html = lazy_images(clean(main_html))
    (OUT / page).write_text(shell(page, title, desc, main_html, active, **kw), encoding='utf-8')
    print('wrote', page)


# ───────────────────────── reusable generated blocks ─────────────────────────

LBL = 'font-label text-label-md uppercase tracking-widest'
FORM_BOX = 'flex flex-col gap-5 bg-beige border border-dashed border-hairline p-8 rounded-sm'
HONEYPOT = ('<div class="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true"><label>Leave this field '
            'empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>')
ERR = '<p data-form-error class="hidden font-body text-body-sm text-error" role="alert"></p>'


def interest_checks(preselect=(), labels=None):
    labels = labels or {'Sneh Everyday': 'Sneh Everyday', 'Sneh Little': 'Sneh Little', 'Sneh Rewear': 'Sneh Rewear'}
    out = []
    for val, text in labels.items():
        chk = ' checked' if val in preselect else ''
        out.append(
            f'<label class="inline-flex items-center gap-2 bg-ivory border border-hairline px-3.5 py-2 rounded-sm '
            f'cursor-pointer has-[:checked]:border-charcoal"><input type="checkbox" name="interests" value="{val}"{chk} '
            f'class="rounded-none"><span class="font-body text-body-sm text-charcoal">{text}</span></label>')
    return ''.join(out)


def signup_compact(source, *, with_interests=False, preselect=(), fixed_interest=None, consent_text, button='Count Me In',
                   note='Joining does not guarantee access to any product. None exists yet.', success_title=None,
                   success_body=None):
    success_title = success_title or "You're in. We'll share honest updates as we learn."
    success_body = success_body or 'Thank you for joining the Founding List. No product exists yet, and joining does not guarantee access to anything.'
    interests = ''
    if with_interests:
        interests = (f'<div class="flex flex-col gap-2"><span class="{LBL} text-charcoal">Interests</span>'
                     f'<div class="flex flex-wrap gap-3">{interest_checks(preselect)}</div></div>')
    fixed = f'<input type="hidden" name="interests_fixed" value="{fixed_interest}">' if fixed_interest else ''
    return f'''<form data-signup data-source="{source}" novalidate class="relative {FORM_BOX}">
  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
    <label class="flex flex-col gap-2"><span class="{LBL} text-charcoal">Email or phone</span>
      <input type="text" name="contact" inputmode="email" autocomplete="email" placeholder="you@domain.com or +91 ..." class="field" required></label>
    <label class="flex flex-col gap-2"><span class="{LBL} text-charcoal">First name (optional)</span>
      <input type="text" name="name" autocomplete="given-name" placeholder="Optional" maxlength="60" class="field"></label>
  </div>
  {interests}{fixed}
  <label class="flex items-start gap-3 pt-1"><input type="checkbox" name="consent" class="mt-1 rounded-none">
    <span class="font-body text-body-sm text-charcoal">{consent_text} <a href="privacy.html" class="underline">Privacy &amp; DPDP Notice</a>.</span></label>
  {HONEYPOT}{ERR}
  <div class="flex flex-wrap items-center justify-between gap-4 pt-2">
    <button type="submit" class="btn-primary">{button}</button>
    <p class="font-body text-body-sm text-muted">{note}</p>
  </div>
</form>
{success_panel(success_title, success_body)}'''


def success_panel(title, body):
    return f'''<div data-form-success hidden class="bg-sage text-on-sage p-8 rounded-sm flex flex-col gap-4" role="status">
  <div class="flex items-center gap-4">
    <svg class="w-10 h-10 text-on-sage shrink-0" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="pencil-tick" d="M7 19l7 7 15-15"></path></svg>
    <h3 class="font-headline text-headline-md text-on-sage">{title}</h3>
  </div>
  <p class="font-body text-body-sm text-on-sage">{body}</p>
</div>'''


def signup_wrapper(form_html):
    # form + success panel share a parent so JS can swap them
    return f'<div data-signup-wrap>{form_html}</div>'


def poll_options(poll, opts, cls='poll-opt'):
    return ''.join(f'<button type="button" class="{cls}" data-poll="{poll}" data-option="{v}">{t}</button>' for v, t in opts)


def poll_card(poll, tag, question, opts, wrap='bg-ivory border border-hairline p-8 rounded-sm flex flex-col gap-5'):
    return f'''<div class="{wrap}">
  <span class="font-label text-label-sm uppercase tracking-widest text-muted">{tag}</span>
  <h3 class="font-headline text-headline-sm text-charcoal">{question}</h3>
  <div class="flex flex-col gap-2.5">{poll_options(poll, opts)}</div>
  <div data-poll-out="{poll}" aria-live="polite"></div>
</div>'''


def survey_block(kind, label, steps, title_note, col='lg:col-span-7'):
    total = len(steps)
    crumbs = ' · '.join(f'<span data-crumb="{i+1}">{i+1} {c}</span>' for i, (c, *_rest) in enumerate(steps))
    panels = []
    for i, (crumb, field, mode, title, opts) in enumerate(steps):
        hidden = '' if i == 0 else ' hidden'
        if mode == 'text':
            body = (f'<textarea name="{field}" rows="4" maxlength="500" placeholder="In a sentence or two. Please don\'t include '
                    f'names or personal details." class="field"></textarea>')
        else:
            typ = 'radio' if mode == 'radio' else 'checkbox'
            items = ''.join(
                f'<label class="opt-label"><input type="{typ}" name="{field}" value="{v}"><span class="tabular-nums">{t}</span></label>'
                for v, t in opts)
            body = f'<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">{items}</div>'
        panels.append(
            f'<div data-step="{i+1}" data-field="{field}" data-mode="{mode}"{hidden} class="flex flex-col gap-5">'
            f'<h3 class="font-headline text-headline-md text-charcoal">{title}</h3>{body}</div>')
    return f'''<div data-survey="{kind}" data-total="{total}" class="{col} bg-beige border border-dashed border-hairline p-8 rounded-sm flex flex-col gap-6">
  <div class="flex items-center justify-between">
    <span data-survey-label data-prefix="{label}" class="font-label text-label-md uppercase tracking-widest text-charcoal">{label} — STEP 1 OF {total}</span>
    <span data-survey-pct class="font-label text-label-sm uppercase tracking-widest text-muted tabular-nums">{round(100/total)}%</span>
  </div>
  <div class="w-full h-1.5 bg-ivory"><div data-survey-bar class="h-full bg-terracotta transition-all duration-surface-enter" style="width:{round(100/total)}%"></div></div>
  <div class="flex flex-wrap gap-2 text-label-sm font-label uppercase tracking-widest text-muted">{crumbs}</div>
  {''.join(panels)}
  <p class="font-body text-body-sm text-muted">{title_note}</p>
  {HONEYPOT}
  <p data-survey-error class="hidden font-body text-body-sm text-error" role="alert"></p>
  <div class="flex items-center justify-between pt-2">
    <button type="button" data-prev class="btn-ghost invisible">Previous</button>
    <button type="button" data-next class="btn-primary">Next</button>
  </div>
</div>'''


def survey_done(title, body, col='lg:col-span-5'):
    return f'''<div data-survey-done hidden class="{col} bg-sage p-8 rounded-sm flex flex-col justify-center gap-4 text-on-sage" role="status">
  <svg class="w-10 h-10 text-on-sage" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="pencil-tick" d="M7 19l7 7 15-15"></path></svg>
  <h3 class="font-headline text-headline-md text-on-sage">{title}</h3>
  <p class="font-body text-body-md text-on-sage">{body}</p>
</div>'''


def info_panel(label, text):
    return f'''<div data-survey-info class="lg:col-span-5 bg-ivory border border-hairline p-8 rounded-sm flex flex-col justify-center gap-4">
  <span class="font-label text-label-sm uppercase tracking-widest border border-hairline px-2.5 py-1 text-charcoal self-start">{label}</span>
  <p class="font-body text-body-md text-charcoal">{text}</p>
</div>'''


# ───────────────────────── pages ─────────────────────────

def page_home():
    _, inner = main_inner(load('sneh_co._home'))
    s = top_sections(inner)
    s5 = s[5].replace(
        '0 garments made · 0 suppliers chosen · 0 parents have voted · 0 questions answered',
        '0 garments made · 0 suppliers chosen · <span data-count="parentsVoted">0</span> parents have voted · '
        '<span data-count="questionsAnswered">0</span> questions answered')
    assert 'data-count' in s5

    cards = [('everyday', 'Sneh Everyday', 'Adult everyday essentials.'),
             ('little', 'Sneh Little', 'Kidswear built for play and growth.'),
             ('rewear', 'Sneh Rewear (concept)', 'Kidswear exchange for store credit.')]
    cardhtml = ''.join(f'''<div data-card="home-interest:{v}" class="bg-ivory border border-hairline p-8 rounded-sm flex flex-col justify-between gap-6 data-[selected=true]:bg-beige data-[selected=true]:border-2 data-[selected=true]:border-terracotta">
  <div><div class="flex items-center justify-between gap-2 mb-2"><h3 class="font-headline text-headline-md text-charcoal">{t}</h3>
    <span data-selected-tag hidden class="font-label text-label-sm uppercase tracking-widest bg-sage text-on-sage px-2 py-0.5">Noted</span></div>
    <p class="font-body text-body-sm text-muted">{d}</p></div>
  <button type="button" class="vote-btn self-start px-5" data-poll="home-interest" data-option="{v}" data-label-done="Noted">I'm interested</button>
</div>''' for v, t, d in cards)
    s6 = f'''<section class="max-w-7xl mx-auto px-8 lg:px-14 py-20 border-b border-hairline">
  <div class="mb-10 flex flex-col gap-2"><span class="font-label text-label-md uppercase tracking-widest text-muted">06 / WHERE SHOULD WE START?</span>
    <h2 class="font-headline text-headline-lg text-charcoal">Tell us what draws you here.</h2>
    <p class="font-body text-body-sm text-muted">Pick any that interest you. Your tap is recorded anonymously.</p></div>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">{cardhtml}</div>
</section>'''
    s9 = f'''<section id="join-home" class="max-w-3xl mx-auto px-8 py-20">
  <div class="flex flex-col gap-6">
    <span class="font-label text-label-md uppercase tracking-widest text-muted">08 / JOIN THE JOURNEY</span>
    <h2 class="font-headline text-headline-lg text-charcoal">Be part of our journey.</h2>
    {signup_wrapper(signup_compact('home', with_interests=True, consent_text='I consent to receive development updates and community polls from Sneh &amp; Co., and understand I can withdraw consent any time.'))}
  </div>
</section>'''
    body = '\n'.join([s[0], s[1], s[2], s[3], s[4], s5, s6, s[7], s[8], s9])
    write('index.html', 'Sneh & Co. — Wear. Grow. Rewear.',
          'Sneh & Co. is a pre-launch Indian family clothing brand from Bengaluru. Thoughtful everyday clothing for adults, comfortable kidswear and a concept for exchanging outgrown clothes. Built in public.',
          body, 'index.html', main_cls='flex-1')


def page_everyday():
    _, inner = main_inner(load('sneh_everyday'))
    s = top_sections(inner)
    n = [0]

    def vb(m):
        label = m.group(1)
        opt = {"I&#39;d wear this": 'yes', 'Not for me': 'no', "Tell us what&#39;s missing": 'missing'}[label]
        poll = 'everyday-study-a' if n[0] < 3 else 'everyday-study-b'
        n[0] += 1
        return f'<button type="button" class="vote-btn" data-poll="{poll}" data-option="{opt}">{label}</button>'
    s1 = re.sub(r'<button type="button" class="[^"]*">(I&#39;d wear this|Not for me|Tell us what&#39;s missing)</button>', vb, s[1])
    assert n[0] == 6, n[0]

    chips = [('fit', 'Fit'), ('fabric', 'Fabric feel'), ('care', 'Easy care'), ('colours', 'Colours'), ('price', 'Price')]
    chip_html = ''.join(f'<button type="button" class="chip-btn" data-poll="everyday-priority" data-option="{v}">{t}</button>' for v, t in chips)
    steps = [
        ('Silhouette', 'silhouette', 'radio', 'Which silhouette do you reach for most on weekdays?',
         [('shirt', 'Relaxed shirt or kurta-shirt'), ('dress', 'Easy day dress or tunic')]),
        ('Price band', 'price', 'radio', 'What price feels reasonable for an everyday piece you would wear weekly?',
         [('u999', 'Under ₹999'), ('1000-1799', '₹1,000–₹1,799'), ('1800-2799', '₹1,800–₹2,799'), ('2800-3999', '₹2,800–₹3,999'), ('4000plus', '₹4,000+')]),
        ('Frustration', 'frustration', 'text', 'What do you find hardest to get right in everyday clothing today?', []),
    ]
    s2 = f'''<section class="max-w-7xl mx-auto px-8 lg:px-14 py-20 border-b border-hairline">
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-12">
    <div class="lg:col-span-6 flex flex-col gap-6">
      <span class="font-label text-label-md uppercase tracking-widest text-muted">02 / PRIORITY CHECK</span>
      <h2 class="font-headline text-headline-lg text-charcoal">What would make you reach for it again?</h2>
      <p class="font-body text-body-sm text-muted">Pick any that matter to you.</p>
      <div class="flex flex-wrap gap-3">{chip_html}</div>
      <div data-poll-out="everyday-priority" aria-live="polite"></div>
    </div>
    {survey_block('everyday', 'EVERYDAY SURVEY', steps, 'Anonymous. We never ask for names here.', col='lg:col-span-6')}
    {survey_done('Thank you for shaping Sneh Everyday.', 'Your answers are recorded anonymously. When we narrow the first silhouettes, we will publish the outcome in our Decision Ledger.', col='lg:col-span-6')}
  </div>
</section>'''
    s4 = f'''<section class="max-w-3xl mx-auto px-8 py-20">
  <h2 class="font-headline text-headline-lg text-charcoal mb-6">Tell us what you want from everyday clothing.</h2>
  {signup_wrapper(signup_compact('everyday', fixed_interest='Sneh Everyday', consent_text='I consent to receive development updates from Sneh &amp; Co., and understand I can withdraw consent any time.', note='No product exists yet.'))}
</section>'''
    write('sneh-everyday.html', 'Sneh Everyday — Wear | Sneh & Co.',
          "Early studies for Sneh Everyday, Sneh & Co.'s adult everyday clothing. In development. Tell us what you would wear on Monday and still reach for on Friday.",
          '\n'.join([s[0], s1, s2, s[3], s4]), 'sneh-everyday.html', main_cls='flex-1')


AGES = [('newborn-2', 'Newborn–2', 'Gentle seams, easy changes, breathable layers for tiny sleepers.'),
        ('2-6', '2–6', 'Growth spurts every season. Clothes that survive knees-on-the-floor play.'),
        ('7-12', '7–12', 'Independent dressing, school-to-park comfort, fewer fussy trims.'),
        ('12plus', '12+', 'Honest silhouettes that bridge childhood and grown-up sizing.')]


def page_little():
    _, inner = main_inner(load('sneh_little'))
    s = top_sections(inner)
    cards = ''.join(f'''<article data-card="little-age:{v}" class="min-w-[280px] flex-1 snap-start bg-beige border border-dashed border-hairline p-7 rounded-sm flex flex-col justify-between gap-8 data-[selected=true]:border-2 data-[selected=true]:border-solid data-[selected=true]:border-terracotta">
  <div><div class="flex items-center justify-between gap-2 mb-3"><h3 class="font-headline text-headline-md text-charcoal">{t}</h3>
    <span data-selected-tag hidden class="font-label text-label-sm uppercase tracking-widest bg-sage text-on-sage px-2 py-0.5">Voted</span></div>
    <p class="font-body text-body-md text-charcoal">{d}</p></div>
  <div class="flex flex-col gap-4"><div data-bar-slot></div>
  <button type="button" class="vote-btn self-start" data-poll="little-age" data-option="{v}" data-bars="card" data-label-done="Voted">Vote to start here</button></div>
</article>''' for v, t, d in AGES)
    s1 = s[1]
    start = s1.index('<div class="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4">')
    end = s1.rindex('</div>')
    s1 = (s1[:start] + '<div data-poll-out="little-age" class="mb-6" aria-live="polite"></div>\n          <div class="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4" tabindex="0" aria-label="Age groups, scroll horizontally">'
          + cards + '</div>' + s1[end + 6:])

    steps = [
        ('Age', 'age', 'radio', "Which age group would you most like us to start with?", [(v, t) for v, t, _ in AGES]),
        ('Categories', 'categories', 'check', 'Which clothing categories matter most? Pick any.',
         [('essentials', 'Everyday essentials'), ('playwear', 'Playwear'), ('dresses-coords', 'Dresses and co-ords'), ('occasion', 'Comfortable occasion wear')]),
        ('Fabrics', 'fabrics', 'check', 'Fabric preferences. Pick any. (Preferences, not offerings.)',
         [('cotton', 'Soft breathable cotton'), ('muslin', 'Light muslin'), ('knits', 'Easy-wash knits'), ('banana-cotton', 'Banana fibre and cotton blend (exploring)')]),
        ('Price band', 'price', 'radio', 'Price band that feels reasonable for an everyday piece',
         [('u499', 'Under ₹499'), ('500-799', '₹500–₹799'), ('800-1199', '₹800–₹1,199'), ('1200-1799', '₹1,200–₹1,799'), ('1800plus', '₹1,800+')]),
        ('Frequency', 'frequency', 'radio', 'How often do growth spurts make you buy new clothes?',
         [('2-3-months', 'Every 2–3 months'), ('6-months', 'About every 6 months'), ('yearly', 'Once a year')]),
        ('Frustration', 'frustration', 'text', 'What is your biggest frustration when buying kidswear?', []),
    ]
    s3 = f'''<section id="survey" class="max-w-7xl mx-auto px-8 lg:px-14 py-20 border-b border-hairline">
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
    {survey_block('little', 'PARENT SURVEY', steps, 'Fabric options are "Preferences, not offerings". We never ask for children\'s names or birth dates.')}
    {info_panel('ANONYMOUS BY DESIGN', 'Six short questions. No names, no contact details, nothing about your children. When we narrow the first age group and category, we will publish the outcome in our Decision Ledger.')}
    {survey_done('Thank you for shaping Sneh Little.', "Your answers are recorded anonymously. When we narrow the first age group and category, we'll publish the outcome in our Decision Ledger.", col='lg:col-span-12')}
  </div>
</section>'''
    write('sneh-little.html', 'Sneh Little — Grow | Sneh & Co.',
          'Sneh Little is a proposed kidswear collection from Sneh & Co., in early development. Vote on which age group and everyday styles we should start with.',
          '\n'.join([s[0], s1, s[2], s3, s[4]]), 'sneh-little.html')


def page_rewear():
    _, inner = main_inner(load('sneh_rewear'))
    s = top_sections(inner)
    use = [('definitely', 'Definitely'), ('maybe', 'Maybe, depending on the credit offered'), ('no', 'Not interested')]
    matters = [('credit', 'Higher store credit'), ('doorstep', 'Easy doorstep collection'), ('quality', 'Quality and hygiene checks'), ('reuse', 'Supporting reuse and recycling')]
    s4 = f'''<section class="max-w-7xl mx-auto px-8 lg:px-14 py-20 border-b border-hairline">
  <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
    {poll_card('rewear-use', 'COMMUNITY POLL — PICK ONE', 'Would you use a clothing exchange programme?', use)}
    {poll_card('rewear-matters', 'COMMUNITY POLL — PICK ONE', 'What matters most?', matters)}
  </div>
</section>'''
    s5 = f'''<section class="max-w-3xl mx-auto px-8 py-20">
  <h2 class="font-headline text-headline-lg text-charcoal mb-6">Tell us what would make this useful.</h2>
  {signup_wrapper(signup_compact('rewear', fixed_interest='Sneh Rewear', consent_text='I consent to receive Sneh Rewear research updates from Sneh &amp; Co., and understand I can withdraw consent any time.', note='Sneh Rewear is a concept. No exchange service is active.'))}
</section>'''
    write('sneh-rewear.html', 'Sneh Rewear — Rewear | Sneh & Co.',
          'Sneh Rewear is a concept under research: exchanging eligible outgrown Sneh Little kidswear for store credit. Not active. Tell us if it would help your family.',
          '\n'.join([s[0], s[1], s[2], s[3], s4, s5]), 'sneh-rewear.html', bar=BAR_REWEAR, main_cls='flex-1')


def page_journal():
    _, inner = main_inner(load('journal_public_workshop'))
    s = top_sections(inner)
    polls = [
        ('journal-start', 'POLL 01', 'Which should we start with?', [('little', 'Sneh Little'), ('everyday', 'Sneh Everyday'), ('both', 'Both equally')]),
        ('journal-matters', 'POLL 02', 'What matters most in everyday pieces?', [('care', 'Easy care'), ('softness', 'Softness after many washes'), ('fit', 'Adjustable fit')]),
        ('journal-palette', 'POLL 03', 'Preferred colour palette for first explorations?', [('earth', 'Warm earth and ivory neutrals'), ('pastel', 'Soft muted pastels'), ('prints', 'Playful prints')]),
        ('journal-test', 'POLL 04', 'Would you test pre-production samples for fit feedback?', [('yes', 'Yes, happy to share notes'), ('maybe', 'Maybe later')]),
    ]
    cards = ''.join(poll_card(p, t, q, o, wrap='bg-beige border border-dashed border-hairline p-7 rounded-sm flex flex-col gap-4') for p, t, q, o in polls)
    s2 = f'''<section id="polls" class="max-w-7xl mx-auto px-8 lg:px-14 py-16 border-b border-hairline">
  <span class="font-label text-label-md uppercase tracking-widest text-muted block mb-3">OPEN POLLS</span>
  <p class="font-body text-body-sm text-muted mb-8">Results appear once at least 20 parents have voted, so no poll shows a misleading early number.</p>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-6">{cards}</div>
</section>'''
    s4 = s[4].replace('Useful, not promotional', 'Coming soon')
    cut = s4.rindex('<div class="lg:col-span-5')
    s4 = s4[:cut] + f'''<div class="lg:col-span-5 bg-beige border border-dashed border-hairline p-7 rounded-sm flex flex-col gap-4">
      <h3 class="font-headline text-headline-sm text-charcoal">What should we look into?</h3>
      <form data-suggest novalidate class="relative flex flex-col gap-4">
        <textarea name="text" rows="3" maxlength="600" placeholder="Share a garment problem, fabric question, or sizing note..." class="field" aria-label="Your suggestion"></textarea>
        <p class="font-body text-body-sm text-muted">Anonymous. Please don't include names or contact details.</p>
        {HONEYPOT}
        <p data-form-error class="hidden font-body text-body-sm text-error" role="alert"></p>
        <p data-form-success hidden class="font-body text-body-sm text-charcoal bg-sage px-3 py-2 rounded-sm" role="status">Thank you. We read every suggestion.</p>
        <button type="submit" class="btn-primary self-start">Send suggestion</button>
      </form>
    </div>
  </div>
</section>'''
    write('journal.html', 'Journal — Build With Us | Sneh & Co.',
          "Sneh & Co.'s public workshop: build log, open polls, the Decision Ledger and a way to suggest what we should look into before any garment is made.",
          '\n'.join([s[0], s[1], s2, s[3], s4]), 'journal.html')


def page_story():
    _, inner = main_inner(load('our_story'))
    s = top_sections(inner)
    founder = re.sub(r'<div class="bg-surface-subtle border border-dashed border-hairline h-48[\s\S]*?</div>\s*', '', s[2], count=1)
    assert 'Founder portrait slot' not in founder
    write('our-story.html', 'Our Story | Sneh & Co.',
          "Every brand starts somewhere. This is Sneh & Co.'s somewhere: a family clothing brand from Bengaluru, built in public.",
          '\n'.join([s[0], s[1], founder, s[3]]), 'our-story.html', main_cls='flex-1')


def page_join():
    interests = interest_checks(labels={'Sneh Everyday': 'Sneh Everyday', 'Sneh Little': 'Sneh Little', 'Sneh Rewear': 'Sneh Rewear (concept)'})
    roles = ''.join(
        f'<label class="inline-flex items-center gap-2 bg-ivory border border-hairline px-3.5 py-2 rounded-sm cursor-pointer has-[:checked]:border-charcoal">'
        f'<input type="radio" name="role" value="{r}"><span class="font-body text-body-sm text-charcoal">{r}</span></label>'
        for r in ['Parent', 'Prospective customer', 'Clothing enthusiast', 'Other'])
    main = f'''<section class="max-w-6xl mx-auto px-8 lg:px-14 py-16">
  <div class="max-w-3xl flex flex-col gap-5 mb-12">
    <span class="font-label text-label-md uppercase tracking-widest text-muted">FOUNDING LIST</span>
    <h1 class="font-display text-display-lg text-charcoal text-balance">Let's build something thoughtful together.</h1>
    <p class="font-body text-body-lg text-charcoal text-pretty">Join a small list of parents, shoppers and clothing lovers who vote on what we explore and hear honest updates as we learn. Joining is free. It gives you a voice, not early access.</p>
  </div>
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start" data-signup-wrap>
    <form data-signup data-source="join" novalidate class="relative lg:col-span-7 bg-beige border border-dashed border-hairline p-8 rounded-sm flex flex-col gap-5">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label class="flex flex-col gap-2"><span class="{LBL} text-charcoal">Name (optional)</span><input type="text" name="name" autocomplete="given-name" maxlength="60" placeholder="Your name" class="field"></label>
        <label class="flex flex-col gap-2"><span class="{LBL} text-charcoal">Email or phone (one required)</span><input type="text" name="contact" inputmode="email" autocomplete="email" placeholder="you@domain.com or +91..." class="field" required></label>
      </div>
      <label class="flex flex-col gap-2"><span class="{LBL} text-charcoal">WhatsApp (optional)</span><input type="tel" name="whatsapp" autocomplete="tel" placeholder="+91 98..." class="field"></label>
      <div class="flex flex-col gap-2"><span class="{LBL} text-charcoal">Interested in</span><div class="flex flex-wrap gap-3">{interests}</div></div>
      <div class="flex flex-col gap-2"><span class="{LBL} text-charcoal">I am a</span><div class="flex flex-wrap gap-3">{roles}</div></div>
      <label class="flex items-start gap-3 pt-1"><input type="checkbox" name="consent" class="mt-1 rounded-none"><span class="font-body text-body-sm text-charcoal">I consent to receive development updates and community polls from Sneh &amp; Co., and understand I can withdraw consent any time.</span></label>
      <p class="font-body text-body-sm text-muted">We only store what you share here. Read our <a href="privacy.html" class="underline text-charcoal">Privacy &amp; DPDP Notice</a>.</p>
      {HONEYPOT}{ERR}
      <div class="flex flex-col gap-2 pt-2">
        <button type="submit" class="btn-primary self-start">Join Sneh &amp; Co.</button>
        <p class="font-body text-body-sm text-muted">No product exists yet. Joining does not guarantee access to anything.</p>
      </div>
    </form>
    <aside data-signup-info class="lg:col-span-5 bg-ivory border border-hairline p-8 rounded-sm flex flex-col gap-4">
      <span class="font-label text-label-sm uppercase tracking-widest border border-hairline px-2.5 py-1 text-charcoal self-start">WHAT JOINING MEANS</span>
      <ul class="font-body text-body-md text-charcoal flex flex-col gap-3 list-none">
        <li>Free, and you can leave any time.</li>
        <li>A voice in what we explore first, through polls and the Decision Ledger.</li>
        <li>Honest updates, not promotions. No product exists yet.</li>
      </ul>
    </aside>
    <aside data-form-success hidden class="lg:col-span-12 bg-sage text-on-sage p-8 rounded-sm flex flex-col gap-4" role="status">
      <div class="flex items-center gap-4">
        <svg class="w-10 h-10 text-on-sage shrink-0" viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="pencil-tick" d="M7 19l7 7 15-15"></path></svg>
        <h2 class="font-headline text-headline-md text-on-sage">You're in. We'll share honest updates as we learn.</h2>
      </div>
      <p class="font-body text-body-sm text-on-sage">Thank you for joining the Founding List. When we open a new poll or publish a Decision Ledger entry, we'll let you know.</p>
    </aside>
  </div>
</section>'''
    write('join.html', 'Join the Founding List | Sneh & Co.',
          'Join the Sneh & Co. Founding List: a free list for parents and clothing lovers who want to vote on what we explore and hear honest updates. No product exists yet.',
          main, 'index.html', main_cls='flex-1')


def page_privacy():
    sec = 'flex flex-col gap-3 border-b border-hairline pb-8'
    lab = 'font-label text-label-md uppercase tracking-widest text-muted'
    h = 'font-headline text-headline-md text-charcoal'
    p = 'font-body text-body-md text-charcoal'
    main = f'''<article class="max-w-3xl mx-auto px-8 py-20 flex flex-col gap-12">
  <header class="border-b border-hairline pb-8 flex flex-col gap-5">
    <span class="{lab}">PRIVACY &amp; DPDP NOTICE</span>
    <h1 class="font-display text-display-lg text-charcoal text-balance">Your data belongs to you. Here is how we handle it.</h1>
    <div class="flex flex-wrap gap-6 pt-2 text-body-sm font-body text-muted">
      <span><strong class="text-charcoal font-medium">Data Fiduciary:</strong> Sneh &amp; Co., Bengaluru</span>
      <span><strong class="text-charcoal font-medium">Last updated:</strong> December 2026</span>
      <span><strong class="text-charcoal font-medium">Grievance contact:</strong> hellosnehandco@gmail.com</span>
    </div>
  </header>
  <section class="{sec}"><span class="{lab}">01 / WHAT WE COLLECT</span><h2 class="{h}">Only what you choose to share.</h2>
    <p class="{p}">When you join the Founding List, we collect your name (optional), your email address or phone number, an optional WhatsApp number, the pillars you are interested in, how you describe yourself (optional), the page you joined from, and the date and time you gave consent.</p>
    <p class="{p}">When you vote in a poll or complete a survey, the answers are stored anonymously. Your browser keeps a random identifier so that each poll accepts one vote per visitor. It is not linked to your name, email or phone number. Suggestions you send are stored as text only, so please do not include personal details in them.</p>
    <p class="{p}"><strong>What we never collect:</strong> payment details, advertising or retargeting trackers, and children's personal data (names, birth dates or photos).</p>
    <p class="{p}">We use Google Analytics 4 to understand which pages and sections are read. This is aggregate measurement, not advertising.</p></section>
  <section class="{sec}"><span class="{lab}">02 / PURPOSE AND CONSENT</span><h2 class="{h}">Shaping our first edition together.</h2>
    <p class="{p}">We use your contact details only to send pre-launch development updates, community polls and fit-testing invitations when samples exist. We only contact you after you tick the consent box, and you can withdraw consent at any time using the unsubscribe link in any message or by writing to us. We never sell or rent your data.</p>
    <p class="{p}"><strong>Service providers:</strong> Brevo (email list management), Netlify (website hosting and storage of anonymous poll and survey answers) and Google (analytics). These providers may process data on servers outside India.</p></section>
  <section class="{sec}"><span class="{lab}">03 / YOUR RIGHTS</span><h2 class="{h}">Under India's Digital Personal Data Protection (DPDP) Act.</h2>
    <p class="{p}">You have the right to access the data we hold about you, to ask for correction or erasure, to withdraw your consent at any time, and to seek grievance redressal by writing to hellosnehandco@gmail.com. We aim to reply within 30 days.</p></section>
  <section class="{sec}"><span class="{lab}">04 / STORAGE AND RETENTION</span><h2 class="{h}">Kept only as long as needed.</h2>
    <p class="{p}">Your contact details are kept while you remain on the Founding List, or until you ask us to delete them. Anonymous poll and survey answers cannot be traced back to a person, so they are kept as aggregate research data. This site is not directed at children, and we do not knowingly collect children's data.</p></section>
  <section class="flex flex-col gap-3"><span class="{lab}">05 / CHANGES</span><h2 class="{h}">If this notice changes.</h2>
    <p class="{p}">We will update the date at the top of this page whenever we change how we handle data.</p></section>
</article>'''
    write('privacy.html', 'Privacy & DPDP Notice | Sneh & Co.',
          'How Sneh & Co. collects, uses and protects your data under the DPDP Act: Founding List signups, anonymous polls and surveys, analytics and your rights.',
          main, 'index.html', main_cls='flex-1')


def page_404():
    main = '''<section class="max-w-3xl mx-auto px-8 py-32 flex flex-col gap-6">
  <span class="font-label text-label-md uppercase tracking-widest text-muted">404 / NOT FOUND</span>
  <h1 class="font-display text-display-lg text-charcoal text-balance">This pencil mark isn't on the doorframe.</h1>
  <p class="font-body text-body-lg text-charcoal">The page you were looking for does not exist. Let's get you back.</p>
  <a href="index.html" class="btn-primary self-start">Back to home</a>
</section>'''
    write('404.html', 'Page not found | Sneh & Co.', 'Page not found.', main, '', main_cls='flex-1')


def extras():
    pages = ['', 'sneh-everyday.html', 'sneh-little.html', 'sneh-rewear.html', 'our-story.html', 'journal.html', 'join.html', 'privacy.html']
    (OUT / 'sitemap.xml').write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + ''.join(f'  <url><loc>{SITE}/{p}</loc></url>\n' for p in pages) + '</urlset>\n')
    (OUT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /.netlify/\nSitemap: {SITE}/sitemap.xml\n')


if __name__ == '__main__':
    page_home(); page_everyday(); page_little(); page_rewear(); page_journal(); page_story(); page_join(); page_privacy(); page_404(); extras()
