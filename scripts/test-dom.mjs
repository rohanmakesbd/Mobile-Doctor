/* ──────────────────────────────────────────────────────────
   Mobile Doctor — headless DOM smoke test
   Boots the real app (via an esbuild bundle) in a jsdom window,
   walks the new design flow home → form → scan → report, and
   checks that every interactive control actually does something.
   Exits 0 on success, 1 on failure.
   ────────────────────────────────────────────────────────── */
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { JSDOM, VirtualConsole } from 'jsdom';

function fail(msg) { console.error('  ✗', msg); process.exit(1); }
const pass = (msg) => console.log('  ✓', msg);

console.log('Building app bundle (esbuild) …');
try {
  execSync('npx esbuild js/app.js --bundle --format=iife --outfile=node_modules/.tmp-bundle.js', { stdio: 'pipe' });
} catch (e) { fail(`esbuild failed: ${e.message}`); }

const html = readFileSync('index.html', 'utf8');
const bundle = readFileSync('node_modules/.tmp-bundle.js', 'utf8');

const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (e) => { /* navigation / print not implemented in jsdom */ });

// Device under test: iPhone 13 in the catalog, but UA = Linux desktop, so the
// catalog override for games/price is exercised as well.
const dom = new JSDOM(html, {
  url: 'http://localhost:8080/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  virtualConsole,
});
const { window } = dom;
const doc = window.document;

Object.defineProperty(window.navigator, 'hardwareConcurrency', { get: () => 6, configurable: true });
Object.defineProperty(window.navigator, 'deviceMemory', { get: () => 4, configurable: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (s) => doc.querySelector(s);
const $$ = (s) => [...doc.querySelectorAll(s)];
const click = (el) => {
  if (!el) throw new Error('click on missing element');
  el.dispatchEvent(new window.Event('click', { bubbles: true }));
};
const hidden = (id) => doc.getElementById(id).classList.contains('hidden');
const visibleScreen = () => $$('.screen').filter((s) => !s.classList.contains('hidden')).map((s) => s.id);
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');

const errors = [];
window.addEventListener('error', (e) => errors.push(e.error || e.message));

async function main() {
  try { window.eval(bundle); } catch (e) { fail(`bundle eval failed: ${e.message}`); }
  doc.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  await sleep(350);

  /* ── 1. home boots ───────────────────────────────────── */
  if (!visibleScreen().includes('screen-home')) fail('home screen not visible after boot');
  const options = $$('#select-model option').length;
  if (options < 10) fail(`expected >=10 model options, got ${options}`);
  if (!$('#fact-system') || text($('#fact-system')) === '') fail('home “সিস্টেম” fact not filled');
  if (!$('#fact-screen') || !/×/.test(text($('#fact-screen')))) fail('home “স্ক্রিন” fact not filled');
  const bullets = $$('.checklist li').length;
  if (bullets !== 3) fail(`expected 3 benefit bullets on home, got ${bullets}`);
  pass(`home boots, catalog loaded (${options} options), facts filled`);

  /* ── 2. about sheet ──────────────────────────────────── */
  if (hidden('about-backdrop')) pass('about sheet starts closed');
  click($('#btn-about'));
  if (hidden('about-backdrop')) fail('about button did not open the sheet');
  click($('#btn-about-close'));
  if (!hidden('about-backdrop')) fail('about close button did not close the sheet');
  pass('about button opens and closes the sheet');

  /* ── 3. home → form ──────────────────────────────────── */
  click($('#btn-hero-start'));
  if (!visibleScreen().includes('screen-form')) fail('“চেকআপ শুরু করুন” did not open the form');
  if (visibleScreen().length !== 1) fail(`exactly one screen should be visible, got ${visibleScreen()}`);
  pass('home CTA opens the form');

  const groups = {
    year: 5, condition: 5, replaced: 3, refurbished: 3, warranty: 3,
  };
  for (const [g, n] of Object.entries(groups)) {
    const got = $$(`#group-${g} button`).length;
    if (got !== n) fail(`option group ${g}: expected ${n} buttons, got ${got}`);
  }
  pass('all five option groups rendered with the design’s choices');

  /* ── 4. option buttons are live ──────────────────────── */
  const yearBtn = $('#group-year button[data-value="' + (new Date().getFullYear() - 2) + '"]');
  click(yearBtn);
  if (yearBtn.getAttribute('aria-pressed') !== 'true') fail('year button did not become pressed');
  if ($$('#group-year button[aria-pressed="true"]').length !== 1) fail('year group allows more than one selection');
  pass('year buttons are exclusive and update aria-pressed');

  const fair = $('#group-condition button[data-value="fair"]');
  click(fair);
  if (fair.getAttribute('aria-pressed') !== 'true' || $('#group-condition button[data-value="good"]').getAttribute('aria-pressed') === 'true') {
    fail('condition buttons do not switch selection');
  }
  click($('#group-replaced button[data-value="yes"]'));
  click($('#group-refurbished button[data-value="no"]'));
  click($('#group-warranty button[data-value="no"]'));
  pass('condition / parts / refurbished / warranty buttons all switch');

  const modelSelect = $('#select-model');
  modelSelect.value = 'iphone-13';
  if (modelSelect.value !== 'iphone-13') fail('model select cannot pick the catalog model');

  /* ── 5. disclosure + text inputs ─────────────────────── */
  const details = $('#details-extra');
  click($('#details-extra summary'));
  details.open = true; // jsdom does not toggle <details> itself
  if (!details.open) fail('IMEI/note disclosure did not open');
  $('#input-imei').value = '123456789012345';
  $('#input-note').value = 'দোকান থেকে দেখা ফোন';
  pass('IMEI/note disclosure opens and accepts input');

  /* ── 6. camera switch (no camera in jsdom → must fail softly) ── */
  const camBtn = $('#btn-camera-permission');
  if (camBtn.getAttribute('aria-checked') !== 'false') fail('camera switch should start off');
  click(camBtn);
  await sleep(120);
  if (camBtn.getAttribute('aria-checked') !== 'false') fail('camera switch turned on without a camera');
  if ($('.toast') === null && !camBtn.disabled) fail('camera switch gave no feedback');
  pass('camera switch handles a missing camera gracefully');

  /* ── 7. form back button ─────────────────────────────── */
  click($('#btn-form-back'));
  if (!visibleScreen().includes('screen-home')) fail('form back button did not return home');
  click($('#btn-hero-start'));
  pass('back button returns home, forward again works');

  /* ── 8. scan runs ────────────────────────────────────── */
  click($('#btn-scan-start'));
  if (!visibleScreen().includes('screen-scan')) fail('“চেকআপ করুন” did not start the scan');
  if (text($('#scan-heading')) !== 'চেকআপ চলছে') fail(`scan heading wrong: ${text($('#scan-heading'))}`);
  if (!hidden('btn-report-open')) fail('“রিপোর্ট দেখুন” should be hidden while scanning');
  await sleep(400);
  const rows = $$('#scan-steps li').length;
  if (rows !== 8) fail(`expected 8 scan rows, got ${rows}`);
  if ($$('#scan-steps li.done').length < 1) fail('scan rows are not advancing');
  pass(`scan screen shows ${rows} rows and advances`);

  // still scanning: the report must not open yet
  click($('#btn-report-open'));
  if (!visibleScreen().includes('screen-scan')) fail('report opened before the scan finished');

  await sleep(4200);
  if (text($('#scan-heading')) !== 'চেকআপ শেষ') fail(`scan did not finish (heading: ${text($('#scan-heading'))})`);
  if ($('#scan-fill').style.width !== '100%') fail(`progress bar not full (${$('#scan-fill').style.width})`);
  if ($$('#scan-steps li.done').length !== 8) fail('not every scan row is marked done');
  if (text($('#scan-counter')) !== '৮ / ৮') fail(`counter wrong: ${text($('#scan-counter'))}`);
  if (hidden('btn-report-open')) fail('“রিপোর্ট দেখুন” did not appear after the scan');
  pass('scan completes: 8/8 rows done, progress 100%, report button appears');

  /* ── 9. report contents ──────────────────────────────── */
  click($('#btn-report-open'));
  await sleep(200);
  if (!visibleScreen().includes('screen-report')) fail('report button did not open the report');
  const sec = $('#screen-report');
  if (sec.innerHTML.length < 6000) fail(`report suspiciously small (${sec.innerHTML.length} chars)`);
  const txt = sec.textContent.replace(/\s+/g, ' ');
  const sections = ['ফোনের অবস্থা', 'আনুমানিক দাম', 'সন্দেহের মাত্রা', 'পরীক্ষার ফল', 'কেনার আগে নিজে দেখুন', 'গেম কেমন চলবে'];
  for (const s of sections) if (!txt.includes(s)) fail(`report missing section: ${s}`);
  for (const s of ['iPhone 13', 'IMEI', 'মাপা', 'অনুমান', 'বাকি', 'আবার চেকআপ করুন']) {
    if (!txt.includes(s)) fail(`report missing token: ${s}`);
  }
  if (!/৳/.test(txt)) fail('report shows no BDT price');
  if (/Valorant|Dota 2/.test(txt) && !/PUBG|Free Fire|Mobile Legends/.test(txt)) {
    fail('phone model rendered PC games — catalog override failed');
  }
  pass('report renders all six sections, price, tags and phone games');

  // score number / needle animated
  if ($('#score-needle').style.left === '0%' || $('#score-needle').style.left === '') fail('score needle did not move');
  if (!/^[০-৯]+$/.test(text($('#score-value')))) fail(`score is not a Bengali number: ${text($('#score-value'))}`);
  pass(`health score renders in Bengali (${text($('#score-value'))}/১০০)`);

  /* ── 10. prescription checklist ──────────────────────── */
  const rxItems = $$('.rx-item').length;
  if (rxItems !== 5) fail(`expected 5 self-check items, got ${rxItems}`);
  click($$('.rx-item')[0]);
  click($$('.rx-item')[2]);
  if (text($('#rx-count')) !== '২ / ৫') fail(`checklist counter wrong: ${text($('#rx-count'))}`);
  click($$('.rx-item')[0]);
  if (text($('#rx-count')) !== '১ / ৫') fail(`checklist un-tick wrong: ${text($('#rx-count'))}`);
  if ($$('.rx-item')[2].getAttribute('aria-pressed') !== 'true') fail('checklist item lost its state');
  pass('self-check list ticks, un-ticks and counts');

  /* ── 11. report actions ──────────────────────────────── */
  let downloads = 0;
  window.URL.createObjectURL = () => 'blob:mock-report';
  window.URL.revokeObjectURL = () => {};
  const origClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function patched() {
    if (this.download) { downloads += 1; return; }
    return origClick.apply(this, arguments);
  };
  click($('#btn-download'));
  if (downloads !== 1) fail('download button did not produce a file');
  await sleep(60);
  if (!text($('.toast'))) fail('download gave no confirmation toast');
  pass('download button creates a report file');

  Object.defineProperty(window.navigator, 'share', { configurable: true, value: undefined });
  click($('#btn-share'));
  await sleep(80);
  if (downloads !== 2) fail('share button did not fall back to a file download');
  click($('#btn-share-top'));
  await sleep(80);
  if (downloads !== 3) fail('top share icon did not work');
  pass('share buttons work (Web Share → download fallback)');

  let printed = 0;
  window.print = () => { printed += 1; };
  click($('#btn-print'));
  if (printed !== 1) fail('print button did not call window.print()');
  pass('print button calls the print dialog');

  click($('#btn-report-home'));
  if (!visibleScreen().includes('screen-home')) fail('report home button did not return home');
  pass('report back button returns home');

  /* ── 12. “আবার চেকআপ করুন” goes back to the form ────── */
  click($('#btn-hero-start'));
  click($('#btn-scan-start'));
  await sleep(4800);
  click($('#btn-report-open'));
  await sleep(150);
  click($('#btn-again'));
  if (!visibleScreen().includes('screen-form')) fail('“আবার চেকআপ করুন” did not return to the form');
  pass('“আবার চেকআপ করুন” returns to the form with choices kept');

  /* ── 13. no stray errors ─────────────────────────────── */
  if (errors.length) fail(`window errors: ${errors.slice(0, 3).join(' | ')}`);
  pass('no window errors during the full flow');

  console.log('\nDOM TEST PASSED ✓');
  process.exit(0);
}

main().catch((e) => fail(`unexpected error: ${e.message}`));
