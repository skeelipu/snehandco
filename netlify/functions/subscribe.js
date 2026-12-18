// Founding List signup -> Brevo.
// Keeps the original contract: POST /.netlify/functions/subscribe  ->  { success: boolean }
// Secrets (Netlify env vars, never in the browser):
//   BREVO_API_KEY            existing
//   BREVO_FOUNDING_LIST_ID   NEW list for this site. Deliberately NOT the old waitlist list.
// The old BREVO_LIST_ID is intentionally not used here (old waitlist copy promised "first access").

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTERESTS = ['Sneh Everyday', 'Sneh Little', 'Sneh Rewear'];
const ROLES = ['Parent', 'Prospective customer', 'Clothing enthusiast', 'Other'];

const reply = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

function normalisePhone(raw) {
  if (!raw) return '';
  const s = String(raw).replace(/[\s\-().]/g, '');
  if (/^\+\d{10,14}$/.test(s)) return s;
  if (/^\d{10}$/.test(s)) return '+91' + s;
  if (/^0\d{10}$/.test(s)) return '+91' + s.slice(1);
  if (/^91\d{10}$/.test(s)) return '+' + s;
  return '';
}

const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

async function brevoCreate(payload) {
  const res = await fetch('https://api.brevo.com/v3/contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': process.env.BREVO_API_KEY },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  return { ok: res.status === 201 || res.status === 204, status: res.status, text };
}

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return reply(405, { success: false, error: 'method_not_allowed' });

  let data;
  try {
    if ((event.body || '').length > 10000) throw new Error('too large');
    data = JSON.parse(event.body || '{}');
  } catch {
    return reply(400, { success: false, error: 'bad_request' });
  }

  if (data.website) return reply(200, { success: true }); // honeypot: bots see "success"

  const listId = parseInt(process.env.BREVO_FOUNDING_LIST_ID, 10);
  if (!process.env.BREVO_API_KEY || !listId) {
    console.error('subscribe: BREVO_API_KEY or BREVO_FOUNDING_LIST_ID is not set in Netlify env vars');
    return reply(500, { success: false, error: 'server_not_configured' });
  }

  // Consent is mandatory (DPDP). The browser must send consent === true.
  if (data.consent !== true) return reply(400, { success: false, error: 'consent_required' });

  // "Email or phone" field, with legacy { email } still accepted.
  const contact = clip(data.contact || data.email, 120);
  let email = '';
  let phone = '';
  if (contact.includes('@')) {
    if (!EMAIL_RE.test(contact)) return reply(400, { success: false, error: 'invalid_email' });
    email = contact.toLowerCase();
  } else if (contact) {
    phone = normalisePhone(contact);
    if (!phone) return reply(400, { success: false, error: 'invalid_phone' });
  }
  const whatsapp = normalisePhone(clip(data.whatsapp, 20));
  if (data.whatsapp && !whatsapp) return reply(400, { success: false, error: 'invalid_whatsapp' });
  if (!email && !phone && !whatsapp) return reply(400, { success: false, error: 'contact_required' });

  const interests = (Array.isArray(data.interests) ? data.interests : [])
    .filter((i) => INTERESTS.includes(i));
  const role = ROLES.includes(data.role) ? data.role : '';
  const name = clip(data.name, 60);
  const source = clip(data.source, 40) || 'unknown';
  const now = new Date();

  const core = { SOURCE: source, SIGNUP_DATE: now.toISOString().split('T')[0] };
  if (name) core.FIRSTNAME = name;
  const phones = {};
  if (phone || whatsapp) phones.SMS = phone || whatsapp;
  if (whatsapp) phones.WHATSAPP = whatsapp;
  const extras = { CONSENT_TS: now.toISOString() };
  if (interests.length) extras.INTERESTS = interests.join(', ');
  if (role) extras.ROLE = role;

  const base = { listIds: [listId], updateEnabled: true };
  if (email) base.email = email;

  // Try the full record first. If Brevo rejects an attribute that has not been created
  // in the account yet, fall back so the signup is never lost.
  const attempts = [
    { ...core, ...phones, ...extras },
    { ...core, ...phones },
    { ...core },
  ];
  let last;
  for (const attributes of attempts) {
    last = await brevoCreate({ ...base, attributes });
    if (last.ok) return reply(200, { success: true });
    if (last.status !== 400) break;
    console.error('subscribe: Brevo 400, retrying with fewer attributes:', last.text.slice(0, 300));
  }
  console.error('subscribe: Brevo failed', last.status, last.text.slice(0, 300));
  return reply(500, { success: false, error: 'upstream_failed' });
};
