/* =====================================================
   মোবাইল ডক্টর — Mobile Doctor
   Main orchestrator: screens, scan flow, report rendering
   ===================================================== */
import { CATALOG, DEVICE_TYPES, CONDITION_LABELS } from './data.js';
import * as Detect from './detect.js';
import * as Report from './report.js';

/* ── helpers ───────────────────────────────────────────── */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

function fmtNum(n) {
  try { return Number(n).toLocaleString('bn-BD'); } catch (e) { return String(n); }
}
function fmtBDT(n) {
  return '৳ ' + fmtNum(n);
}
function fmtUSD(n) {
  return '$' + Number(n).toLocaleString('en-US');
}

const icons = {
  cross: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 3h6a1 1 0 0 1 1 1v5h5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-5v5a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-5H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h5V4a1 1 0 0 1 1-1z"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5 15.4 6.5M8.6 10.5 15.4 17.5"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.5 15A9 9 0 1 1 12 3c2.8 0 5.1.9 7 2.7"/></svg>',
};

function toast(msg, ms = 2600) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#1d2736;color:#eaf3ee;padding:12px 22px;border-radius:14px;border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 50px rgba(0,0,0,.5);z-index:99;font-size:.88rem;font-weight:600;max-width:90vw;text-align:center;';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/* ── screen manager ─────────────────────────────────────── */
function showScreen(id) {
  $$('.screen').forEach((s) => {
    const on = s.id === id;
    s.classList.toggle('hidden', !on);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function goHome() { showScreen('screen-home'); }

/* ── module state ───────────────────────────────────────── */
let ctx = null;       // scan context
let report = null;    // built report
let deferredPrompt = null;

/* ── view: home radar preview ───────────────────────────── */
function buildHome() {
  const radarStats = [
    { label: 'CPU', w: '90%', val: 'চমৎকার' },
    { label: 'RAM', w: '72%', val: 'ভালো' },
    { label: 'ক্যামেরা', w: '78%', val: 'ভাল' },
    { label: 'ব্যাটারি', w: '65%', val: 'সীমিত' },
  ];
  const el = $('#radar-stats');
  if (el) {
    el.innerHTML = radarStats.map((s) => `
      <div class="mini-bar">
        <span>${s.label}</span>
        <span class="track"><span class="fill" style="--w:${s.w};background:linear-gradient(90deg,#34d399,#22d3ee)"></span></span>
        <em>${s.val}</em>
      </div>`).join('');
  }
}

/* ── view: form ─────────────────────────────────────────── */
function buildModelOptions() {
  const sel = $('#select-model');
  if (!sel) return;
  const options = [
    '<option value="">মডেল নির্বাচন করুন (ঐচ্ছিক)</option>',
    '<optgroup label="iPhone">' + CATALOG.filter((d) => d.type === 'iphone').map((d) => `<option value="${d.id}">${esc(d.name)} (${d.year})</option>`).join('') + '</optgroup>',
    '<optgroup label="Android — Samsung">' + CATALOG.filter((d) => d.brand === 'Samsung').map((d) => `<option value="${d.id}">${esc(d.name)} (${d.year})</option>`).join('') + '</optgroup>',
    '<optgroup label="Android — Google/OnePlus/Xiaomi/Vivo/Nothing/Motorola/Infinix/Tecno/Itel/Realme">' + CATALOG.filter((d) => !['Samsung', 'Apple'].includes(d.brand)).map((d) => `<option value="${d.id}">${esc(d.name)} (${d.year})</option>`).join('') + '</optgroup>',
    '<option value="other">অন্যান্য/অজানা মডেল</option>',
  ];
  sel.innerHTML = options.join('');
}

/* ── scan steps ─────────────────────────────────────────── */
const STEP_DEFS = [
  'ডিভাইস ধরণ ও OS খুঁজছি',
  'স্ক্রিন স্ক্যান — রেজোলিউশন ও রিফ্রেশ রেট',
  'CPU পারফরম্যান্স টেস্ট',
  'RAM ও CPU কোর চেক',
  'GPU যাচাই',
  'ক্যামেরা চেক',
  'ব্যাটারি ও চার্জ স্ট্যাটাস',
  'স্টোরেজ ও নেটওয়ার্ক',
  'রিপোর্ট তৈরি — সব শেষ',
];

function renderSteps(doneCount) {
  const el = $('#scan-steps');
  el.innerHTML = STEP_DEFS.map((label, i) => {
    const cls = i < doneCount ? 'done' : i === doneCount ? 'active' : '';
    return `<div class="step ${cls}"><span class="check"></span><span>${label}</span></div>`;
  }).join('');
}

/* map select value to tri-state */
function refurbVal(v) {
  return v === 'yes' ? true : v === 'unknown' ? null : false;
}

/* ── scan orchestration ────────────────────────────────── */
async function runScan() {
  showScreen('screen-scan');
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

  // step 1 done
  renderSteps(1);
  // step 2 — screen
  ctx.screen = await Detect.getScreenInfo(2400);
  // step 3
  renderSteps(2);
  try { ctx.bench = await Detect.runCpuBenchmark(5, 3000); } catch (e) { ctx.bench = { median: 0, iterationsDone: 0 }; }
  // step 4
  renderSteps(3);
  ctx.cores = Detect.getCoreCount();
  ctx.ram = Detect.getDeviceMemory();
  // step 5
  renderSteps(4);
  ctx.gpu = Detect.getGPU();
  // step 6
  renderSteps(5);
  ctx.camera = ctxCamera ? ctxCamera : await Detect.getCameraInfo(false);
  // step 7
  renderSteps(6);
  ctx.battery = await Detect.getBatteryInfo();
  // step 8
  renderSteps(7);
  ctx.storage = await Detect.getStorageInfo();
  ctx.network = Detect.getNetworkInfo();
  ctx.touch = Detect.getTouchPoints();
  // all steps done
  renderSteps(9);
  // finish
  report = Report.buildReport(ctx);
  setTimeout(() => showReport(report), 700);
}

/* ── report rendering ───────────────────────────────────── */
function gaugeColor(score) {
  if (score >= 75) return '#34d399';
  if (score >= 60) return '#a3e635';
  if (score >= 45) return '#fbbf24';
  return '#fb7185';
}

function barColor(score) {
  if (score >= 78) return '';
  if (score >= 58) return 'lime';
  if (score >= 45) return 'warn';
  return 'danger';
}

function statusIcon(score) {
  if (score >= 78) return 'var(--good)';
  if (score >= 58) return '#a3e635';
  if (score >= 45) return 'var(--warn)';
  return 'var(--danger)';
}

function buildReportHTML(r) {
  const { ctx: c, age, health, price, risk, games, best } = r;
  const total = health.total;
  const gauge = { r: 82, c: 2 * Math.PI * 82 };
  const fillPct = Math.max(0, Math.min(100, total));

  const bars = Object.values(health.breakdown).map((b) => `
    <div class="bar-row">
      <span class="lbl">${b.label}</span>
      <span class="val">${b.score}/100</span>
      <span class="track"><span class="fill ${barColor(b.score)}" style="width:${b.score}%"></span></span>
    </div>`).join('');

  const verificationRows = r.verification;
  const rows = verificationRows.map((v) => `
    <div class="vrow">
      <span class="v-ico ${v.tag}">${v.ico}</span>
      <span><span class="v-name">${esc(v.name)}</span><span class="v-note">${esc(v.note)}</span></span>
      <span class="v-tag ${v.tag}">${tagText(v.tag)}</span>
    </div>`).join('');

  const gameRows = games.list.map((g) => `
    <div class="game-row">
      <span class="g-ico">🎮</span>
      <span class="g-info">
        <span class="g-name">${esc(g.name)}</span>
        <span class="g-note">${esc(g.note)}</span>
      </span>
      <span class="g-badge yes">চলবে</span>
    </div>`).join('');

  const oldBadge = age.isOld ? (age.isVeryOld ? '<span class="verdict-badge danger">জীর্ণ ডিভাইস</span>' : '<span class="verdict-badge warn">পুরনো মোবাইল</span>') : '<span class="verdict-badge">নতুন/মাঝারি</span>';

  const bestChips = best.chips.map((t) => `<span class="chip green">${esc(t)}</span>`).join('');

  const riskNeedle = Math.min(100, Math.max(0, risk.score));
  const riskParts = risk.parts.length ? risk.parts.map((p) => `<li>${esc(p)}</li>`).join('') : '<li>কোনো সন্দেহজনক চিহ্ন পাওয়া যায়নি</li>';

  const camLabel = c.camera && c.camera.count
    ? `${c.camera.count} ক্যামেরা`
    : 'ক্যামেরা অনুমেয় নয়';

  const gpuText = c.gpu && c.gpu.available ? c.gpu.renderer : 'অজানা';
  const ramText = c.ram ? `~${c.ram} GB (ব্রাউজার)` : 'অজানা';
  const storageText = c.storage && c.storage.quotaMB
    ? `${fmtNum(c.storage.quotaMB)} MB কোটা / ${fmtNum(c.storage.usageMB)} MB ব্যবহৃত`
    : 'অজানা';
  const netText = c.network ? `${c.network.effectiveType || '—'}${c.network.downlink ? ` · ~${c.network.downlink} Mbps` : ''}` : 'অজানা';
  const batText = c.battery ? `${c.battery.level}%${c.battery.charging ? ' · চার্জিং' : ''}` : 'অসমর্থিত';
  const benchText = c.bench && c.bench.median ? `+${Math.round(c.bench.median)}ms/স্কিপ` : 'অজানা';

  const verdict = health.verdict;

  return `
  <div class="report-head card">
    <div class="gauge-wrap">
      <div class="gauge">
        <svg width="190" height="190" viewBox="0 0 190 190">
          <circle class="track" cx="95" cy="95" r="82"/>
          <circle class="fill" id="gauge-fill" cx="95" cy="95" r="82"
            stroke="${gaugeColor(total)}"
            stroke-dasharray="${gauge.c.toFixed(1)}"
            stroke-dashoffset="${gauge.c.toFixed(1)}"/>
        </svg>
        <div class="center">
          <div>
            <div class="num" id="gauge-number">0</div>
            <div class="den">/ 100 — স্বাস্থ্য স্কোর</div>
          </div>
        </div>
      </div>
    </div>
    <div class="head-info">
      ${oldBadge}
      <h2>${esc(r.deviceLabel)}</h2>
      <p>${esc(verdict.label)} — ${esc(verdict.note)}</p>
      <div class="head-meta">
        <span class="chip">📱 ${esc(r.typeLabel)}</span>
        <span class="chip">বয়স ${age.years != null ? fmtNum(age.years) + ' বছর' : 'অজানা'}</span>
        <span class="chip">${esc(r.conditionLabel)}</span>
      </div>
    </div>
  </div>

  <div class="report-grid">

    <div class="card">
      <div class="card-title"><span class="icon">${icons.cross}</span> ডিভাইস প্রোফাইল</div>
      <p class="card-sub">ব্রাউজার থেকে যা যা যাচাই করা যায়</p>
      <dl class="kv">
        <dt>মডেল</dt><dd>${esc(r.deviceLabel)}</dd>
        <dt>ধরন / OS</dt><dd>${esc(r.typeLabel)}</dd>
        <dt>স্ক্রিন</dt><dd>${c.screen.width}×${c.screen.height} @${c.screen.dpr}x — ~${c.screen.refresh || '?'}Hz</dd>
        <dt>CPU</dt><dd>${c.cores ? fmtNum(c.cores) + ' কোর' : 'অজানা'} — বেঞ্চমার্ক ${benchText}</dd>
        <dt>RAM</dt><dd>${esc(ramText)}</dd>
        <dt>GPU</dt><dd>${esc(gpuText)}</dd>
        <dt>ক্যামেরা</dt><dd>${esc(camLabel)}</dd>
        <dt>ব্যাটারি</dt><dd>${esc(batText)}</dd>
        <dt>স্টোরেজ</dt><dd>${esc(storageText)}</dd>
        <dt>নেটওয়ার্ক</dt><dd>${esc(netText)}</dd>
        <dt>সেটিংস</dt><dd>${c.touch ? fmtNum(c.touch.touch) + ' টি স্পর্শ • lng ' + esc(c.touch.language) : 'অজানা'}</dd>
        ${c.profileLabel ? `<dt class="full" style="display:none"></dt><dd class="full"><b>নোট:</b> ${esc(c.profileLabel)}</dd>` : ''}
      </dl>
      ${c.imei ? `<p class="card-sub" style="margin:14px 0 0;color:#fbbf24">🔒 IMEI দেওয়া আছে — ব্রাউজারে এর সত্যতা যাচাই করা যায় না। সরকারি যাচাই করুন।</p>` : ''}
    </div>

    <div class="card">
      <div class="card-title"><span class="icon">${icons.cross}</span> স্বাস্থ্য লেন্স</div>
      <p class="card-sub">ভারসাম্যভিত্তিক আনুমানিক স্কোর</p>
      ${bars}
    </div>

    <div class="card span2 price-card">
      <div class="card-title"><span class="icon">${icons.cross}</span> আনুমানিক দামনীয়মূল্য</div>
      <p class="card-sub">এই মডেল কত দাম দিয়ে কেনা উচিত — ${esc(price.tierNote)}</p>
      <div class="price-main">${fmtBDT(price.bdt)}<span class="usd">${fmtUSD(price.usd)}</span></div>
      <p class="price-sub">বর্তমান মার্কেট আনুমানিক — আসল মূল্য দোকান অনুযায়ী ভিন্ন হবে</p>
      <div class="price-range">
        <div class="cell"><div class="k">সর্বনিম্ন</div><div class="v">${fmtBDT(price.lowBdt)}</div></div>
        <div class="cell"><div class="k">সর্বোচ্চ</div><div class="v">${fmtBDT(price.highBdt)}</div></div>
      </div>
      <p class="card-sub" style="margin-top:12px">${esc(price.catalogKnown ? 'ক্যাটালগ মডেল অনুযায়ী ছাড় মূল্য' : 'মডেল ক্যাটালগে নেই — শুধু প্রশস্ত আনুমানিক')}</p>
    </div>

    <div class="card">
      <div class="card-title"><span class="icon">${icons.cross}</span> পারফরম্যান্স &amp; গেম</div>
      <p class="card-sub">এই ফোন/পেসি কি ধরনের গেম খেতে পারবে</p>
      <span class="perf-tier">${esc(Report.performanceLabel(games.tier))}</span>
      <div class="games">${gameRows}</div>
    </div>

    <div class="card">
      <div class="card-title"><span class="icon">${icons.cross}</span> সবচেয়ে উপযুক্ত — Best For</div>
      <p class="card-sub">এই ডিভাইসে সবচেয়ে ভালো</p>
      <div class="chips">${bestChips}</div>
      <div class="vtable" style="margin-top:18px">${verificationRows.slice(0, 4).map((v) => `
        <div class="vrow">
          <span class="v-ico ${v.tag}">${v.ico}</span>
          <span><span class="v-name">${esc(v.name)}</span><span class="v-note">${esc(v.note)}</span></span>
          <span class="v-tag ${v.tag}">${tagText(v.tag)}</span>
        </div>`).join('')}</div>
    </div>

    <div class="card">
      <div class="card-title"><span class="icon">${icons.cross}</span> বয়স — পুরনো কিনা</div>
      <p class="card-sub">কতদিন ব্যবহার হয়েছে</p>
      <dl class="kv">
        <dt>বয়স</dt><dd>${age.years != null ? fmtNum(age.years) + ' বছর (প্রায় ' + fmtNum(age.days) + ' দিন)' : 'অজানা'}</dd>
        <dt>অবস্থা</dt><dd>${esc(age.label)}</dd>
        <dt>পুরনো কিনা</dt><dd>${age.isVeryOld ? 'জীর্ণ — পরিবর্তন করুন' : age.isOld ? 'পুরনো' : age.years != null && age.years <= 4 ? 'নতুন/মাঝারি' : 'অজানা'}</dd>
      </dl>
    </div>

    <div class="card risk-box">
      <div class="card-title"><span class="icon">${icons.cross}</span> জাল / রিফাইন্ড / চেঞ্জ মোবাইল যাচাই</div>
      <p class="card-sub">সন্দেহের মাত্রা — শারীরিক যাচাই ছাড়া নিশ্চিতভাবে বলা যায় না</p>
      <div class="risk-meter"><div class="risk-needle" id="risk-needle" style="left:${riskNeedle}%"></div></div>
      <div class="risk-labels"><span>সম্ভাব্য সত্য</span><span>সন্দেহ</span></div>
      <div class="risk-status ${risk.band}">${esc(risk.bandLabel)} — ${fmtNum(risk.score)}/100</div>
      <ul style="list-style:none;text-align:left;margin-top:12px;display:grid;gap:8px;color:var(--text-muted);font-size:.86rem">${riskParts}</ul>
    </div>

    <div class="card span2">
      <div class="card-title"><span class="icon">${icons.cross}</span> যা অন্যান্য যাচাই করতে পারে — ব্র্যান্ড নতুন যাচাই</div>
      <p class="card-sub">ব্রাউজার যা যা দেখতে পারে — আর কী নয়</p>
      <div class="vtable">${rows}</div>
    </div>

    <div class="card span2" style="text-align:center">
      <div class="card-title" style="justify-content:center"><span class="icon">${icons.cross}</span> শারীরিক যাচাই checklist</div>
      <p class="card-sub" style="max-width:640px;margin-inline:auto">নিচের checklist আপনার নিজেই করুন — এটা ব্রাউজারে যাচাই করা যায় না</p>
      <div class="chips" style="justify-content:center">
        <span class="chip">মূল প্যাকেজিং/সিল ✅ (যাচাই)</span>
        <span class="chip">IMEI ✅ দোকান ও ডিভাইস মেলে</span>
        <span class="chip">ব্যাটারি হেলথ ✅</span>
        <span class="chip">ক্যামেরা রেজ ✅</span>
        <span class="chip">চার্জিং ও পাওয়ার পোর্টের ✅</span>
        <span class="chip">স্ক্রীনে dead pixel ✅</span>
        <span class="chip">স্পিকার/মাইক ✅</span>
        <span class="chip">ওয়ার্নটি ✅</span>
      </div>
      <p style="margin-top:12px" class="card-sub">নিম্নলিখিত সরকারি স্থান থেকে IMEI/সিরিয়াল যাচাই করুন: প্রস্তুতকারকের ওয়েবসাইট, ওয়ার্নটি কেন্দ্র এবং আপনার দেশের মোবাইল নিয়ন্ত্রক (সতর্কতা: এই অ্যাপ সরকারি যাচাই করতে পারে না)</p>
    </div>

  </div>

  <div class="actions-bar">
    <button class="btn btn-ghost btn-sm" id="btn-download">${icons.dl} রিপোর্ট ডাউনলোড</button>
    <button class="btn btn-ghost btn-sm" id="btn-share">${icons.share} শেয়ার</button>
    <button class="btn btn-ghost btn-sm" id="btn-print">${icons.print} প্রিন্ট</button>
    <button class="btn btn-primary btn-sm" id="btn-again">${icons.refresh} পুনরায় স্ক্যান</button>
  </div>

  <p class="disclaimer">⚠️ এটি একটি আনুমানিক ব্রাউজারভিত্তিক রিপোর্ট — অফিসিয়াল মেরামত/বিচার/পুরতি যাচাই নয়। শারীরিক পরীক্ষা ছাড়া IMEI/সেকিরিটি যাচাই করা যায় না। কোনো ডেটা সার্ভারে যায় না।</p>
  `;
}

function tagText(tag) {
  return { yes: 'যাচাই করা যায়', partial: 'আংশিক', no: 'যাচাই যায় না' }[tag] || tag;
}

/* ── show report ────────────────────────────────────────── */
function showReport(r) {
  const sec = $('#screen-report');
  sec.innerHTML = buildReportHTML(r);
  showScreen('screen-report');

  // animate gauge
  requestAnimationFrame(() => {
    const total = r.health.total;
    const gauge = { r: 82, c: 2 * Math.PI * 82 };
    const fill = $('#gauge-fill');
    if (fill) fill.style.strokeDashoffset = (gauge.c * (1 - total / 100)).toFixed(1);
    // number count-up
    const num = $('#gauge-number');
    const start = performance.now();
    const dur = 1300;
    function tick(t) {
      const p = Math.min(1, (t - start) / dur);
      const val = Math.round(total * (1 - Math.pow(1 - p, 3)));
      if (num) num.textContent = String(val);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    // risk needle
    const needle = $('#risk-needle');
    if (needle) needle.style.left = (Math.min(100, Math.max(0, r.risk.score))) + '%';

    // bars fill animation — they are set with width via HTML; animate via class
    $$('.bar-row .fill', sec).forEach((f) => {
      const w = f.style.width;
      f.style.width = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { f.style.width = w; }));
    });
  });

  // actions
  const download = () => {
    const txt = Report.reportText(r);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mobile-doctor-report-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    toast('রিপোর্ট ডাউনলোড হয়েছে ✓');
  };
  $('#btn-download').addEventListener('click', download);
  $('#btn-share').addEventListener('click', async () => {
    const txt = Report.reportText(r);
    if (navigator.share) {
      try { await navigator.share({ title: 'মোবাইল ডক্টর রিপোর্ট', text: txt }); return; }
      catch (e) { /* user cancelled */ }
    }
    download();
  });
  $('#btn-print').addEventListener('click', () => window.print());
  $('#btn-again').addEventListener('click', goHome);
}

/* ── install banner ─────────────────────────────────────── */
function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const banner = $('#install-banner');
    banner.classList.remove('hidden');
    $('#btn-install').addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
      banner.classList.add('hidden');
    });
  });
  $('#btn-install-close').addEventListener('click', () => $('#install-banner').classList.add('hidden'));
}

/* ── service worker ────────────────────────────────────── */
function registerServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
}

/* ── boot ─────────────────────────────────────────────── */
function boot() {
  buildHome();
  buildModelOptions();
  initInstall();
  registerServiceWorker();

  // logo → home
  $('#logo-home').addEventListener('click', (e) => { e.preventDefault(); goHome(); });

  // top bar install button (works even without beforeinstallprompt)
  $('#btn-top-install').addEventListener('click', () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { deferredPrompt.userChoice.then(() => { deferredPrompt = null; }); } catch (e) {}
      deferredPrompt = null;
      return;
    }
    toast('ব্রাউজার থেকে বাতিলে “Add to Home Screen” / “আইটেম যুক্ত করুন” করুন');
  });

  // hero CTA
  $('#btn-hero-start').addEventListener('click', () => { showScreen('screen-form'); });
  $('#btn-how').addEventListener('click', () => {
    showScreen('screen-home');
    setTimeout(() => {
      const el = $('#how-it-works');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  });
  $('#btn-form-back').addEventListener('click', goHome);
  $('#btn-scan-start').addEventListener('click', () => {
    const year = $('#input-year').value ? Number($('#input-year').value) : null;
    if (year && (year < 2000 || year > new Date().getFullYear())) {
      toast('সঠিক বছর দিন (2000–২০২৬)');
      return;
    }
    runScan();
  });
  $('#btn-camera-permission').addEventListener('click', async () => {
    const btn = $('#btn-camera-permission');
    btn.disabled = true; btn.textContent = 'ক্যামেরা পারমিশন চাপছি…';
    const info = await Detect.getCameraWithLabels();
    if (info && info.count) {
      ctxCamera = info;
      let msg = `ক্যামেরা লেবেল পাওয়া গেল (${info.count}টি)`;
      btn.textContent = '✅ ' + msg;
      toast(msg);
    } else {
      btn.textContent = '⚠️ পারমিশন দেওয়া হয়নি — লেবেল ছাড়া চলবে';
      toast('পারমিশন দেওয়া হয়নি — লেবেল ছাড়া চলবে');
    }
    setTimeout(() => { btn.disabled = false; }, 3000);
  });
}

let ctxCamera = null;

document.addEventListener('DOMContentLoaded', boot);
