# Sneh & Co. — pre-launch site (v2)

Static site (no build step) plus Netlify Functions. Design from Stitch; brand rules from the Brand Strategy & Project Plan v1.0.
Live at **snehandco.com**. Contact: hello@snehandco.com · Instagram: instagram.com/sneh_co

## What is in the repo

```
index.html  sneh-everyday.html  sneh-little.html  sneh-rewear.html
our-story.html  journal.html  join.html  privacy.html  404.html
favicon.ico  favicon-32.png  apple-touch-icon.png  CNAME  robots.txt  sitemap.xml
assets/  logo.png (original)  logo-crop.png (transparent, used on site)  css/site.css  js/site.js  img/
netlify.toml  package.json  .env.example
netlify/functions/
   subscribe.js      Founding List signup  -> Brevo
   vote.mjs          one vote per visitor per poll  -> Netlify Blobs
   counts.mjs        live honest counters + poll results (hidden until 20 votes)
   survey.mjs        anonymous Sneh Little (6 steps) and Everyday (3 steps) surveys  -> Blobs
   suggest.mjs       anonymous suggestion box  -> Blobs
   admin-export.mjs  token-protected export of surveys, suggestions, raw poll counts
   _shared/          poll + survey allow-lists, helpers
tools/              only needed if you change the design (see bottom)
```

## Data flow

| Visitor action | Page | Goes to | Stored in |
|---|---|---|---|
| "Count Me In" / "Join Sneh & Co." (consent ticked) | Home, Everyday, Rewear, Join | `/.netlify/functions/subscribe` | **Brevo** list `BREVO_FOUNDING_LIST_ID` |
| "I'm interested", "Vote…", poll buttons, chips | Home, Everyday, Little, Rewear, Journal | `/vote` then `/counts` | Netlify Blobs `votes` (anonymous browser id) |
| Parent / Everyday survey | Little, Everyday | `/survey` | Netlify Blobs `surveys` (no contact data) |
| Suggestion box | Journal | `/suggest` | Netlify Blobs `suggestions` |
| Page and section views, clicks, signups | all | Google Analytics 4 `G-089S2098W9` (unchanged) | GA4 |

Brevo contact fields written: `FIRSTNAME`, `SMS` (phone), `WHATSAPP`, `INTERESTS`, `ROLE`, `CONSENT_TS`, `SOURCE` (e.g. `home`, `join`, `rewear`, `everyday`), `SIGNUP_DATE`.

## Setup checklist (do these in order)

1. **Brevo — new list.** Contacts → Lists → create **"Sneh & Co Founding List"**. Note its numeric ID.
   Do not reuse the old waitlist list: those people were told waitlist members get "first access", and this site promises no early access.
2. **Brevo — contact attributes** (Contacts → Settings → Contact attributes). Create exactly these names if missing:
   `INTERESTS` (Text), `ROLE` (Text), `CONSENT_TS` (Text), `SOURCE` (Text), `SIGNUP_DATE` (Date).
   `FIRSTNAME`, `SMS` and `WHATSAPP` already exist by default. If an attribute is missing, the function still saves the signup (it retries with fewer fields) but you lose that data.
3. **Netlify — environment variables** (Site configuration → Environment variables):
   - `BREVO_API_KEY` — keep your existing value.
   - `BREVO_FOUNDING_LIST_ID` — the new list ID from step 1. **Required. Signups return an error without it.**
   - `ADMIN_TOKEN` — a long random string you invent (for the export endpoint).
   - Leave `BREVO_LIST_ID` as is; the new code does not use it.
4. **Netlify — confirm it serves snehandco.com.** The old repo has a `CNAME` file (a GitHub Pages leftover), but the form needs Netlify Functions. In Netlify: Add new site → Import from Git → pick this repo. Build command: *(empty)*. Publish directory: `.` (netlify.toml already says this). Domain settings: snehandco.com. If you already had a `netlify.toml`, replace it with this one.
5. **Deploy**, then test on the live site: submit the Home form with your own email, check it appears in the Founding List in Brevo with the attributes above.
6. **Localise images.** The 9 Stitch photos are hot-linked from Google and can expire. On your computer run `python3 tools/localize-images.py`, then commit `assets/img/` and the changed `.html` files.
7. **Real photos.** Every photo is labelled "Visual inspiration". When you have real photography, replace the images and keep the captions honest.
8. **Instagram.** Footer links to `instagram.com/sneh_co` (the handle in your old site's code). The old README said `snehandco`. Fix the footer link in `tools/build_site.py` if `sneh_co` is wrong.

## Reading your data

```
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" https://snehandco.com/.netlify/functions/admin-export
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" "https://snehandco.com/.netlify/functions/admin-export?type=suggestions"
```
`type` can be `suggestions`, `surveys` or `polls`. Poll counts here ignore the public 20-vote threshold. Contacts live in Brevo.

## Honesty rules built in

- No countdown, launch date, prices, stock, cart, reviews or product claims. Fabric = "exploring, not yet verified, no supplier chosen".
- Counters show real numbers only: `0 garments made · 0 suppliers chosen`, plus live voters and answers.
- Poll results stay hidden until a poll has 20 votes, so early numbers never mislead.
- Sneh Rewear is labelled "Concept under research. Not active." on every page.
- Joining never promises access. Consent is required on every form and stored with a timestamp (`CONSENT_TS`).

## Things added that were not in the Stitch design (review them)

- Mobile menu, mobile progress line, and a ruler that follows the page sections.
- Everyday survey steps 2 and 3 (price band, biggest frustration). Stitch only showed step 1. Adult price bands (Under ₹999 … ₹4,000+) are my placeholders for research; edit in `tools/build_site.py`.
- Journal "Learn" cards say **Coming soon** (no articles exist yet).
- Privacy page expanded to match what the code really does (Brevo, Netlify, Google Analytics, anonymous votes, retention). Have it reviewed before launch.
- Removed from the design: fake poll percentages, the "Founder portrait slot" placeholder, and every "Sneh Circle" mention (now "Founding List").

## Local development

`npm install` (installs `@netlify/blobs`), then `npx netlify dev` to run pages and functions together. Put the env vars from `.env.example` in a local `.env`.

## Changing the design (optional)

`tools/build_site.py` regenerates the pages from a Stitch export; `tools/tailwind.config.js` + `tools/input.css` compile `assets/css/site.css`.
```
python3 tools/build_site.py /path/to/stitch_export_folder
cd tools && npm install && npm run css
```
