#!/usr/bin/env node
// Regenerates the offline snapshot embedded in the HTML page.
//
//   node build-snapshot.js
//
// The page works without this — it refreshes from the API on demand — but the
// built-in snapshot is what patients see before the first refresh, and if it
// goes stale the prices shown on load are wrong. Re-run when prices change.
//
// Selection and pricing rules are read directly out of the HTML file so this
// script and the live refresh path cannot disagree about what counts as a
// glaucoma product or what a package costs.

const fs = require('fs');
const path = require('path');

const API_URL = 'https://us-central1-costplusdrugs-publicapi.cloudfunctions.net/main';
const HTML = path.join(__dirname, 'index.html');

function extract(src, name) {
  const m = src.match(new RegExp(`const ${name} = (/.*?/[a-z]*);`));
  if (!m) throw new Error(`Could not find ${name} in the HTML — did the page change?`);
  return eval(m[1]);
}

(async () => {
  const html = fs.readFileSync(HTML, 'utf8');
  const TOPICAL = extract(html, 'TOPICAL_ACTIVES');
  const ORAL = extract(html, 'ORAL_ACTIVES');
  const EXCLUDED = extract(html, 'EXCLUDED_BRANDS');
  const markup = parseFloat(html.match(/const MARKUP = ([\d.]+)/)[1]);
  const fee = parseFloat(html.match(/const PHARMACY_FEE = ([\d.]+)/)[1]);

  const res = await fetch(API_URL);
  if (!res.ok) throw new Error(`API returned HTTP ${res.status}`);
  const all = (await res.json()).results || [];
  if (!all.length) throw new Error('API returned no records');

  const rows = all
    .filter(r => {
      if (EXCLUDED.test(r.brand_name || '')) return false;
      const isPill = r.pill_nonpill === 'Pill';
      return isPill ? ORAL.test(r.medication_name || '') : TOPICAL.test(r.medication_name || '');
    })
    .map(r => {
      const isPill = r.pill_nonpill === 'Pill';
      const units = isPill ? (parseFloat(r.medispan_pack_size) || 1) : 1;
      const unit = parseFloat(String(r.unit_price).replace(/[^0-9.]/g, '')) || 0;
      return {
        generic: r.medication_name || '', brand: r.brand_name || '',
        strength: r.strength || '', form: r.form || '',
        packSize: r.medispan_pack_size || '', packUnits: r.medispan_pack_size_units || '',
        unitPrice: r.unit_price || '', url: r.url || '', isPill,
        category: isPill ? 'Oral' : 'Topical',
        estimate: +(unit * units * markup + fee).toFixed(2)
      };
    })
    .sort((a, b) => (a.generic + a.strength).localeCompare(b.generic + b.strength));

  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const updated = html
    .replace(/\/\*SNAPSHOT_START\*\/[\s\S]*?\/\*SNAPSHOT_END\*\//,
             '/*SNAPSHOT_START*/' + JSON.stringify(rows) + '/*SNAPSHOT_END*/')
    .replace(/(<span id="priceUpdated">)[^<]*(<\/span>)/, `$1${today}$2`);

  fs.writeFileSync(HTML, updated);
  console.log(`Embedded ${rows.length} products (${rows.filter(r => !r.isPill).length} topical, ` +
              `${rows.filter(r => r.isPill).length} oral), dated ${today}.`);
})().catch(e => { console.error('Failed:', e.message); process.exit(1); });
