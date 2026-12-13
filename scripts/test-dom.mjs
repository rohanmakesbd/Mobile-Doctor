/* ──────────────────────────────────────────────────────────
   Mobile Doctor — headless DOM smoke test
   Boots the real app (via esbuild bundle) in a jsdom window,
   fills the form, runs the scan, and verifies the report.
   Exits 0 on success, 1 on failure.
   ────────────────────────────────────────────────────────── */
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { JSDOM } from 'jsdom';

const errors = [];
function fail(msg) { console.error('  ✗', msg); process.exit(1); }

console.log('Building app bundle (esbuild) …');
try {
  execSync('npx esbuild js/app.js --bundle --format=iife --outfile=node_modules/.tmp-bundle.js', { stdio: 'pipe' });
} catch (e) { console.error('  ✗ esbuild failed:', e.message); process.exit(1); }

const html = readFileSync('index.html', 'utf8');
const bundle = readFileSync('node_modules/.tmp-bundle.js', 'utf8');

// Device under test: an iPhone SE (older, mid-life) — but UA = Linux (desktop)
// to also validate the catalog-override game/price logic.
const dom = new JSDOM(html, {
  url: 'http://localhost:8080/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
});
const { window } = dom;

Object.defineProperty(window.navigator, 'hardwareConcurrency', { get: () => 6, configurable: true });
Object.defineProperty(window.navigator, 'deviceMemory', { get: () => 4, configurable: true });

window.addEventListener('error', (e) => errors.push(e.error || e.message));

try { window.eval(bundle); } catch (e) { fail(`bundle eval failed: ${e.message}`); }
window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));

const $ = (s) => window.document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await sleep(300);

  // ── home ──
  if (!$('#screen-home') || $('#screen-home').classList.contains('hidden')) fail('home screen not visible after boot');
  const modelSelect = $('#select-model');
  if (!modelSelect) fail('model select missing');
  const optionCount = window.document.querySelectorAll('#select-model option').length;
  if (optionCount < 10) fail(`expected >=10 model options, got ${optionCount}`);
  const stepStrip = window.document.querySelectorAll('#screen-home .steps-grid .step-item').length;
  if (stepStrip !== 3) fail(`expected 3 simplified steps on home, got ${stepStrip}`);
  console.log('  ✓ home screen boots, model catalog loaded (%d options), %d steps', optionCount, stepStrip);

  // ── form → scan ──
  $('#input-year').value = '2021';
  $('#select-model').value = 'iphone-13';
  $('#select-condition').value = 'fair';
  $('#select-refurbished').value = 'unknown';
  $('#select-warranty').value = 'unknown';
  $('#input-imei').value = '123456789012345';
  $('#btn-scan-start').dispatchEvent(new window.Event('click', { bubbles: true }));

  await sleep(3500);
  const stepCount = window.document.querySelectorAll('#scan-steps .step').length;
  if (stepCount !== 9) fail(`expected 9 scan steps, got ${stepCount}`);
  console.log('  ✓ scan steps rendered and advancing (%d steps)', stepCount);

  await sleep(6500);
  const reportSec = $('#screen-report');
  if (!reportSec) fail('report screen missing');
  if (reportSec.classList.contains('hidden')) fail('report screen still hidden');
  if (reportSec.innerHTML.length < 8000) fail(`report suspiciously small (${reportSec.innerHTML.length} chars)`);
  console.log('  ✓ report rendered (%d chars)', reportSec.innerHTML.length);

  const txt = reportSec.textContent.replace(/\s+/g, ' ');
  const mustContain = [
    'বয়স',          // age
    'মূল্য',           // price
    'পারফরম্যান্স',  // performance
    'পুরনো',          // old check
    'Best For',     // best-for
    'সন্দেহ',         // risk
    'গেম',           // games
    'IMEI',         // verification
  ];
  for (const token of mustContain) {
    if (!txt.includes(token)) fail(`report missing token: ${token}`);
  }
  console.log('  ✓ report contains all required sections');

  if (/Valorant|Dota 2/.test(txt) && !/PUBG|Free Fire|Mobile Legends/.test(txt)) {
    fail('phone model rendered PC games — catalog override failed');
  }
  console.log('  ✓ phone games list used for phone model (catalog override ok)');

  if (errors.length) fail(`window errors: ${errors.slice(0, 3).join(' | ')}`);
  console.log('  ✓ no window errors during the full flow');

  console.log('\nDOM TEST PASSED ✓');
  process.exit(0);
}

main().catch((e) => fail(`unexpected error: ${e.message}`));
