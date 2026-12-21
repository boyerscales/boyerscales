#!/usr/bin/env node
/* Makes setup/prefill/<slug>.json, the facts /setup/?for=<slug> fills in for a shop.

   node _tools/setup-prefill.js <slug> [more slugs...]

   It reads the shop's preview page (https://preview.boyerscales.com/<slug>, a database preview or a
   hand-built custom page), takes the CFG object the page carries, and keeps only public business facts
   in the v5 intake shape: name, Instagram, site, city, how they work, services, sizes, add-ons, hours,
   booking rules, accent, about. Never phones, photos, legal or anything private.
   The preview host sends no CORS header, so the browser can't read it from boyerscales.com. That's why
   this runs ahead of time and the file ships with the site. The form also reads the dashboard's public
   schedule live (it has CORS) and the bot's partial intake row (get_setup_prefill RPC), both on top of this.
   This folder starts with an underscore, so GitHub Pages (Jekyll) never publishes it. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const PREVIEW = 'https://preview.boyerscales.com/';
const OUT = path.join(__dirname, '..', 'setup', 'prefill');
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SLUG_RE = /^[a-z0-9][a-z0-9._-]{1,60}$/;

const str = (s, n) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n || 300) : '');
const num = (v) => {
  if (typeof v === 'number' && isFinite(v)) return v;
  const m = /\$?\s*(\d[\d,]*(?:\.\d+)?)/.exec(String(v == null ? '' : v));
  return m ? Number(m[1].replace(/,/g, '')) : null;
};

function readCfg(html) {
  const m = /(?:const|let|var)\s+CFG\s*=\s*(\{[\s\S]*?\});\s*\/\/\s*end CFG/.exec(html);
  if (!m) throw new Error('no CFG on the page');
  return JSON.parse(m[1]);
}

function toV5(slug, c) {
  const list = (a) => (Array.isArray(a) ? a : []);
  const [city, state] = str(c.CITY).split(/\s*,\s*/);
  const sizes = list(c.SIZES).map((s, i) => ({ name: str(s[0], 60), add: i === 0 ? 0 : num(s[1]), id: str(s[2], 20) || null })).filter((s) => s.name);
  const services = [], quote = [];
  list(c.SERVICES).forEach((s) => {
    const name = str(s.label, 120);
    if (!name) return;
    const price = typeof s.from === 'number' && s.from > 0 ? s.from : null;
    if (price === null && s.book === false) { quote.push(name); return; }
    const items = list(s.items).map((x) => str(x, 120)).filter(Boolean);
    services.push({
      name, price, from: s.book === false, minutes: Number(s.minutes) > 0 ? Number(s.minutes) : null,
      includes: str(items.length ? items.join('; ') : s.blurb, 240), book: s.book !== false,
    });
  });
  const addons = list(c.ADDONS).map((a) => {
    const o = { name: str(a[0], 120), price: num(a[1]), minutes: null };
    if (typeof a[1] === 'string' && str(a[1])) o.note = str(a[1], 80);
    return o;
  }).filter((a) => a.name);
  let hours = null;
  if (c.HOURS && typeof c.HOURS === 'object') {
    hours = {};
    DAYS.forEach((d, i) => { const h = c.HOURS[i] || c.HOURS[String(i)]; hours[d] = Array.isArray(h) && h[0] && h[1] ? { open: h[0], close: h[1] } : null; });
  }
  const areas = list(c.AREAS).length ? list(c.AREAS) : list(c.COPY && c.COPY.places);
  const ig = c.INSTAGRAM && c.INSTAGRAM.handle ? str(c.INSTAGRAM.handle, 60).replace(/^@/, '') : '';
  const accent = c.PALETTE && /^#[0-9a-f]{6}$/i.test(c.PALETTE.accent || '') ? c.PALETTE.accent.toLowerCase() : null;
  return {
    v: 5, source: 'preview', slug, made: new Date().toISOString().slice(0, 10),
    lead_handle: ig || slug,
    business: {
      name: str(c.BUSINESS, 160), instagram: ig ? '@' + ig : '', website: str(c.WEBSITE, 300),
      city: str(city, 120), state: /^[A-Z]{2}$/.test(state || '') ? state : '',
      service_mode: ['mobile', 'shop', 'both'].includes(c.MODE) ? c.MODE : null,
      areas: areas.map((a) => str(a, 60)).filter(Boolean).slice(0, 20),
    },
    services, sizes, addons, quote_only: quote,
    hours,
    booking: {
      lead_hours: Number(c.LEAD_HOURS) > 0 ? Number(c.LEAD_HOURS) : null,
      horizon_days: Number(c.HORIZON) > 0 ? Number(c.HORIZON) : null,
    },
    brand: { accent, about: str(c.ABOUT, 600) },
  };
}

async function main() {
  const slugs = process.argv.slice(2);
  if (!slugs.length) { console.error('usage: node _tools/setup-prefill.js <slug> [more slugs]'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  let bad = 0;
  for (const slug of slugs) {
    try {
      if (!SLUG_RE.test(slug)) throw new Error('not a slug');
      const r = await fetch(PREVIEW + encodeURIComponent(slug), { headers: { Accept: 'text/html' } });
      if (!r.ok) throw new Error('preview answered ' + r.status);
      const v5 = toV5(slug, readCfg(await r.text()));
      const file = path.join(OUT, slug + '.json');
      fs.writeFileSync(file, JSON.stringify(v5, null, 1) + '\n');
      console.log('wrote', path.relative(process.cwd(), file), '|', v5.business.name, '|', v5.services.length, 'services');
    } catch (e) {
      bad++; console.error(slug + ':', e.message);
    }
  }
  process.exit(bad ? 1 : 0);
}
main();
