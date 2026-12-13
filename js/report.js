/* ──────────────────────────────────────────────────────────
   Mobile Doctor — health / price / risk estimation engine
   ────────────────────────────────────────────────────────── */
import {
  CATALOG, GAMES, BEST_FOR, DEVICE_TYPES, CONDITION_LABELS, VERDICTS,
} from './data.js';

const CURRENT_YEAR = new Date().getFullYear();
const FALLBACK_TIER_PRICE = { flagship: 1000, mid: 500, entry: 200, low: 150 };
const PC_TIER_PRICE = { flagship: 1400, mid: 650, entry: 380, low: 280 };
const BDT_RATE = 118; // approximate USD→BDT (labelled as approx)

export function findCatalog(modelId) {
  if (!modelId || modelId === 'other') return null;
  return CATALOG.find((d) => d.id === modelId) || null;
}

export function isPhoneType(type) {
  return type === 'iphone' || type === 'android' || type === 'ipad';
}

/* ── Performance tier from benchmark + cores ─────────────── */
export function performanceTier(ctx, device) {
  // 1) catalog match — trust the catalog (it is the best signal we have)
  if (device && device.tier) return device.tier;
  // 2) unknown model — classify from honest hardware signals
  const ms = ctx.bench && ctx.bench.median ? ctx.bench.median : 0;
  const ram = ctx.ram || 0;
  const cores = ctx.cores || 0;
  const gpu = (ctx.gpu && ctx.gpu.renderer ? ctx.gpu.renderer : '').toLowerCase();
  // integrated/low-end GPU recognition
  const integrated = /uhd|iris|hd graphics|unified/i.test(gpu)
    || /mobile|uli|uli\s/i.test(gpu)
    || /adreno|mali/i.test(gpu)
    || (/intel/i.test(gpu) && !/nvidia|geforce|rtx|pro|rx/i.test(gpu));

  // phones/tablets: be moderate-optimistic (mid) for ≥ 8GB + ≥ 8 cores
  if (isPhoneType(ctx.type)) {
    if (ram >= 8 && cores >= 8) return 'mid';
    if (ram >= 6) return 'entry';
    return 'low';
  }

  // desktops / laptops:
  if (integrated && ram > 0 && ram <= 8) return 'entry';   // iGPU + ≤8GB = entry, not flagship
  const flagship = ms > 0 && ms <= 150 && cores >= 8 && ram >= 12 && !integrated;
  const mid = ram >= 10 && cores >= 8;
  const entry = ram >= 4 && cores >= 4;
  if (flagship) return 'flagship';
  if (mid) return 'mid';
  if (entry) return 'entry';
  return 'low';
}

export function performanceScore(tier) {
  return { flagship: 92, mid: 78, entry: 62, low: 48 }[tier] || 55;
}

export function performanceLabel(tier) {
  return {
    flagship: 'অতি-উচ্চ শক্তি (Flagship)',
    mid: 'মাঝারি শক্তি (Mid-range)',
    entry: 'হালকা (Entry)',
    low: 'খুব হালকা (Low)',
  }[tier] || 'অনিশ্চিত';
}

/* ── Health score ────────────────────────────────────────── */
export function healthScore(ctx) {
  const tier = performanceTier(ctx, ctx.device);
  const ram = ctx.ram;
  const ramScore = ram == null ? 60 : ram >= 8 ? 92 : ram >= 6 ? 80 : ram >= 4 ? 68 : 50;

  const screenFps = ctx.screen && ctx.screen.refresh ? ctx.screen.refresh : 0;
  const screenScore = screenFps >= 120 ? 95 : screenFps >= 90 ? 88 : screenFps >= 60 ? 78 : screenFps >= 45 ? 60 : 45;

  const camSupported = ctx.camera && ctx.camera.supported;
  const camCount = ctx.camera ? ctx.camera.count : 0;
  const camScore = !camSupported ? 60 : camCount >= 2 ? 85 : camCount === 1 ? 70 : 40;

  const bat = ctx.battery;
  const batScore = !bat ? 60 : Math.min(92, (bat.level >= 80 ? 88 : bat.level >= 50 ? 75 : bat.level >= 25 ? 55 : 35) + (bat.charging ? 5 : 0));

  const st = ctx.storage;
  const stScore = !st ? 60 : st.quotaMB >= 60000 ? 88 : st.quotaMB >= 30000 ? 78 : st.quotaMB >= 10000 ? 68 : 55;

  const net = ctx.network;
  const netScore = !net ? 60 : net.downlink == null ? 65 : net.downlink >= 10 ? 88 : net.downlink >= 5 ? 80 : net.downlink >= 2 ? 70 : 60;

  const age = ctx.ageYears;
  const ageScore = age == null ? 60 : age <= 1 ? 95 : age <= 2 ? 88 : age <= 3 ? 82 : age <= 4 ? 72 : age <= 5 ? 62 : age <= 6 ? 52 : 42;

  const condMap = { new: 95, 'like-new': 88, good: 82, fair: 68, damaged: 45 };
  const condScore = condMap[ctx.condition] || 65;

  const perfScore = performanceScore(tier);

  const total = Math.round(
    perfScore * 0.22 +
    ramScore * 0.12 +
    batScore * 0.12 +
    screenScore * 0.10 +
    camScore * 0.07 +
    stScore * 0.07 +
    netScore * 0.06 +
    ageScore * 0.12 +
    condScore * 0.10
  );

  const verdict = VERDICTS.find((v) => total >= v.min) || VERDICTS[VERDICTS.length - 1];

  return {
    total, verdict,
    breakdown: {
      perf: { score: perfScore, label: 'CPU/GPU পারফরম্যান্স', tier },
      ram: { score: ramScore, label: 'স্মৃতি (RAM)' },
      screen: { score: screenScore, label: 'স্ক্রিন' },
      camera: { score: camScore, label: 'ক্যামেরা' },
      battery: { score: batScore, label: 'ব্যাটারি' },
      storage: { score: stScore, label: 'স্টোরেজ' },
      network: { score: netScore, label: 'নেটওয়ার্ক' },
      age: { score: ageScore, label: 'ডিভাইস বয়স' },
      condition: { score: condScore, label: 'পরিস্থিতি' },
    },
  };
}

/* ── Age & oldness ───────────────────────────────────────── */
export function computeAge(ctx) {
  const launchYear = ctx.device ? ctx.device.year : null;
  const purchaseYear = ctx.purchaseYear && ctx.purchaseYear >= 2000 && ctx.purchaseYear <= CURRENT_YEAR
    ? ctx.purchaseYear : null;
  const refYear = purchaseYear || launchYear;
  if (!refYear) return { years: null, isOld: false, isVeryOld: false, label: 'অজানা', refYear: null, usedYear: null };
  const years = Math.max(0, CURRENT_YEAR - refYear);
  const days = Math.round(years * 365.25);
  const isOld = years >= 5;
  const isVeryOld = years >= 7;
  const label = years <= 2 ? 'নতুন/নতুন-ই' : years <= 4 ? 'মাঝারি — মাঝারি বয়স' : isOld ? (isVeryOld ? 'জীর্ণ — খুব পুরনো' : 'পুরনো') : 'নতুন/নতুন-ই';
  return { years, days, isOld, isVeryOld, label, refYear, usedYear: purchaseYear };
}

/* ── Price estimate ──────────────────────────────────────── */
export function priceEstimate(ctx) {
  const dev = ctx.device;
  const tier = performanceTier(ctx, dev);
  // prefer catalog type over UA when a catalog model is chosen
  const isPhone = dev ? isPhoneType(dev.type) : isPhoneType(ctx.type);
  let launchUSD;
  if (dev) launchUSD = dev.priceUSD;
  else launchUSD = isPhone ? FALLBACK_TIER_PRICE[tier] || 500 : PC_TIER_PRICE[tier] || 700;

  const ageYears = ctx.ageYears != null ? ctx.ageYears : (dev ? Math.max(0, CURRENT_YEAR - dev.year) : 2);
  const depTable = [1.0, 0.82, 0.68, 0.57, 0.47, 0.40, 0.34, 0.30, 0.28, 0.26];
  const dep = depTable[Math.min(ageYears, depTable.length - 1)];

  const condMap = { new: 1.0, 'like-new': 0.90, good: 0.78, fair: 0.62, damaged: 0.42 };
  const condMult = condMap[ctx.condition] || 0.78;

  // refurbished caps the value
  const refurbMult = ctx.refurbished === true ? 0.78 : 1.0;

  const usd = Math.round((launchUSD * dep * condMult * refurbMult) / 10) * 10;
  const bdt = Math.round((usd * BDT_RATE) / 100) * 100;
  const low = Math.round((usd * 0.85) / 10) * 10;
  const high = Math.round((usd * 1.15) / 10) * 10;
  const lowBdt = Math.round((low * BDT_RATE) / 100) * 100;
  const highBdt = Math.round((high * BDT_RATE) / 100) * 100;

  return {
    usd, bdt, low, high, lowBdt, highBdt, isPhone, catalogKnown: !!dev,
    dep, tierNote: dev ? 'ক্যাটালগ মডেল অনুযায়ী' : 'অনুমান (ক্যাটালগে নেই)',
  };
}

/* ── Fake / refurbished / replaced risk ──────────────────── */
export function riskScore(ctx) {
  const parts = [];
  let score = 0;

  const age = ctx.ageYears;
  const refurb = ctx.refurbished;
  const replaced = ctx.replaced;
  const warranty = ctx.warranty; // 'yes' | 'no' | 'unknown' | null
  const imei = ctx.imei ? String(ctx.imei).trim() : '';

  if (refurb === true) { score += 26; parts.push('রিফাইন্ড মার্কিং দেওয়া আছে'); }
  else if (refurb === false && age != null && age >= 4) { score += 8; parts.push('নতুন বলে দেওয়া কিন্তু বয়স বেশি'); }

  if (replaced === true) { score += 34; parts.push('অংশ বদলানো আছে (পর্দায়/ক্যামেরা/ব্যাটারি)'); }
  else if (replaced === null && age != null && age >= 3) { score += 14; parts.push('বয়স বেশি — পার্ট চেঞ্জ হতে পারে'); }

  if (warranty === 'unknown' && age != null && age >= 3) { score += 10; parts.push('ওয়ার্নটি/সমস্যা স্ট্যাটাস অজানা'); }
  if (warranty === 'no') { score += 8; parts.push('ওয়ার্নটি নেই'); }

  if (imei) {
    // can't verify via browser — note as needs-check
    score += 0;
    parts.push('IMEI দেওয়া আছে — সরকারি যাচাই করা প্রয়োজন');
  } else if (age != null && age >= 4) { score += 12; parts.push('IMEI/সিরিয়াল নেই — যাচাই করা কঠিন'); }

  if (ctx.condition === 'damaged') { score += 14; parts.push('শারীরিক ক্ষতি/চিটি আছে'); }

  score = Math.min(100, score);

  let band = 'low', bandLabel = 'কমসন্দেহ';
  if (score >= 50) { band = 'high'; bandLabel = 'উচ্চসন্দেহ'; }
  else if (score >= 25) { band = 'mid'; bandLabel = 'মাঝারিসন্দেহ'; }

  return { score, band, bandLabel, parts };
}

/* ── Games & best-for ────────────────────────────────────── */
export function gamesFor(ctx) {
  const tier = performanceTier(ctx, ctx.device);
  const isPC = !(ctx.device ? isPhoneType(ctx.device.type) : isPhoneType(ctx.type));
  const list = (GAMES[isPC ? 'pc' : 'phone'][tier] || GAMES[isPC ? 'pc' : 'phone'].mid).slice(0, 6);
  return { tier, list, isPC, catalogKnown: !!ctx.device };
}

export function bestFor(ctx) {
  const tier = performanceTier(ctx, ctx.device);
  return { tier, chips: BEST_FOR[tier] || BEST_FOR.mid };
}

/* ── Component verification rows ─────────────────────────── */
export function verificationRows(ctx) {
  const rows = [];
  const isPC = !isPhoneType(ctx.type);
  const row = (ico, name, note, tag) => rows.push({ ico, name, note, tag });

  row('✓', 'মডেল ও অপারেটিং সিস্টেম', `${ctx.typeLabel || ctx.type} — ${ctx.uaName || ''}`, 'yes');
  row('✓', 'স্ক্রিন রেজোলিউশন ও DPR', `${ctx.screen.width}×${ctx.screen.height} @${ctx.screen.dpr}x`, 'yes');
  row('◐', 'স্ক্রিন রিফ্রেশ রেট', ctx.screen.refresh ? `আনুমানিক ~${ctx.screen.refresh}Hz` : 'পরিমাপ করা যায়নি (tab hidden?)', 'partial');
  row('◐', 'CPU/পারফরম্যান্স (বেঞ্চমার্ক)', ctx.bench?.median ? `JS বেঞ্চমার্ক: ~${Math.round(ctx.bench.median)}ms` : 'বেঞ্চমার্ক চালানো যায়নি', 'partial');
  row('◐', 'RAM (deviceMemory)', ctx.ram ? `~${ctx.ram} GB (ব্রাউজার সীমা)` : 'এই ব্রাউজারে পড়া যায়নি', 'partial');
  if (ctx.gpu) row('◐', 'GPU', ctx.gpu.renderer || 'রিপোর্ট করা নেই', 'partial');
  row('◐', 'ক্যামেরা (প্রাপ্যতা)', ctx.camera?.supported ? `${ctx.camera.count}টি ক্যামেরা` : 'ক্যামেরার অ্যাক্সেস পাওয়া যায়নি', 'partial');
  row('✓', 'ব্যাটারি স্তর/চার্জ', ctx.battery ? `${ctx.battery.level}%${ctx.battery.charging ? ' (চার্জিং)' : ''}` : 'এই ব্রাউজারে না', ctx.battery ? 'yes' : 'partial');
  row('◐', 'স্টোরেজ কোটা', ctx.storage ? `${ctx.storage.quotaMB}MB কোটা / ${ctx.storage.usageMB}MB used` : 'সাপোর্ট নেই', 'partial');
  row('✓', 'নেটওয়ার্ক', ctx.network ? `${ctx.network.effectiveType || '—'}${ctx.network.downlink ? ` · ${ctx.network.downlink} Mbps` : ''}` : 'এই ব্রাউজারে না', ctx.network ? 'yes' : 'partial');
  row('✗', 'IMEI/সিরিয়াল/ওয়ার্নটি', 'শারীরিক বা সরকারি যাচাই প্রয়োজন', 'no');
  row('✗', 'ব্যাটারি স্বাস্থ্য % / জ্বলা ক্ষতি', 'শারীরিক বা ব্যাটারি সংরক্ষিত দরকার', 'no');
  row('✗', 'ক্যামেরা ফিজিক্যাল স্পেক / MP', 'শুধু ক্যামেরা আছে কিনা জানা যায়', 'no');
  row('✗', 'স্পিকার/মাইক/পোর্ট/SIM', 'ব্রাউজারে পড়া যায় না', 'no');
  row('✗', 'অফিস/সিল/প্যাকেজিং — ব্র্যান্ড নতুন', 'প্রাতিষ্ঠানিক যাচাই দরকার', 'no');
  return rows;
}

/* ── Honestly: keep in-browser privacy note ──────────────── */
export function privacyNote() {
  return 'এই অ্যাপ কোনো সার্ভারে ডেটা পাঠায় না — IMEI/সিরিয়াল মতো ব্যক্তিগত তথ্য কখনও বাইরে যায় না; শুধু ব্রাউজার মেমরিতে থাকে।';
}

/* ── Full report builder ─────────────────────────────────── */
export function buildReport(ctx) {
  const age = computeAge(ctx);
  ctx.ageYears = age.years != null ? age.years : null;
  const health = healthScore(ctx);
  const price = priceEstimate(ctx);
  const risk = riskScore(ctx);
  const games = gamesFor(ctx);
  const best = bestFor(ctx);
  const isPhone = isPhoneType(ctx.type);
  const verification = verificationRows(ctx);

  return {
    ctx, age, health, price, risk, games, best, isPhone, verification,
    deviceLabel: ctx.device ? ctx.device.name : 'অজানা মডেল',
    typeLabel: DEVICE_TYPES[ctx.type] || ctx.type,
    conditionLabel: CONDITION_LABELS[ctx.condition] || ctx.condition || 'অজানা',
  };
}

export function reportText(report) {
  const lines = [];
  lines.push('মোবাইল ডক্টর — ডিভাইস স্বাস্থ্য রিপোর্ট');
  lines.push('='.repeat(46));
  lines.push(`ডিভাইস: ${report.deviceLabel}`);
  lines.push(`ধরন: ${report.typeLabel}`);
  lines.push(`স্বাস্থ্য স্কোর: ${report.health.total}/100 — ${report.health.verdict.label}`);
  lines.push(`বয়স: ${report.age.years != null ? report.age.years + ' বছর' : 'অজানা'} (${report.age.label})`);
  lines.push(`আনুমানিক মূল্য: $${report.price.usd} / ৳${report.price.bdt} (${report.price.low}–${report.price.high} USD)`);
  lines.push(`পারফরম্যান্স: ${performanceLabel(report.games.tier)}`);
  lines.push(`সন্দেহ স্তর: ${report.risk.score}/100 — ${report.risk.bandLabel}`);
  lines.push('');
  lines.push('স্পেসিফিকেশন —');
  lines.push(`স্ক্রিন: ${report.ctx.screen.width}×${report.ctx.screen.height} @${report.ctx.screen.dpr}x${report.ctx.screen.refresh ? ' ~' + report.ctx.screen.refresh + 'Hz' : ''}`);
  lines.push(`CPU: ${report.ctx.cores} কর্ন (ন্যাটিভ)`);
  lines.push(`RAM: ${report.ctx.ram ? '~' + report.ctx.ram + ' GB' : 'অজানা'}`);
  lines.push(`GPU: ${report.ctx.gpu ? report.ctx.gpu.renderer : 'অজানা'}`);
  lines.push(`ক্যামেরা: ${report.ctx.camera ? report.ctx.camera.count + 'টি' : 'অজানা'}`);
  lines.push(`ব্যাটারি: ${report.ctx.battery ? report.ctx.battery.level + '%' : 'অজানা'}`);
  lines.push(`নেটওয়ার্ক: ${report.ctx.network ? report.ctx.network.effectiveType + (report.ctx.network.downlink ? ' ' + report.ctx.network.downlink + ' Mbps' : '') : 'অজানা'}`);
  lines.push('');
  lines.push('এই একটি ব্রাউজার-ভিত্তিক আনুমানিক রিপোর্ট। শারীরিক যাচাই প্রয়োজন।');
  return lines.join('\n');
}

/* ── Presentation helpers for the new report design ──────── */

/** Short health band used by the score pill: good | mid | bad. */
export function healthBand(total) {
  if (total >= 78) return 'good';
  if (total >= 55) return 'mid';
  return 'bad';
}

export function healthBandLabel(total) {
  return { good: 'ভালো', mid: 'মোটামুটি', bad: 'দুর্বল' }[healthBand(total)];
}

/** One-line summary shown under the score. */
export function healthSummary(report) {
  const band = healthBand(report.health.total);
  const parts = [];
  if (band === 'good') parts.push('ফোনটি এখন ভালো অবস্থায় আছে।');
  else if (band === 'mid') parts.push('চলবে, তবে কেনার আগে ভালো করে দেখে নিন।');
  else parts.push('দুর্বল দিক বেশি — সাবধানে সিদ্ধান্ত নিন।');

  const bat = report.ctx.battery;
  if (bat && bat.level <= 30 && !bat.charging) parts.push('চার্জ কম, ব্যাটারি ভালো করে দেখুন।');
  if (report.risk.score >= 25) parts.push('সন্দেহের কারণগুলো একবার নিজে যাচাই করুন।');
  return parts.join(' ');
}

/**
 * Game setting strength 1–3 for the little bar chart.
 * Derived from the catalog note (Ultra/Max/High → 3, Medium/HD → 2, Low → 1).
 */
export function settingLevel(note) {
  const n = String(note || '').toLowerCase();
  if (/max|ultra|সর্বোচ্চ|high|hdr/.test(n)) return 3;
  if (/medium|hd|মাঝারি|ভালো|মসৃণ/.test(n)) return 2;
  return 1;
}

/** Human label for the setting strength (matches the design's copy). */
export function settingLabel(note) {
  return { 3: 'হাই সেটিংস', 2: 'মিড সেটিংস', 1: 'লো সেটিংস' }[settingLevel(note)];
}

/** Map report verification rows to the compact design table rows. */
export function reportTableRows(report) {
  const c = report.ctx;
  const rows = [];
  const tag = (t) => t; // 'measured' | 'estimated' | 'todo'
  const bn = (v) => String(v).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

  if (c.screen) {
    rows.push({
      name: 'স্ক্রিন',
      value: `${bn(c.screen.width)}×${bn(c.screen.height)}${c.screen.refresh ? `, ${bn(c.screen.refresh)}Hz` : ''}`,
      tag: tag('measured'),
    });
  }
  rows.push({ name: 'প্রসেসর', value: `${bn(c.cores || 0)} কোর${c.bench && c.bench.median ? `, ${bn(Math.round(c.bench.median))} ms` : ''}`, tag: tag('estimated') });
  rows.push({ name: 'RAM', value: c.ram ? `প্রায় ${bn(c.ram)} GB` : 'ব্রাউজারে পড়া যায়নি', tag: c.ram ? tag('measured') : tag('todo') });
  rows.push({ name: 'গ্রাফিক্স', value: c.gpu && c.gpu.available ? shortGpu(c.gpu.renderer) : 'অজানা', tag: tag('estimated') });
  rows.push({ name: 'ক্যামেরা', value: c.camera && c.camera.count ? `${bn(c.camera.count)}টি` : 'অনুমতি ছাড়া জানা যায়নি', tag: c.camera && c.camera.count ? tag('measured') : tag('todo') });
  rows.push({ name: 'ব্যাটারি', value: c.battery ? `${bn(c.battery.level)}%${c.battery.charging ? ', চার্জিং' : ''}` : 'এই ব্রাউজারে জানা যায়নি', tag: c.battery ? tag('measured') : tag('todo') });
  rows.push({ name: 'নেটওয়ার্ক', value: c.network ? String(c.network.effectiveType || '—').toUpperCase() : 'অজানা', tag: c.network ? tag('measured') : tag('todo') });
  rows.push({ name: 'স্টোরেজ', value: c.storage && c.storage.quotaMB ? `${bn(c.storage.quotaMB)} MB কোটা` : 'সেটিংসে গিয়ে দেখুন', tag: c.storage && c.storage.quotaMB ? tag('measured') : tag('todo') });
  rows.push({ name: 'IMEI', value: c.imei ? 'দেওয়া হয়েছে — নিজে যাচাই করুন' : 'দেওয়া হয়নি', tag: tag('todo') });
  return rows;
}

function shortGpu(renderer) {
  const r = String(renderer || '').replace(/ANGLE\s*\(/i, '').replace(/\)$/, '').trim();
  return r.length > 34 ? r.slice(0, 33) + '…' : r;
}

/** The “check it yourself” prescription list (fixed, private, offline). */
export const SELF_CHECKS = [
  ['IMEI বৈধ কি না দেখুন', '*#06# চেপে IMEI দেখুন। SMS-এ KYD লিখে, ফাঁকা দিয়ে IMEI লিখুন, পাঠান 16002 নম্বরে।'],
  ['ব্যাটারি পরীক্ষা করুন', '৩০ মিনিট ভিডিও চালান। চার্জ খুব দ্রুত কমলে বা ফোন বেশি গরম হলে সাবধান।'],
  ['পর্দায় দাগ খুঁজুন', 'পুরো সাদা আর পুরো কালো ছবি খুলে কোণাগুলো ভালো করে দেখুন।'],
  ['ক্যামেরা, স্পিকার আর মাইক', 'ছবি তুলুন, তারপর ভয়েস রেকর্ড করে শুনুন।'],
  ['চার্জিং পোর্ট আর সিম', 'চার্জার লাগিয়ে হালকা নাড়ুন। সিম ঢুকিয়ে একটা কল করুন।'],
];
