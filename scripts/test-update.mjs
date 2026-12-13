/* ──────────────────────────────────────────────────────────
   Mobile Doctor — update-flow test
   Boots the real app in jsdom with a mocked version feed and
   asserts the in-app updater behaves on every surface:

     1. browser, already up to date   → no update screen
     2. browser, newer release        → update screen on launch,
                                         one-tap PWA update (SW + reload)
     3. APK, newer release            → update screen on launch,
                                         native download → system installer
     4. APK without install permission → one-time permission detour
     5. APK, already up to date       → no nagging

   Exits 0 on success, 1 on failure.
   ────────────────────────────────────────────────────────── */
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const BUNDLE = 'node_modules/.tmp-update-bundle.js';
const html = readFileSync('index.html', 'utf8');

function fail(msg) { console.error('  ✗', msg); process.exit(1); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('Building app bundle (esbuild) …');
try {
  execSync(`npx esbuild js/app.js --bundle --format=iife --outfile=${BUNDLE}`, { stdio: 'pipe' });
} catch (e) { fail(`esbuild failed: ${e.message}`); }
const bundle = readFileSync(BUNDLE, 'utf8');

function feed({ versionName }) {
  return {
    tag_name: `v${versionName}`,
    published_at: '2026-12-12T00:00:00Z',
    body: '- নতুন আপডেট স্ক্রিন\n- ইন-অ্যাপ ইনস্টল',
    assets: [{
      name: `mobile-doctor-${versionName}.apk`,
      size: 4404019,
      browser_download_url: `https://example.test/mobile-doctor-${versionName}.apk`,
    }],
  };
}

async function boot({ latest, bundled, native }) {
  const virtualConsole = new VirtualConsole();
  // jsdom cannot navigate; a location.reload() surfaces as "Not implemented: navigation".
  virtualConsole.on('jsdomError', (e) => {
    if (/navigation/i.test(e.message || '')) calls.reload += 1;
  });
  const dom = new JSDOM(html, {
    url: 'https://example.test/Mobile-Doctor/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole,
  });
  const { window } = dom;

  const calls = { plugin: [], reload: 0 };
  const pluginState = { canInstall: true };

  window.fetch = async (url) => {
    const u = String(url);
    const json = (data) => ({ ok: true, status: 200, json: async () => data });
    if (u.includes('api.github.com')) {
      return latest ? json(feed(latest)) : { ok: false, status: 404, json: async () => ({}) };
    }
    if (u.endsWith('version.json')) return json(bundled);
    return { ok: false, status: 404, json: async () => ({}) };
  };

  let controllerChange = null;
  const reg = {
    waiting: null,                 // no new worker on the first check
    update: async () => { reg.waiting = { postMessage: () => { if (controllerChange) controllerChange(); } }; },
  };
  Object.defineProperty(window.navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: async () => reg,
      addEventListener: (ev, fn) => { if (ev === 'controllerchange') controllerChange = fn; },
      ready: Promise.resolve(reg),
      register: async () => reg,
      controller: {},
    },
  });

  // Location.reload() is read-only in jsdom — reloads are counted via jsdomError above.

  if (native) {
    const ApkUpdater = {
      getInfo: async () => ({
        versionName: bundled.versionName,
        versionCode: bundled.versionCode,
        canInstall: pluginState.canInstall,
      }),
      download: async (o) => {
        calls.plugin.push(['download', o.url, o.version]);
        if (!o.url) throw new Error('missing url');
        return { downloadId: 7 };
      },
      getProgress: async () => ({ active: false, completed: true, percent: 100, total: 100 }),
      install: async () => {
        calls.plugin.push(['install']);
        if (!pluginState.canInstall) return { needsPermission: true };
        return { launched: true };
      },
      openInstallSettings: async () => {
        calls.plugin.push(['openInstallSettings']);
        pluginState.canInstall = true;
      },
      cancel: async () => { calls.plugin.push(['cancel']); },
    };
    window.Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      Plugins: { ApkUpdater },
    };
  }

  const errors = [];
  window.addEventListener('error', (e) => errors.push(e.error || e.message));
  window.eval(bundle);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  await sleep(700);

  return { window, calls, pluginState, errors };
}

const isHidden = (win, id) => win.document.getElementById(id).classList.contains('hidden');
const click = (win, id) => win.document.getElementById(id).dispatchEvent(new win.Event('click', { bubbles: true }));

async function caseNoUpdate() {
  const { window, errors } = await boot({
    latest: { versionName: '1.0.2' },
    bundled: { versionCode: 10002, versionName: '1.0.2', apkUrl: null },
    native: false,
  });
  if (!isHidden(window, 'screen-update')) fail('up-to-date browser app opened the update screen');
  if (!isHidden(window, 'update-banner')) fail('up-to-date browser app showed the banner');
  if (errors.length) fail(`errors: ${errors[0]}`);
  console.log('  ✓ browser + up to date → no update screen/banner');
}

async function casePwaUpdate() {
  const { window, calls, errors } = await boot({
    latest: { versionName: '1.0.1' },
    bundled: { versionCode: 10000, versionName: '1.0.0', apkUrl: null },
    native: false,
  });
  if (isHidden(window, 'screen-update')) fail('newer release did not open the update screen on launch');
  const model = window.__mdUpdate;
  if (!model || !model.latest) fail('__mdUpdate not published');
  if (window.document.getElementById('update-next-version').textContent !== '1.0.1') {
    fail('next version not rendered');
  }
  const notes = window.document.querySelectorAll('#update-notes li');
  if (notes.length !== 2) fail(`release notes should render as 2 list items, got ${notes.length}`);
  if (!/আপডেট স্ক্রিন/.test(notes[0].textContent)) fail('release note text missing');
  if (window.document.getElementById('update-date').textContent === '') fail('update date not rendered');
  if (window.document.getElementById('update-size').textContent === '') fail('APK size not rendered');
  if (!isHidden(window, 'update-banner')) fail('floating banner must not overlap the update page');
  const btn = window.document.getElementById('btn-update-install');
  if (btn.dataset.action !== 'pwa') fail(`browser button action should be pwa, got ${btn.dataset.action}`);
  click(window, 'btn-update-install');
  await sleep(400);
  if (!calls.reload) fail('one-tap PWA update did not reload the app');
  if (errors.length) fail(`errors: ${errors[0]}`);
  console.log('  ✓ browser + newer → update screen + one-tap reload');
}

async function caseApkUpdate() {
  const { window, calls, errors } = await boot({
    latest: { versionName: '1.0.1' },
    bundled: { versionCode: 10000, versionName: '1.0.0', apkUrl: null },
    native: true,
  });
  if (isHidden(window, 'screen-update')) fail('APK did not open the update screen on launch');
  const btn = window.document.getElementById('btn-update-install');
  if (btn.dataset.action !== 'apk') fail(`APK button action should be apk, got ${btn.dataset.action}`);
  if (!window.document.body.classList.contains('is-native')) fail('body.is-native not set on APK');

  // every control on the update screen must be wired: the install button and the
  // “পরে করব” / “ডাউনলোড বাতিল” / close buttons must all exist and do something.
  for (const id of ['btn-update-install', 'btn-update-later', 'btn-update-cancel', 'btn-update-back']) {
    if (!window.document.getElementById(id)) fail(`update screen is missing ${id}`);
  }

  click(window, 'btn-update-install');
  await sleep(1600);

  const names = calls.plugin.map((c) => c[0]);
  if (!names.includes('download')) fail('APK update never called native download');
  const dl = calls.plugin.find((c) => c[0] === 'download');
  if (dl && !/^https:/.test(dl[1] || '')) fail('download url is not https');
  if (!names.includes('install')) fail('APK update never launched the system installer');
  if (errors.length) fail(`errors: ${errors[0]}`);
  console.log('  ✓ APK + newer → native download → system installer (no GitHub detour)');
}

async function casePermission() {
  const { window, calls, pluginState } = await boot({
    latest: { versionName: '1.0.1' },
    bundled: { versionCode: 10000, versionName: '1.0.0', apkUrl: null },
    native: true,
  });
  pluginState.canInstall = false;
  click(window, 'btn-update-install');
  await sleep(600);
  const btn = window.document.getElementById('btn-update-install');
  const note = window.document.getElementById('update-permission-note');
  if (note.classList.contains('hidden')) {
    fail(`permission note hidden (btn state: ${btn.textContent} / ${btn.dataset.action})`);
  }
  if (btn.dataset.action !== 'permission') fail('button should offer the permission action');
  click(window, 'btn-update-install');
  await sleep(300);
  if (!calls.plugin.some((c) => c[0] === 'openInstallSettings')) fail('settings were not opened');
  console.log('  ✓ APK without install permission → one-time permission detour');
}

async function caseApkUpToDate() {
  const { window } = await boot({
    latest: { versionName: '1.4.0' },
    bundled: { versionCode: 10400, versionName: '1.4.0', apkUrl: null },
    native: true,
  });
  if (!isHidden(window, 'screen-update')) fail('up-to-date APK opened the update screen');
  console.log('  ✓ APK + up to date → no update screen');
}

async function caseDismissAndBack() {
  const { window, errors } = await boot({
    latest: { versionName: '1.0.1' },
    bundled: { versionCode: 10000, versionName: '1.0.0', apkUrl: null },
    native: false,
  });
  if (isHidden(window, 'screen-update')) fail('update screen did not open on launch');
  click(window, 'btn-update-later');
  await sleep(120);
  if (!isHidden(window, 'screen-update')) fail('“পরে করব” did not close the update screen');
  if (isHidden(window, 'screen-home')) fail('“পরে করব” did not return to the home screen');
  if (!isHidden(window, 'update-banner')) fail('dismissing should not leave the banner up');
  if (errors.length) fail(`errors: ${errors[0]}`);
  console.log('  ✓ dismiss button closes the update screen and returns home');
}

console.log('\nUpdate-flow test');
for (const c of [caseNoUpdate, casePwaUpdate, caseApkUpdate, casePermission, caseApkUpToDate, caseDismissAndBack]) {
  try { await c(); } catch (e) { fail(`${c.name}: ${e.message}`); }
}
console.log('\nUPDATE TEST PASSED ✓');
process.exit(0);
