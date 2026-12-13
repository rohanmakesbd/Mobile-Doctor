/* ──────────────────────────────────────────────────────────
   Mobile Doctor — CI verification
   Checks that every asset referenced by index.html exists,
   the manifest is valid JSON, and the service-worker shell
   entries all exist. Exits non-zero on any failure.
   ────────────────────────────────────────────────────────── */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
let failed = false;
const ok = (m) => console.log(`  ✓ ${m}`);
const bad = (m) => { console.error(`  ✗ ${m}`); failed = true; };

const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

console.log('Mobile Doctor — preflight check');

/* ── index.html — local asset references ── */
console.log('\n[ index.html — local references ]');
try {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((u) => !/^(https?:|mailto:|#|data:)/.test(u))
    .map((u) => u.replace(/^\.\//, '').split('#')[0].split('?')[0]);
  const seen = new Set();
  for (const ref of refs) {
    if (!ref || seen.has(ref)) continue;
    seen.add(ref);
    if (exists(ref)) ok(ref);
    else bad(`missing file referenced in index.html: ${ref}`);
  }
} catch (e) { bad(`index.html read error: ${e.message}`); }

/* ── manifest.webmanifest ── */
console.log('\n[ manifest.webmanifest ]');
try {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  ok('manifest is valid JSON');
  if (!manifest.name) bad('manifest.name missing');
  if (!manifest.short_name) bad('manifest.short_name missing');
  if (!manifest.start_url) bad('manifest.start_url missing');
  if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) bad('manifest icons missing');
  else for (const icon of manifest.icons) {
    const p = icon.src.replace(/^\.\//, '');
    if (exists(p)) ok(`icon ${icon.src} (${icon.sizes})`);
    else bad(`icon file missing: ${icon.src}`);
  }
} catch (e) { bad(`manifest: ${e.message}`); }

/* ── service worker shell entries ── */
console.log('\n[ service-worker.js — shell entries ]');
try {
  const sw = read('service-worker.js');
  const entries = [...sw.matchAll(/'(\.\/[^']+)'/g)]
    .map((m) => m[1].replace(/^\.\//, '').split('#')[0])
    .filter((u) => !u.startsWith('assets/favicon') || true); // keep everything
  const seen = new Set();
  for (const e of entries) {
    if (!e || seen.has(e)) continue;
    seen.add(e);
    if (exists(e)) ok(e);
    else bad(`service worker precache entry missing: ${e}`);
  }
} catch (e) { bad(`service worker: ${e.message}`); }

/* ── version.json ── */
console.log('\n[ version.json ]');
try {
  const v = JSON.parse(read('version.json'));
  ok('version.json is valid JSON');
  if (!v.version) bad('version.json.version missing');
} catch (e) { bad(`version.json: ${e.message}`); }

/* ── JS modules ── */
console.log('\n[ JS modules ]');
for (const f of ['js/app.js', 'js/detect.js', 'js/data.js', 'js/report.js', 'js/update.js']) {
  if (exists(f)) ok(f);
  else bad(`missing JS module: ${f}`);
}

/* ── GitHub workflows ── */
console.log('\n[ GitHub workflows ]');
for (const f of ['.github/workflows/ci.yml', '.github/workflows/deploy.yml', '.github/workflows/build-apk.yml']) {
  if (exists(f)) ok(f);
  else bad(`missing workflow: ${f}`);
}

console.log(failed ? '\nPREFLIGHT FAILED ✗' : '\nPREFLIGHT PASSED ✓');
process.exit(failed ? 1 : 0);
