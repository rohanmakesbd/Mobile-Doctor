/* =====================================================
   মোবাইল ডক্টর — Mobile Doctor
   Main orchestrator: screens, form, scan flow, report rendering
   ===================================================== */
import { CATALOG, DEVICE_TYPES } from './data.js';
import * as Detect from './detect.js';
import * as Report from './report.js';
import { initUpdateUI, openUpdateScreen, getAppVersionLabel } from './update.js';

/* ── helpers ───────────────────────────────────────────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bn = (n) => String(n).replace(/\d/g, (d) => BN_DIGITS[d]);

function fmtNum(n) {
  try { return Number(n).toLocaleString('bn-BD'); } catch (e) { return bn(n); }
}
function fmtBDT(n) { return '৳' + fmtNum(n); }

function toast(msg, ms = 2600) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

const ICON = {
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="#8F5B00" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="#0B6E69" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  tick: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>',
};

/* ── screen manager ─────────────────────────────────────── */
function showScreen(id) {
  $$('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));
  document.body.dataset.screen = id.replace('screen-', '');
  window.scrollTo({ top: 0 });
}
function goHome() { showScreen('screen-home'); }

/* ── module state ───────────────────────────────────────── */
let ctx = null;       // scan context
let report = null;    // built report
let deferredPrompt = null;
let installBound = false;
let ctxCamera = null;

/* ── home: live phone card ──────────────────────────────── */
function physicalScreen() {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round((window.screen.width || 0) * dpr);
  const h = Math.round((window.screen.height || 0) * dpr);
  return { w, h, dpr };
}

async function fillHomeCard() {
  const ua = Detect.parseUserAgent(navigator.userAgent);
  const os = $('#home-os');
  if (os) os.textContent = ua.osName || '—';
  const sc = $('#home-screen');
  const p = physicalScreen();
  if (sc) sc.textContent = p.w && p.h ? `${bn(p.w)}×${bn(p.h)}` : '—';
  const cam = $('#home-cam');
  if (cam) {
    try {
      const info = await Detect.getCameraInfo(false);
      cam.textContent = info && info.supported && info.count ? `${bn(info.count)}টি` : '—';
    } catch (e) { cam.textContent = '—'; }
  }
}

/* ── form ───────────────────────────────────────────────── */
function buildModelOptions() {
  const sel = $('#select-model');
  if (!sel) return;
  const opt = (d) => `<option value="${d.id}">${esc(d.name)} (${bn(d.year)})</option>`;
  const options = [
    '<option value="">জানি না বা তালিকায় নেই</option>',
    '<optgroup label="iPhone">' + CATALOG.filter((d) => d.type === 'iphone').map(opt).join('') + '</optgroup>',
    '<optgroup label="Samsung">' + CATALOG.filter((d) => d.brand === 'Samsung').map(opt).join('') + '</optgroup>',
    '<optgroup label="অন্যান্য Android">' + CATALOG.filter((d) => !['Samsung', 'Apple'].includes(d.brand)).map(opt).join('') + '</optgroup>',
    '<option value="other">অন্য মডেল</option>',
  ];
  sel.innerHTML = options.join('');
}

/** A group of toggle chips that mirrors a (visually hidden) <select>. */
function bindChipsToSelect(containerId, selectId, items) {
  const box = $('#' + containerId);
  const sel = $('#' + selectId);
  if (!box || !sel) return;
  const paint = () => {
    $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === sel.value)));
  };
  box.innerHTML = items.map(([v, label]) =>
    `<button type="button" class="chip-btn" data-v="${v}" aria-pressed="false">${esc(label)}</button>`).join('');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sel.value = b.dataset.v;
    paint();
  });
  paint();
}

function buildYearChips() {
  const box = $('#chips-year');
  const input = $('#input-year');
  if (!box || !input) return;
  const now = new Date().getFullYear();
  const years = [now, now - 1, now - 2, now - 3];
  box.innerHTML = years.map((y) =>
    `<button type="button" class="chip-btn" data-y="${y}" aria-pressed="false">${bn(y)}</button>`).join('')
    + '<button type="button" class="chip-btn" data-y="older" aria-pressed="false">আরও আগে</button>';
  const paint = () => {
    const v = input.value;
    const older = !input.classList.contains('hidden');
    $$('button', box).forEach((b) => {
      const on = b.dataset.y === 'older' ? older : (!older && b.dataset.y === v);
      b.setAttribute('aria-pressed', String(on));
    });
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.y === 'older') {
      input.classList.remove('hidden');
      if (years.map(String).includes(input.value)) input.value = '';
      input.focus();
    } else {
      input.classList.add('hidden');
      input.value = input.value === b.dataset.y ? '' : b.dataset.y;
    }
    paint();
  });
  input.addEventListener('input', paint);
  paint();
}

function buildFormChips() {
  bindChipsToSelect('chips-condition', 'select-condition', [
    ['new', 'নতুন'], ['like-new', 'প্রায় নতুন'], ['good', 'ভালো'], ['fair', 'মোটামুটি'], ['damaged', 'ক্ষতিগ্রস্ত'],
  ]);
  bindChipsToSelect('chips-replaced', 'select-replaced', [['no', 'না'], ['yes', 'হ্যাঁ'], ['unknown', 'জানি না']]);
  bindChipsToSelect('chips-refurbished', 'select-refurbished', [['no', 'না'], ['yes', 'হ্যাঁ'], ['unknown', 'জানি না']]);
  bindChipsToSelect('chips-warranty', 'select-warranty', [['yes', 'আছে'], ['no', 'নেই'], ['unknown', 'জানি না']]);
  buildYearChips();
  // the condition chips have 5 items — use a 3-column wrap
}

/* ── scan steps ─────────────────────────────────────────── */
const STEP_DEFS = [
  'সিস্টেম',
  'স্ক্রিন',
  'প্রসেসরের গতি',
  'RAM ও কোর',
  'গ্রাফিক্স',
  'ক্যামেরা',
  'ব্যাটারির চার্জ',
  'নেটওয়ার্ক',
  'রিপোর্ট তৈরি',
];

function stepValue(i) {
  const c = ctx || {};
  switch (i) {
    case 0: return c.uaName || '';
    case 1: return c.screen && c.screen.width ? `${bn(physicalScreen().w)}×${bn(physicalScreen().h)}${c.screen.refresh ? `, ${bn(c.screen.refresh)}Hz` : ''}` : '—';
    case 2: return c.bench && c.bench.median ? `${bn(Math.round(c.bench.median))} ms` : '—';
    case 3: return `${c.ram ? bn(c.ram) + ' GB' : '—'}, ${c.cores ? bn(c.cores) + ' কোর' : '—'}`;
    case 4: return c.gpu && c.gpu.available ? c.gpu.renderer : '—';
    case 5: return c.camera && c.camera.count ? `${bn(c.camera.count)}টি` : '—';
    case 6: return c.battery ? `${bn(c.battery.level)}%` : '—';
    case 7: return c.network && c.network.effectiveType ? c.network.effectiveType.toUpperCase() : '—';
    default: return '';
  }
}

function renderSteps(doneCount) {
  const el = $('#scan-steps');
  if (!el) return;
  el.innerHTML = STEP_DEFS.map((label, i) => {
    const cls = i < doneCount ? 'done' : i === doneCount ? 'active' : '';
    const val = i < doneCount ? stepValue(i) : i === doneCount ? 'পরীক্ষা হচ্ছে' : '';
    return `<div class="step ${cls}"><span class="mark" aria-hidden="true"></span><span>${esc(label)}</span><span class="val">${esc(val)}</span></div>`;
  }).join('');
  const total = STEP_DEFS.length;
  const fill = $('#scan-fill');
  if (fill) fill.style.width = `${Math.round((doneCount / total) * 100)}%`;
  const bar = $('#scan-progress');
  if (bar) bar.setAttribute('aria-valuenow', String(doneCount));
  const count = $('#scan-count');
  if (count) count.textContent = `${bn(Math.min(doneCount, total))} / ${bn(total)}`;
  const head = $('#scan-heading');
  if (head) head.textContent = doneCount >= total ? 'চেকআপ শেষ' : 'চেকআপ চলছে';
}

/* map select value to tri-state */
function refurbVal(v) {
  return v === 'yes' ? true : v === 'unknown' ? null : false;
}

/* ── scan orchestration ────────────────────────────────── */
async function runScan() {
  showScreen('screen-scan');
  ctx = null;
  renderSteps(0);

  ctx = {
    modelId: $('#select-model').value,
    purchaseYear: Number($('#input-year').value || 0) || null,
    condition: $('#select-condition').value,
    refurbished: refurbVal($('#select-refurbished').value),
    replaced: refurbVal($('#select-replaced').value),
    warranty: $('#select-warranty').value || null,
    imei: $('#input-imei').value.trim(),
    profileLabel: $('#input-note') ? ($('#input-note').value || '').trim() : '',
  };
  ctx.device = Report.findCatalog(ctx.modelId);

  const ua = navigator.userAgent;
  const uaParsed = Detect.parseUserAgent(ua);
  ctx.type = uaParsed.platform;
  ctx.uaName = uaParsed.osName + (uaParsed.osVersion ? ' ' + uaParsed.osVersion : '');
  ctx.typeLabel = DEVICE_TYPES[ctx.type] || ctx.type;

  renderSteps(1);
  ctx.screen = await Detect.getScreenInfo(2400);
  renderSteps(2);
  try { ctx.bench = await Detect.runCpuBenchmark(5, 3000); } catch (e) { ctx.bench = { median: 0, iterationsDone: 0 }; }
  renderSteps(3);
  ctx.cores = Detect.getCoreCount();
  ctx.ram = Detect.getDeviceMemory();
  renderSteps(4);
  ctx.gpu = Detect.getGPU();
  renderSteps(5);
  ctx.camera = ctxCamera ? ctxCamera : await Detect.getCameraInfo(false);
  renderSteps(6);
  ctx.battery = await Detect.getBatteryInfo();
  renderSteps(7);
  ctx.storage = await Detect.getStorageInfo();
  ctx.network = Detect.getNetworkInfo();
  ctx.touch = Detect.getTouchPoints();
  renderSteps(9);
  report = Report.buildReport(ctx);
  setTimeout(() => showReport(report), 700);
}

/* ── report rendering ───────────────────────────────────── */
const TODO_ITEMS = [
  ['IMEI বৈধ কি না দেখুন', '*#06# চেপে IMEI দেখুন। SMS-এ KYD লিখে, ফাঁকা দিয়ে IMEI লিখুন, পাঠান 16002 নম্বরে।'],
  ['ব্যাটারি পরীক্ষা করুন', '৩০ মিনিট ভিডিও চালান। চার্জ খুব দ্রুত কমলে বা ফোন বেশি গরম হলে সাবধান।'],
  ['পর্দায় দাগ খুঁজুন', 'পুরো সাদা আর পুরো কালো ছবি খুলে কোণাগুলো ভালো করে দেখুন।'],
  ['ক্যামেরা, স্পিকার আর মাইক', 'ছবি তুলুন, তারপর ভয়েস রেকর্ড করে শুনুন।'],
  ['চার্জিং পোর্ট আর সিম', 'চার্জার লাগিয়ে হালকা নাড়ুন। সিম ঢুকিয়ে একটা কল করুন।'],
];

function band(score) {
  if (score >= 70) return { key: 'good', label: 'ভালো', text: 'ভালো অবস্থায় আছে মনে হচ্ছে। তবুও কেনার আগে ব্যাটারি আর IMEI দেখে নিন।' };
  if (score >= 55) return { key: 'mid', label: 'মোটামুটি', text: 'চলবে, তবে কেনার আগে ব্যাটারি আর IMEI ভালো করে দেখে নিন।' };
  return { key: 'weak', label: 'দুর্বল', text: 'অবস্থা দুর্বল। দাম কমিয়ে দরদাম করুন আর ফোন হাতে নিয়ে ভালো করে দেখুন।' };
}

function gameBars(note) {
  const n = String(note || '');
  const level = /low|সীমিত|লো/i.test(n) ? 1 : /medium|মাঝারি|মিডিয়াম/i.test(n) ? 2 : 3;
  return `<svg class="bars" viewBox="0 0 28 18" aria-hidden="true"><rect class="${level >= 1 ? 'on' : ''}" x="0" y="10" width="6" height="8" rx="2"/><rect class="${level >= 2 ? 'on' : ''}" x="11" y="5" width="6" height="13" rx="2"/><rect class="${level >= 3 ? 'on' : ''}" x="22" y="0" width="6" height="18" rx="2"/></svg>`;
}

const CPU_WORD = { flagship: 'খুব দ্রুত', mid: 'ভালো মানের', entry: 'সাধারণ মানের', low: 'ধীরগতির' };

function testRows(r) {
  const c = r.ctx;
  const p = physicalScreen();
  const how = (k) => ({
    m: '<span class="how">মাপা</span>',
    e: '<span class="how est">অনুমান</span>',
    t: '<span class="how todo">বাকি</span>',
  }[k]);
  const row = (name, val, k, sub) =>
    `<tr><th scope="row">${esc(name)}</th><td>${esc(val)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</td><td>${how(k)}</td></tr>`;

  const rows = [];
  rows.push(row('স্ক্রিন',
    p.w && p.h ? `${bn(p.w)}×${bn(p.h)}${c.screen.refresh ? `, ${bn(c.screen.refresh)}Hz` : ''}` : 'জানা যায়নি',
    p.w && p.h ? 'm' : 't'));
  rows.push(row('প্রসেসর',
    `${CPU_WORD[r.games.tier] || 'অজানা'}${c.cores ? `, ${bn(c.cores)} কোর` : ''}`, 'e'));
  rows.push(row('RAM',
    c.ram ? `প্রায় ${bn(c.ram)} GB${c.ram >= 8 ? ' বা বেশি' : ''}` : 'জানা যায়নি', c.ram ? 'm' : 't'));
  rows.push(row('গ্রাফিক্স', c.gpu && c.gpu.available ? c.gpu.renderer : 'জানা যায়নি', c.gpu && c.gpu.available ? 'm' : 't'));
  rows.push(row('ক্যামেরা',
    c.camera && c.camera.supported && c.camera.count ? `${bn(c.camera.count)}টি পাওয়া গেছে` : 'জানা যায়নি',
    c.camera && c.camera.supported && c.camera.count ? 'm' : 't'));
  rows.push(row('ব্যাটারি',
    c.battery ? `চার্জ ${bn(c.battery.level)}%${c.battery.charging ? ', চার্জ হচ্ছে' : ''}` : 'জানা যায়নি',
    c.battery ? 'm' : 't', 'ব্যাটারি হেলথ জানা যায় না'));
  rows.push(row('নেটওয়ার্ক',
    c.network && c.network.effectiveType ? c.network.effectiveType.toUpperCase() : 'জানা যায়নি',
    c.network && c.network.effectiveType ? 'm' : 't'));
  rows.push(row('স্টোরেজ', 'সেটিংসে গিয়ে দেখুন', 't'));
  rows.push(row('IMEI', c.imei ? `দেওয়া হয়েছে: ${c.imei}` : 'দেওয়া হয়নি', 't', c.imei ? 'এখনো যাচাই হয়নি' : ''));
  return rows.join('');
}

function buildReportHTML(r) {
  const { ctx: c, age, health, price, risk, games, best } = r;
  const total = health.total;
  const st = band(total);
  const date = new Date().toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  const devType = c.device ? (DEVICE_TYPES[c.device.type] || r.typeLabel) : r.typeLabel;
  const sub = c.device
    ? `${bn(c.device.year)} সালের মডেল, ${devType}`
    : `${r.typeLabel} ডিভাইস`;

  const reasons = risk.parts.slice();
  if (!reasons.some((t) => /IMEI/.test(t))) reasons.push('IMEI এখনো যাচাই করা হয়নি');
  const reasonLi = reasons.map((t) => `<li>${ICON.warn}<span>${esc(t)}</span></li>`).join('');
  const riskOn = (k) => (risk.band === k ? `on ${k}` : '');

  const gameLi = games.list.slice(0, 4).map((g) => `
    <li><span class="g-name">${esc(g.name)}</span>${gameBars(g.note)}<span class="g-note">${esc(g.note)}</span></li>`).join('');
  const tags = best.chips.map((t) => `<span>${esc(t)}</span>`).join('');
  const todos = TODO_ITEMS.map(([t, d], i) => `
    <button type="button" class="todo-item" aria-pressed="false" data-i="${i}">
      <span class="todo-box">${ICON.tick}</span>
      <span><span class="todo-t">${esc(t)}</span><span class="todo-d">${esc(d)}</span></span>
    </button>`).join('');

  const pos = Math.min(98, Math.max(2, total));
  const midPos = 62.5;
  const priceNote = price.catalogKnown
    ? 'বাজারে আসার সময়ের দাম, ফোনের বয়স আর অবস্থা থেকে হিসাব। দোকানভেদে কমবেশি হবে।'
    : 'মডেল তালিকায় নেই, তাই হিসাব মোটামুটি। দোকানভেদে কমবেশি হবে।';
  const noteHtml = c.profileLabel
    ? `<p class="muted-p sm"><strong>আপনার নোট:</strong> ${esc(c.profileLabel)}</p>` : '';

  return `
  <header class="rep-head">
    <div class="rep-bar">
      <button type="button" class="icon-btn" id="btn-report-back" aria-label="হোমে ফিরে যান">${ICON.back}</button>
      <h1>চেকআপ রিপোর্ট</h1>
      <button type="button" class="icon-btn" id="btn-share-top" aria-label="রিপোর্ট শেয়ার করুন">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2"/></svg>
      </button>
    </div>
    <div class="rep-title">
      <div class="rep-model">${esc(r.deviceLabel)}</div>
      <div class="rep-meta">${esc(sub)}</div>
      <div class="rep-meta">পরীক্ষার তারিখ: ${esc(date)}</div>
    </div>
  </header>

  <section class="rsec" aria-labelledby="s1">
    <h2 id="s1">ফোনের অবস্থা</h2>
    <div class="score-row">
      <div class="score"><span class="score-num" id="gauge-number">${bn(total)}</span><span class="score-den">/ ১০০</span></div>
      <span class="status-chip ${st.key === 'mid' ? '' : st.key}">${st.label}</span>
    </div>
    <div class="scale" role="img" aria-label="১০০-এর মধ্যে ${bn(total)}, ${st.label} ঘরে">
      <div class="scale-bar"><div></div><div></div><div></div></div>
      <div class="scale-pin" id="gauge-fill" style="left:${pos}%"></div>
    </div>
    <div class="scale-names" aria-hidden="true">
      <span class="l">দুর্বল</span><span class="m" style="left:${midPos}%">মোটামুটি</span><span class="r">ভালো</span>
    </div>
    <p class="verdict">${esc(st.text)}</p>
  </section>

  <section class="rsec" aria-labelledby="s2">
    <h2 id="s2">আনুমানিক দাম, ব্যবহৃত ফোন</h2>
    <div class="price-range">${fmtBDT(price.lowBdt)} – ${fmtBDT(price.highBdt)}</div>
    <div class="pbar" aria-hidden="true"><div class="base"></div><div class="span"></div><div class="dot"></div></div>
    <div class="price-likely">সবচেয়ে সম্ভাব্য ${fmtBDT(price.bdt)}</div>
    <p class="muted-p">${esc(priceNote)}</p>
  </section>

  <section class="rsec" aria-labelledby="s3">
    <h2 id="s3">সন্দেহের মাত্রা</h2>
    <div class="risk-meter" role="img" aria-label="সন্দেহের মাত্রা ${esc(risk.band === 'low' ? 'কম' : risk.band === 'mid' ? 'মাঝারি' : 'বেশি')}">
      <div class="${riskOn('low')}">কম</div><div class="${riskOn('mid')}">মাঝারি</div><div class="${riskOn('high')}">বেশি</div>
    </div>
    <ul class="reasons" id="risk-needle">${reasonLi}</ul>
    <p class="muted-p">এটা ফোন নকল বা চোরাই হওয়ার প্রমাণ নয়, সতর্ক থাকার ইঙ্গিত।</p>
  </section>

  <section class="rsec" aria-labelledby="s4">
    <h2 id="s4">পরীক্ষার ফল</h2>
    <table class="rtable">
      <thead><tr><th scope="col">পরীক্ষা</th><th scope="col">ফল</th><th scope="col">কীভাবে</th></tr></thead>
      <tbody>${testRows(r)}</tbody>
    </table>
    <p class="muted-p sm">মাপা মানে ফোন থেকে পড়া, অনুমান মানে মডেল দেখে ধরা, বাকি মানে আপনাকে দেখতে হবে।</p>
    <p class="muted-p sm" id="details-verify">ফোনের বয়স: ${age.years != null ? bn(age.years) + ' বছর' : 'জানা নেই'}${age.usedYear ? ' (আপনার দেওয়া সাল থেকে)' : age.years != null ? ' (মডেল বাজারে আসার সাল থেকে)' : ''}।</p>
    ${noteHtml}
  </section>

  <section class="rsec rx" aria-labelledby="s5">
    <div class="rx-head">
      <span class="sym" aria-hidden="true">℞</span>
      <h2 id="s5">কেনার আগে নিজে দেখুন</h2>
      <span class="rx-count" id="rx-count" aria-live="polite">০ / ${bn(TODO_ITEMS.length)}</span>
    </div>
    <p class="muted-p" style="margin:8px 0 10px">এগুলো অ্যাপ নিজে যাচাই করতে পারে না। দেখা হলে টিক দিন।</p>
    ${todos}
  </section>

  <section class="rsec" aria-labelledby="s6">
    <h2 id="s6">গেম কেমন চলবে</h2>
    <ul class="games">${gameLi}</ul>
    <h3>যে কাজে ভালো চলবে</h3>
    <div class="tags">${tags}</div>
  </section>

  <section class="rep-actions" aria-label="রিপোর্ট নিয়ে কী করবেন">
    <button type="button" class="btn btn-primary btn-share" id="btn-share">${ICON.share} রিপোর্ট শেয়ার করুন</button>
    <div class="two">
      <button type="button" class="btn btn-outline" id="btn-download">ডাউনলোড</button>
      <button type="button" class="btn btn-outline" id="btn-print">প্রিন্ট</button>
    </div>
    <button type="button" class="btn btn-text" id="btn-again">আবার চেকআপ করুন</button>
    <p class="disclaimer">এটি আনুমানিক রিপোর্ট। কেনার চূড়ান্ত সিদ্ধান্তের আগে ফোন হাতে নিয়ে যাচাই করুন।</p>
  </section>
  `;
}

/* ── show report ────────────────────────────────────────── */
function showReport(r) {
  const sec = $('#screen-report');
  sec.innerHTML = buildReportHTML(r);
  showScreen('screen-report');

  // checklist
  const count = () => {
    const n = $$('.todo-item[aria-pressed="true"]', sec).length;
    $('#rx-count', sec).textContent = `${bn(n)} / ${bn(TODO_ITEMS.length)}`;
  };
  $$('.todo-item', sec).forEach((b) => b.addEventListener('click', () => {
    b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    count();
  }));

  const download = () => {
    const txt = Report.reportText(r);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mobile-doctor-report-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    toast('রিপোর্ট ডাউনলোড হয়েছে');
  };
  const share = async () => {
    const txt = Report.reportText(r);
    if (navigator.share) {
      try { await navigator.share({ title: 'মোবাইল ডক্টর রিপোর্ট', text: txt }); return; }
      catch (e) { /* user cancelled */ }
    }
    download();
  };
  $('#btn-download').addEventListener('click', download);
  $('#btn-share').addEventListener('click', share);
  $('#btn-share-top').addEventListener('click', share);
  $('#btn-print').addEventListener('click', () => window.print());
  $('#btn-again').addEventListener('click', () => showScreen('screen-form'));
  $('#btn-report-back').addEventListener('click', goHome);
}

/* ── install banner ─────────────────────────────────────── */
function initInstall() {
  const banner = $('#install-banner');
  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    const p = deferredPrompt;
    deferredPrompt = null;
    banner.classList.add('hidden');
    p.prompt();
    try { await p.userChoice; } catch (e) { /* ignore */ }
    return true;
  };
  if (!installBound) {
    installBound = true;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      banner.classList.remove('hidden');
    });
    $('#btn-install').addEventListener('click', promptInstall);
    $('#btn-install-close').addEventListener('click', () => banner.classList.add('hidden'));
    $('#btn-top-install').addEventListener('click', async () => {
      if (!(await promptInstall())) {
        toast('ব্রাউজারের মেনু থেকে “হোম স্ক্রিনে যোগ করুন” চাপুন');
      }
    });
  }
}

/* ── service worker ────────────────────────────────────── */
function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
}

/* ── camera permission switch ───────────────────────────── */
function setCameraSwitch(on, statusText) {
  const btn = $('#btn-camera-permission');
  btn.setAttribute('aria-pressed', String(on));
  if (statusText) $('#cam-status').textContent = statusText;
}

async function toggleCamera() {
  const btn = $('#btn-camera-permission');
  if (btn.getAttribute('aria-pressed') === 'true') {
    ctxCamera = null;
    setCameraSwitch(false, 'ঐচ্ছিক। কোনো ছবি সংরক্ষণ হয় না।');
    return;
  }
  btn.disabled = true;
  $('#cam-status').textContent = 'অনুমতি চাওয়া হচ্ছে…';
  const info = await Detect.getCameraWithLabels();
  btn.disabled = false;
  if (info && info.count) {
    ctxCamera = { supported: true, count: info.count, labels: info.labels || [] };
    setCameraSwitch(true, `${bn(info.count)}টি ক্যামেরা পাওয়া গেছে`);
    toast(`ক্যামেরা পাওয়া গেছে (${bn(info.count)}টি)`);
  } else {
    const reason = info && info.reason;
    const msg = reason === 'denied'
      ? 'অনুমতি দেওয়া হয়নি। ব্রাউজারের সেটিংস থেকে অনুমতি দিন।'
      : reason === 'nodevice' ? 'কোনো ক্যামেরা পাওয়া যায়নি।' : 'অনুমতি নেওয়া যায়নি। অনুমতি ছাড়াই চলবে।';
    setCameraSwitch(false, msg);
    toast(msg);
  }
}

/* ── boot ─────────────────────────────────────────────── */
function boot() {
  document.body.dataset.screen = 'home';
  buildModelOptions();
  buildFormChips();
  fillHomeCard();
  initInstall();
  registerServiceWorker();
  initUpdateUI();

  $('#logo-home').addEventListener('click', (e) => { e.preventDefault(); goHome(); });

  // hero CTA — an <a href="#screen-form">; intercept and switch screens
  const heroStart = $('#btn-hero-start');
  if (heroStart) heroStart.addEventListener('click', (e) => { e.preventDefault(); showScreen('screen-form'); });

  const footerVer = $('#footer-version');
  if (footerVer) footerVer.addEventListener('click', async () => {
    const r = await import('./update.js').then((m) => m.checkForUpdate({ silent: false }));
    if (r && r.found) openUpdateScreen('screen-home');
  });

  $('#btn-form-back').addEventListener('click', goHome);
  $('#btn-scan-start').addEventListener('click', () => {
    const year = $('#input-year').value ? Number($('#input-year').value) : null;
    if (year && (year < 2000 || year > new Date().getFullYear())) {
      toast(`সঠিক সাল দিন (২০০০ থেকে ${bn(new Date().getFullYear())})`);
      return;
    }
    runScan();
  });
  $('#btn-camera-permission').addEventListener('click', toggleCamera);
}

document.addEventListener('DOMContentLoaded', boot);
