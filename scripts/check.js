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
  if (!v.versionName || !v.versionCode) bad('version.json needs versionName + versionCode');
} catch (e) { bad(`version.json: ${e.message}`); }

/* ── JS modules ── */
console.log('\n[ JS modules ]');
for (const f of ['js/app.js', 'js/detect.js', 'js/data.js', 'js/report.js', 'js/update.js', 'js/update-core.js']) {
  if (exists(f)) ok(f);
  else bad(`missing JS module: ${f}`);
}

/* ── GitHub workflows ── */
console.log('\n[ GitHub workflows ]');
for (const f of ['.github/workflows/ci.yml', '.github/workflows/deploy.yml', '.github/workflows/release-apk.yml']) {
  if (exists(f)) ok(f);
  else bad(`missing workflow: ${f}`);
}

/* ── version consistency (version.json ⇄ android/app_version.xml) ── */
console.log('\n[ version consistency ]');
try {
  const v = JSON.parse(read('version.json'));
  const expected = String(v.versionName).split('-')[0].split('.')
    .reduce((acc, n, i) => acc + (parseInt(n, 10) || 0) * [10000, 100, 1][i], 0);
  if (v.versionCode !== expected) bad(`versionCode ${v.versionCode} does not match versionName ${v.versionName} (expected ${expected})`);
  else ok(`versionCode ${v.versionCode} matches versionName ${v.versionName}`);

  const xml = read('android/app/src/main/res/values/app_version.xml');
  const code = (xml.match(/app_version_code">(\d+)</) || [])[1];
  const name = (xml.match(/app_version_name"[^>]*>([^<]+)</) || [])[1];
  if (code !== String(v.versionCode)) bad(`app_version.xml code ${code} ≠ version.json ${v.versionCode} (run npm run version:bump)`);
  else if (name !== v.versionName) bad(`app_version.xml name ${name} ≠ version.json ${v.versionName}`);
  else ok('android app_version.xml is in sync');
} catch (e) { bad(`version consistency: ${e.message}`); }

/* ── Android project (in-app updater) ── */
console.log('\n[ Android project ]');
for (const f of [
  'android/app/build.gradle',
  'android/settings.gradle',
  'android/variables.gradle',
  'android/gradlew',
  'android/app/src/main/AndroidManifest.xml',
  'android/app/src/main/java/com/mobiledoctor/app/MainActivity.java',
  'android/app/src/main/java/com/mobiledoctor/app/ApkUpdaterPlugin.java',
  'android/app/src/main/res/xml/file_paths.xml',
  'android/keystore/mobile-doctor-sideload.p12',
  'capacitor.config.json',
]) {
  if (exists(f)) ok(f);
  else bad(`missing Android file: ${f}`);
}
try {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  for (const perm of ['REQUEST_INSTALL_PACKAGES', 'INTERNET', 'CAMERA']) {
    if (manifest.includes(perm)) ok(`manifest permission ${perm}`);
    else bad(`AndroidManifest.xml missing ${perm}`);
  }
  if (manifest.includes('${applicationId}.fileprovider')) ok('FileProvider authority declared');
  else bad('AndroidManifest.xml missing the FileProvider');
} catch (e) { bad(`android manifest: ${e.message}`); }

console.log(failed ? '\nPREFLIGHT FAILED ✗' : '\nPREFLIGHT PASSED ✓');
process.exit(failed ? 1 : 0);
