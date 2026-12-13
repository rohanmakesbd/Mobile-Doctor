/* =====================================================
   মোবাইল ডক্টর — Mobile Doctor
   Orchestrator for the new design: home → form → scan → report.
   Everything runs in the browser; nothing leaves the phone.
   ===================================================== */
import { CATALOG, DEVICE_TYPES } from './data.js';
import * as Detect from './detect.js';
import * as Report from './report.js';
import { initUpdateUI, openUpdateScreen } from './update.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bn = (v) => String(v).replace(/\d/g, (d) => BN_DIGITS[+d]);
const bnNum = (v) => {
  try { return Number(v).toLocaleString('bn-BD'); } catch (e) { return bn(v); }
};
const taka = (v) => `৳${bnNum(v)}`;

function toast(msg, ms = 3000) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/* ── screen manager ─────────────────────────────────────── */
const SCREENS = ['screen-home', 'screen-form', 'screen-scan', 'screen-report', 'screen-update'];
function showScreen(id) {
  for (const sid of SCREENS) {
    const el = document.getElementById(sid);
    if (el) el.classList.toggle('hidden', sid !== id);
  }
  document.body.dataset.screen = id;
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* ── form state ─────────────────────────────────────────── */
const NOW_YEAR = new Date().getFullYear();
const state = {
  purchaseYear: NOW_YEAR - 3,
  condition: 'good',
  replaced: 'unknown',
  refurbished: 'unknown',
  warranty: 'no',
  camera: null,
};

const YEAR_LABELS = [
  { value: NOW_YEAR, label: bn(NOW_YEAR) },
  { value: NOW_YEAR - 1, label: bn(NOW_YEAR - 1) },
  { value: NOW_YEAR - 2, label: bn(NOW_YEAR - 2) },
  { value: NOW_YEAR - 3, label: bn(NOW_YEAR - 3) },
  { value: 'older', label: 'আরও আগে' },
];

const CONDITION_OPTIONS = [
  { value: 'new', label: 'নতুন' },
  { value: 'like-new', label: 'প্রায় নতুন' },
  { value: 'good', label: 'ভালো' },
  { value: 'fair', label: 'মোটামুটি' },
  { value: 'damaged', label: 'ক্ষতিগ্রস্ত' },
];

const TRI_OPTIONS = [
  { value: 'yes', label: 'হ্যাঁ' },
  { value: 'no', label: 'না' },
  { value: 'unknown', label: 'জানি না' },
];

const WARRANTY_OPTIONS = [
  { value: 'yes', label: 'আছে' },
  { value: 'no', label: 'নেই' },
  { value: 'unknown', label: 'জানি না' },
];

/* Render one segmented group of option buttons. */
function buildGroup(el, options, current, onPick) {
  if (!el) return;
  el.innerHTML = options.map((o) => (
    `<button type="button" data-value="${esc(o.value)}" aria-pressed="${o.value === current}">${esc(o.label)}</button>`
  )).join('');
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    const value = btn.dataset.value;
    $$('button[data-value]', el).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    onPick(value);
  });
}

function buildModelOptions() {
  const sel = $('#select-model');
  if (!sel) return;
  const byId = (id) => {
    const d = CATALOG.find((x) => x.id === id);
    return d ? `${esc(d.name)} (${bn(d.year)})` : '';
  };
  const groups = [
    ['iPhone', CATALOG.filter((d) => d.type === 'iphone')],
    ['Samsung', CATALOG.filter((d) => d.brand === 'Samsung')],
    ['অন্য Android', CATALOG.filter((d) => d.type !== 'iphone' && d.brand !== 'Samsung')],
  ];
  const html = [
    '<option value="">অন্য মডেল বা জানি না</option>',
    ...groups.filter(([, list]) => list.length).map(([label, list]) => (
      `<optgroup label="${esc(label)}">${list.map((d) => `<option value="${esc(d.id)}">${byId(d.id)}</option>`).join('')}</optgroup>`
    )),
  ];
  sel.innerHTML = html.join('');
}

/* ── home facts strip ───────────────────────────────────── */
function physicalResolution() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round((window.screen.width || 0) * dpr);
  const h = Math.round((window.screen.height || 0) * dpr);
  return w && h ? `${bn(w)}×${bn(h)}` : '—';
}

function updateHomeFacts() {
  const ua = Detect.parseUserAgent(navigator.userAgent);
  const sys = $('#fact-system');
  if (sys) sys.textContent = ua.osName && ua.osName !== 'অজানা' ? ua.osName : 'অজানা';

  const scr = $('#fact-screen');
  if (scr) scr.textContent = physicalResolution();

  const cam = $('#fact-camera');
  if (cam) {
    const count = state.camera && state.camera.count ? state.camera.count : 0;
    cam.textContent = count ? `${bn(count)}টি` : '—';
  }
}

async function detectCamerasQuietly() {
  try {
    const info = await Detect.getCameraInfo(false);
    if (info && info.count) {
      state.camera = { supported: true, count: info.count, labels: info.labels || [] };
      updateHomeFacts();
    }
  } catch (e) { /* permission-free refusal is fine */ }
}

/* ── scan steps (8, matching the design) ────────────────── */
const SCAN_STEPS = [
  { key: 'system', label: 'সিস্টেম' },
  { key: 'screen', label: 'স্ক্রিন' },
  { key: 'cpu', label: 'প্রসেসরের গতি' },
  { key: 'ram', label: 'RAM ও কোর' },
  { key: 'gpu', label: 'গ্রাফিক্স' },
  { key: 'camera', label: 'ক্যামেরা' },
  { key: 'battery', label: 'ব্যাটারির চার্জ' },
  { key: 'network', label: 'নেটওয়ার্ক ও স্টোরেজ' },
];

const CHECK_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7FE3C6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="শেষ"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const SPIN_SVG = '<svg class="spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" role="img" aria-label="চলছে"><path d="M12 3a9 9 0 1 1-9 9"/></svg>';

function renderScanRows(doneCount, values = {}) {
  const list = $('#scan-steps');
  if (!list) return;
  list.innerHTML = SCAN_STEPS.map((step, i) => {
    const cl = i < doneCount ? 'done' : i === doneCount ? 'active' : '';
    const icon = i < doneCount ? CHECK_SVG : i === doneCount ? SPIN_SVG : '<span class="dot"></span>';
    const raw = values[step.key];
    const value = i < doneCount ? (raw || '—') : i === doneCount ? 'পরীক্ষা হচ্ছে' : '';
    return `<li class="${cl}"><span class="ico">${icon}</span><span class="name">${esc(step.label)}</span><span class="value">${esc(value)}</span></li>`;
  }).join('');
  const fill = $('#scan-fill');
  if (fill) fill.style.width = `${Math.round((doneCount / SCAN_STEPS.length) * 100)}%`;
  const bar = $('#scan-progress');
  if (bar) {
    bar.setAttribute('aria-valuenow', String(doneCount));
    bar.setAttribute('aria-valuemax', String(SCAN_STEPS.length));
  }
  const counter = $('#scan-counter');
  if (counter) counter.textContent = `${bn(doneCount)} / ${bn(SCAN_STEPS.length)}`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── scan orchestration ────────────────────────────────── */
let ctx = null;
let report = null;
let scanning = false;

function buildCtx() {
  const modelId = $('#select-model') ? $('#select-model').value : '';
  const purchase = state.purchaseYear === 'older' ? NOW_YEAR - 6 : state.purchaseYear;
  const c = {
    modelId,
    purchaseYear: Number(purchase) || null,
    condition: state.condition,
    refurbished: state.refurbished === 'yes' ? true : state.refurbished === 'unknown' ? null : false,
    replaced: state.replaced === 'yes' ? true : state.replaced === 'unknown' ? null : false,
    warranty: state.warranty,
    imei: ($('#input-imei') ? $('#input-imei').value : '').trim(),
    profileLabel: ($('#input-note') ? $('#input-note').value : '').trim(),
  };
  c.device = Report.findCatalog(c.modelId);
  const ua = Detect.parseUserAgent(navigator.userAgent);
  c.type = ua.platform;
  c.uaName = ua.osName + (ua.osVersion ? ' ' + ua.osVersion : '');
  c.typeLabel = DEVICE_TYPES[c.type] || c.type;
  return c;
}

async function runScan() {
  ctx = buildCtx();
  report = null;
  scanning = true;

  // ── reset the scan surface
  const heading = $('#scan-heading');
  if (heading) heading.textContent = 'চেকআপ চলছে';
  const openBtn = $('#btn-report-open');
  if (openBtn) openBtn.classList.add('hidden');
  showScreen('screen-scan');
  renderScanRows(0);
  const values = {};

  // 1 — system / OS
  values.system = ctx.uaName && ctx.uaName.trim() !== 'অজানা' ? ctx.uaName : (ctx.typeLabel || 'অজানা');
  await wait(220);
  renderScanRows(1, values);

  // 2 — screen
  try { ctx.screen = await Detect.getScreenInfo(900); } catch (e) { ctx.screen = { width: 0, height: 0, dpr: 1, refresh: 0 }; }
  values.screen = `${bn(ctx.screen.width)}×${bn(ctx.screen.height)}${ctx.screen.refresh ? `, ${bn(ctx.screen.refresh)}Hz` : ''}`;
  renderScanRows(2, values);

  // 3 — CPU benchmark
  try { ctx.bench = await Detect.runCpuBenchmark(2, 700); } catch (e) { ctx.bench = { median: 0, iterationsDone: 0 }; }
  values.cpu = ctx.bench && ctx.bench.median ? `${bn(Math.round(ctx.bench.median))} ms` : 'পরিমাপ হয়নি';
  renderScanRows(3, values);

  // 4 — RAM + cores
  ctx.cores = Detect.getCoreCount();
  ctx.ram = Detect.getDeviceMemory();
  values.ram = `${ctx.ram ? `${bn(ctx.ram)} GB` : 'অজানা'}, ${bn(ctx.cores || 0)} কোর`;
  renderScanRows(4, values);

  // 5 — GPU
  ctx.gpu = Detect.getGPU();
  values.gpu = ctx.gpu && ctx.gpu.available ? shortGpu(ctx.gpu.renderer) : 'অজানা';
  renderScanRows(5, values);

  // 6 — camera
  ctx.camera = state.camera || await Detect.getCameraInfo(false);
  values.camera = ctx.camera && ctx.camera.count ? `${bn(ctx.camera.count)}টি` : 'অনুমতি ছাড়া জানা যায়নি';
  renderScanRows(6, values);

  // 7 — battery
  ctx.battery = await Detect.getBatteryInfo();
  values.battery = ctx.battery ? `${bn(ctx.battery.level)}%${ctx.battery.charging ? ', চার্জিং' : ''}` : 'এই ব্রাউজারে জানা যায়নি';
  renderScanRows(7, values);

  // 8 — storage + network
  ctx.storage = await Detect.getStorageInfo();
  ctx.network = Detect.getNetworkInfo();
  ctx.touch = Detect.getTouchPoints();
  values.network = ctx.network ? String(ctx.network.effectiveType || '—').toUpperCase() : 'অজানা';
  renderScanRows(8, values);

  // finish
  scanning = false;
  if (heading) heading.textContent = 'চেকআপ শেষ';
  if (openBtn) openBtn.classList.remove('hidden');
  try { report = Report.buildReport(ctx); } catch (e) { report = null; }
}

/* ── report ─────────────────────────────────────────────── */
function shortGpu(renderer) {
  const r = String(renderer || '').replace(/ANGLE\s*\(/i, '').replace(/\)$/, '').trim();
  return r.length > 26 ? `${r.slice(0, 25)}…` : r;
}

function fmtLongDate(d) {
  try {
    return new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) { return bn(d.toISOString().slice(0, 10)); }
}

const TAG_TEXT = { measured: 'মাপা', estimated: 'অনুমান', todo: 'বাকি' };

function gameBars(level) {
  const on = (i) => (i < level ? '' : ' class="off"');
  return `<svg class="bars" width="28" height="18" viewBox="0 0 28 18" aria-hidden="true">
    <rect x="0" y="10" width="6" height="8" rx="2"${on(1)}/>
    <rect x="11" y="5" width="6" height="13" rx="2"${on(2)}/>
    <rect x="22" y="0" width="6" height="18" rx="2"${on(3)}/>
  </svg>`;
}

const RX_ITEMS = Report.SELF_CHECKS;

function buildReportHTML(r) {
  const total = r.health.total;
  const band = Report.healthBand(total);
  const bandLabel = Report.healthBandLabel(total);
  const price = r.price;
  const risk = r.risk;
  const riskBand = risk.band === 'high' ? 'high' : risk.band === 'mid' ? 'mid' : 'low';
  const tableRows = Report.reportTableRows(r);

  const modelSub = r.ctx.device
    ? `${bn(r.ctx.device.year)} সালের মডেল, ${esc(r.typeLabel)}`
    : `${esc(r.typeLabel)} — মডেল জানানো হয়নি`;
  const dateLine = `পরীক্ষার তারিখ: ${fmtLongDate(new Date())}`;

  const riskParts = (risk.parts.length ? risk.parts : ['এই তথ্য অনুযায়ী বড় কোনো সন্দেহের কারণ পাওয়া যায়নি'])
    .map((p) => `<li>${ICON_INFO}<span>${esc(p)}</span></li>`).join('');

  // the price band spans the middle 64% of the track; the knob sits inside it
  const bandStart = 18;
  const bandWidth = 64;
  const priceKnobPct = Math.min(
    bandStart + bandWidth,
    Math.max(bandStart, price.highBdt > price.lowBdt
      ? bandStart + ((price.bdt - price.lowBdt) / (price.highBdt - price.lowBdt)) * bandWidth
      : bandStart + bandWidth / 2),
  );

  const games = r.games.list.map((g) => {
    const level = Report.settingLevel(g.note);
    return `<li>
      <span class="game-name">${esc(g.name)}</span>
      ${gameBars(level)}
      <span class="game-note">${Report.settingLabel(g.note)}</span>
    </li>`;
  }).join('');

  const chips = r.best.chips.map((c) => `<span>${esc(c)}</span>`).join('');

  return `
  <header class="report-hero">
    <div class="report-hero-bar">
      <button type="button" class="icon-btn" id="btn-report-home" aria-label="হোমে ফিরে যান">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </button>
      <h1>চেকআপ রিপোর্ট</h1>
      <button type="button" class="icon-btn" id="btn-share-top" aria-label="রিপোর্ট শেয়ার করুন">
        ${ICON_SHARE}
      </button>
    </div>
    <div class="report-headline">
      <div class="report-model">${esc(r.deviceLabel)}</div>
      <div class="report-model-sub">${modelSub}</div>
      <div class="report-model-sub">${esc(dateLine)}</div>
    </div>
  </header>

  <main class="report-main">
    <section class="rsec" aria-labelledby="rp-health">
      <h2 id="rp-health">ফোনের অবস্থা</h2>
      <div class="score-row">
        <div class="score-num"><b id="score-value">${bn(0)}</b><span>/ ১০০</span></div>
        <span class="score-pill ${band}">${esc(bandLabel)}</span>
      </div>
      <div class="zone" aria-hidden="true">
        <div class="zone-bar"><i class="z-bad"></i><i class="z-mid"></i><i class="z-good"></i></div>
        <div class="zone-needle" id="score-needle" style="left:0%"></div>
      </div>
      <div class="zone-labels" aria-hidden="true">
        <span class="l-bad ${band === 'bad' ? 'is-on' : ''}">দুর্বল</span>
        <span class="l-mid ${band === 'mid' ? 'is-on' : ''}">মোটামুটি</span>
        <span class="l-good ${band === 'good' ? 'is-on' : ''}">ভালো</span>
      </div>
      <p class="lead">${esc(Report.healthSummary(r))}</p>
      <p class="sr-only" id="score-a11y">১০০-এর মধ্যে ${bn(total)}, ${esc(bandLabel)} ঘরে</p>
    </section>

    <section class="rsec" aria-labelledby="rp-price">
      <h2 id="rp-price">আনুমানিক দাম, ব্যবহৃত ফোন</h2>
      <div class="price-main">${taka(price.lowBdt)} – ${taka(price.highBdt)}</div>
      <div class="price-track" aria-hidden="true">
        <div class="base"></div>
        <div class="band" style="left:${bandStart}%;right:${bandStart}%"></div>
        <div class="knob" id="price-knob" style="left:${priceKnobPct}%"></div>
      </div>
      <div class="price-mid">সবচেয়ে সম্ভাব্য ${taka(price.bdt)}</div>
      <p class="rsec-sub">বাজারে আসার সময়ের দাম, ফোনের বয়স আর অবস্থা থেকে হিসাব। দোকানভেদে কমবেশি হবে।</p>
    </section>

    <section class="rsec" aria-labelledby="rp-risk">
      <h2 id="rp-risk">সন্দেহের মাত্রা</h2>
      <div class="susp-grid" role="img" aria-label="সন্দেহের মাত্রা: ${riskBand === 'low' ? 'কম' : riskBand === 'mid' ? 'মাঝারি' : 'বেশি'}">
        <div class="${riskBand === 'low' ? 'on-low' : ''}">কম</div>
        <div class="${riskBand === 'mid' ? 'on-mid' : ''}">মাঝারি</div>
        <div class="${riskBand === 'high' ? 'on-high' : ''}">বেশি</div>
      </div>
      <ul class="bullet-list">${riskParts}</ul>
      <p class="rsec-sub">এটা ফোন নকল বা চোরাই হওয়ার প্রমাণ নয়, সতর্ক থাকার ইঙ্গিত।</p>
    </section>

    <section class="rsec" aria-labelledby="rp-tests">
      <h2 id="rp-tests">পরীক্ষার ফল</h2>
      <table class="res-table">
        <thead>
          <tr><th scope="col">পরীক্ষা</th><th scope="col">ফল</th><th scope="col">কীভাবে</th></tr>
        </thead>
        <tbody>
          ${tableRows.map((row) => `<tr>
            <th scope="row">${esc(row.name)}</th>
            <td>${esc(row.value)}</td>
            <td><span class="tag ${row.tag}">${TAG_TEXT[row.tag] || '—'}</span></td>
          </tr>`).join('')}
        </tbody>
      </table>
      <p class="rsec-sub">মাপা মানে ফোন থেকে পড়া, অনুমান মানে মডেল দেখে ধরা, বাকি মানে আপনাকে দেখতে হবে।</p>
    </section>

    <section class="rsec" aria-labelledby="rp-rx">
      <div class="rx-head">
        <span class="rx-mark" aria-hidden="true">℞</span>
        <h2 id="rp-rx">কেনার আগে নিজে দেখুন</h2>
        <span class="rx-count" id="rx-count" aria-live="polite">০ / ৫</span>
      </div>
      <p class="rsec-sub">এগুলো অ্যাপ নিজে যাচাই করতে পারে না। দেখা হলে টিক দিন।</p>
      <div class="rx-list" id="rx-list">
        ${RX_ITEMS.map(([title, text], i) => `<button type="button" class="rx-item" data-rx="${i}" aria-pressed="false">
          <span class="rx-box"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
          <span class="rx-text"><span class="rx-title">${esc(title)}</span><span class="rx-note">${esc(text)}</span></span>
        </button>`).join('')}
      </div>
    </section>

    <section class="rsec" aria-labelledby="rp-games">
      <h2 id="rp-games">গেম কেমন চলবে</h2>
      <ul class="game-list">${games}</ul>
      <h3 class="subhead">যে কাজে ভালো চলবে</h3>
      <div class="chip-row">${chips}</div>
    </section>

    <section class="report-actions" aria-label="রিপোর্ট নিয়ে কী করবেন">
      <button type="button" class="btn btn-primary btn-block" id="btn-share">
        ${ICON_SHARE} রিপোর্ট শেয়ার করুন
      </button>
      <div class="pair">
        <button type="button" class="btn-outline" id="btn-download">ডাউনলোড</button>
        <button type="button" class="btn-outline" id="btn-print">প্রিন্ট</button>
      </div>
      <button type="button" class="report-again" id="btn-again">আবার চেকআপ করুন</button>
      <p class="disclaimer">এটি আনুমানিক রিপোর্ট। কেনার চূড়ান্ত সিদ্ধান্তের আগে ফোন হাতে নিয়ে যাচাই করুন।</p>
    </section>
  </main>`;
}

const ICON_SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>';
const ICON_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="#8F5B00" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>';

function downloadReport(r) {
  const txt = Report.reportText(r);
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  const name = `mobile-doctor-report-${new Date().toISOString().slice(0, 10)}.txt`;
  let url = '';
  try { url = URL.createObjectURL(blob); } catch (e) { url = ''; }
  if (!url) { toast('ডাউনলোড এই ব্রাউজারে সম্ভব নয়'); return; }
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { /* ignored */ } }, 4000);
  toast('রিপোর্ট ডাউনলোড হয়েছে');
}

async function shareReport(r) {
  const txt = Report.reportText(r);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'মোবাইল ডক্টর রিপোর্ট', text: txt });
      return;
    } catch (e) { /* cancelled or unsupported — fall back to download */ }
  }
  downloadReport(r);
}

function showReport(r) {
  if (!r) { toast('রিপোর্ট তৈরি করা যায়নি — আবার চেকআপ করুন'); showScreen('screen-form'); return; }
  const sec = $('#screen-report');
  sec.innerHTML = buildReportHTML(r);
  showScreen('screen-report');

  const total = r.health.total;
  // animate score + needle after paint
  requestAnimationFrame(() => {
    const needle = $('#score-needle');
    if (needle) needle.style.left = `${Math.min(100, Math.max(0, total))}%`;
    const out = $('#score-value');
    if (out) {
      const start = performance.now();
      const dur = 900;
      const tick = (t) => {
        const p = Math.min(1, (t - start) / dur);
        out.textContent = bn(Math.round(total * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  });

  // checklist
  const rxList = $('#rx-list');
  if (rxList) {
    rxList.addEventListener('click', (e) => {
      const item = e.target.closest('[data-rx]');
      if (!item) return;
      item.setAttribute('aria-pressed', item.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      const done = $$('.rx-item[aria-pressed="true"]', rxList).length;
      const counter = $('#rx-count');
      if (counter) counter.textContent = `${bn(done)} / ${bn(RX_ITEMS.length)}`;
    });
  }

  $('#btn-report-home').addEventListener('click', goHome);
  $('#btn-share').addEventListener('click', () => shareReport(r));
  $('#btn-share-top').addEventListener('click', () => shareReport(r));
  $('#btn-download').addEventListener('click', () => downloadReport(r));
  $('#btn-print').addEventListener('click', () => window.print());
  $('#btn-again').addEventListener('click', () => showScreen('screen-form'));
}

function goHome() { showScreen('screen-home'); }

/* ── about sheet ────────────────────────────────────────── */
function initAbout() {
  const backdrop = $('#about-backdrop');
  if (!backdrop) return;
  const open = () => backdrop.classList.remove('hidden');
  const close = () => backdrop.classList.add('hidden');
  $('#btn-about').addEventListener('click', open);
  $('#btn-about-close').addEventListener('click', close);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

/* ── camera permission switch ───────────────────────────── */
function initCameraSwitch() {
  const btn = $('#btn-camera-permission');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const on = btn.getAttribute('aria-checked') === 'true';
    if (on) { btn.setAttribute('aria-checked', 'false'); return; }
    btn.disabled = true;
    const info = await Detect.getCameraWithLabels();
    btn.disabled = false;
    if (info && info.reason === 'ok' && info.count) {
      state.camera = { supported: true, count: info.count, labels: info.labels || [] };
      btn.setAttribute('aria-checked', 'true');
      updateHomeFacts();
      toast(`ক্যামেরা পাওয়া গেছে (${bn(info.count)}টি)`);
      return;
    }
    btn.setAttribute('aria-checked', 'false');
    const reason = info && info.reason;
    if (reason === 'denied') toast('ক্যামেরার অনুমতি দেওয়া হয়নি — ব্রাউজার সেটিংস থেকে দিন');
    else if (reason === 'nodevice') toast('কোনো ক্যামেরা পাওয়া যায়নি');
    else toast('ক্যামেরা অনুমতি নেওয়া যায়নি — এড়িয়ে চেকআপ চলবে');
  });
}

/* ── install (PWA) ─────────────────────────────────────── */
let deferredPrompt = null;

function initInstall() {
  const banner = $('#install-banner');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (banner) banner.classList.remove('hidden');
  });
  const install = async () => {
    if (!deferredPrompt) {
      toast('ব্রাউজার মেনু থেকে “Add to Home Screen” / “হোম স্ক্রিনে যোগ করুন” করুন');
      return;
    }
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) { /* ignored */ }
    deferredPrompt = null;
    if (banner) banner.classList.add('hidden');
  };
  const b1 = $('#btn-install');
  if (b1) b1.addEventListener('click', install);
  const b2 = $('#btn-top-install');
  if (b2) b2.addEventListener('click', install);
  const b3 = $('#btn-install-close');
  if (b3) b3.addEventListener('click', () => banner && banner.classList.add('hidden'));
}

/* ── service worker ────────────────────────────────────── */
function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
}

/* ── boot ──────────────────────────────────────────────── */
function boot() {
  document.body.dataset.screen = 'screen-home';
  buildModelOptions();
  buildGroup($('#group-year'), YEAR_LABELS, state.purchaseYear, (v) => {
    state.purchaseYear = v === 'older' ? 'older' : Number(v);
  });
  buildGroup($('#group-condition'), CONDITION_OPTIONS, state.condition, (v) => { state.condition = v; });
  buildGroup($('#group-replaced'), TRI_OPTIONS, state.replaced, (v) => { state.replaced = v; });
  buildGroup($('#group-refurbished'), TRI_OPTIONS, state.refurbished, (v) => { state.refurbished = v; });
  buildGroup($('#group-warranty'), WARRANTY_OPTIONS, state.warranty, (v) => { state.warranty = v; });

  updateHomeFacts();
  detectCamerasQuietly();

  initAbout();
  initCameraSwitch();
  initInstall();
  registerServiceWorker();
  initUpdateUI();

  // navigation
  const logo = $('#logo-home');
  if (logo) logo.addEventListener('click', (e) => { e.preventDefault(); goHome(); });
  $('#btn-hero-start').addEventListener('click', () => showScreen('screen-form'));
  $('#btn-form-back').addEventListener('click', goHome);
  $('#btn-scan-start').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    runScan().catch((err) => {
      toast('চেকআপ সম্পন্ন করা যায়নি — আবার চেষ্টা করুন');
      showScreen('screen-form');
    }).finally(() => { btn.disabled = false; });
  });
  $('#btn-report-open').addEventListener('click', () => {
    if (scanning || !report) return; // never open a half-built report
    showReport(report);
  });

  // footer version → check for an update, open the screen if one exists
  const footerVer = $('#footer-version');
  if (footerVer) footerVer.addEventListener('click', async () => {
    try {
      const mod = await import('./update.js');
      const res = await mod.checkForUpdate({ silent: false });
      if (res && res.found) openUpdateScreen('screen-home');
    } catch (e) { /* offline is fine */ }
  });

  // returning to the tab is a decent moment to refresh the home facts
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') updateHomeFacts();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
