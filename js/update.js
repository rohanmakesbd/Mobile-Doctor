/* =====================================================
   মোবাইল ডক্টর — update screen (the real one)
   Goal: when a new build is published, the app itself notices,
   shows an update page on launch, and one tap installs it.
     • APK (Capacitor) → native ApkUpdater plugin: download →
       system installer (with progress, retry, cancel, retry-later).
       No "copy the link and go download from GitHub" dance.
     • PWA/browser    → service-worker swap + reload in place.
   ===================================================== */
import {
  fetchLatestRelease, getCurrentRelease, isNewer, isNative, nativePlugin,
  RELEASES_PAGE, PLAY_STORE_ID, updateChannel, stableApkUrl,
} from './update-core.js';

const DISMISS_KEY = 'mobile-doctor-update-dismissed';

let latest = null;        // newest release (or null)
let current = null;       // installed/deployed release
let updateAvailable = false;
let busy = false;
let listenersBound = false;

const $ = (s, el = document) => el.querySelector(s);

function tpl(id) { return document.getElementById(id); }

/* ── tiny in-memory model, exposed for tests and the UI ── */
function publishModel() {
  try {
    window.__mdUpdate = { latest, current, isNative: isNative(), plugin: !!nativePlugin('ApkUpdater') };
  } catch (e) { /* non-window env */ }
}

/* ── small helpers ─────────────────────────────────────── */
function fmtSize(bytes) {
  if (!bytes) return '';
  const mb = bytes / 1048576;
  return `${mb.toFixed(1).replace('.', '.')} MB`;
}

function fmtDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) { return ''; }
}

function toast(msg, ms = 3000) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

function dismissed(code) {
  try { return sessionStorage.getItem(DISMISS_KEY) === String(code); } catch (e) { return false; }
}
function dismiss(code) {
  try { sessionStorage.setItem(DISMISS_KEY, String(code)); } catch (e) { /* private mode */ }
}

/* ── screen plumbing ───────────────────────────────────── */
function showUpdateScreen() {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.toggle('hidden', s.id !== 'screen-update');
  });
  window.scrollTo({ top: 0 });
}

function closeUpdateScreen() {
  const input = document.getElementById('screen-update-return');
  const target = (input && input.value) || 'screen-home';
  const el = document.getElementById(target);
  const safe = el && target !== 'screen-update' && !el.classList.contains('always-hidden')
    ? el
    : document.getElementById('screen-home');
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  safe.classList.remove('hidden');
  window.scrollTo({ top: 0 });
}

/** Reflect the feed in the update screen (badges, notes, size). */
function paint() {
  if (!latest) return;
  const set = (id, text) => { const el = tpl(id); if (el) el.textContent = text; };
  set('update-current-version', current ? current.versionName : '—');
  set('update-next-version', latest.versionName);
  set('update-date', fmtDate(latest.publishedAt));
  set('update-size', fmtSize(latest.apkSize));

  const notes = (latest.notes || '').trim();
  const notesEl = tpl('update-notes');
  if (notesEl) {
    const lines = (notes || 'নতুন সংস্করণে উন্নয়ন ও বাগ ফিক্স রয়েছে।')
      .split('\n')
      .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 8);
    notesEl.innerHTML = lines.map((line) => (
      '<li><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#0B6E69" '
      + 'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span></span></li>'
    )).join('');
    // text goes in via textContent so release notes can never inject markup
    notesEl.querySelectorAll('li > span').forEach((span, i) => { span.textContent = lines[i]; });
  }

  const native = isNative();
  const channel = updateChannel();
  const btn = tpl('btn-update-install');
  const hint = tpl('update-hint');
  if (btn) {
    if (!native) {
      btn.textContent = '🔄 এখনই আপডেট করুন';
      btn.dataset.action = 'pwa';
    } else if (channel === 'play') {
      btn.textContent = '▶ Play স্টোর থেকে আপডেট করুন';
      btn.dataset.action = 'play';
    } else {
      btn.textContent = '⬇ আপডেট ইনস্টল করুন';
      btn.dataset.action = 'apk';
    }
    btn.disabled = false;
  }
  if (hint) {
    if (!native) {
      hint.textContent = 'আপডেট অ্যাপের ভেতরেই হয়ে যাবে — কিছু ডাউনলোড করতে হবে না।';
    } else if (channel === 'play') {
      hint.textContent = 'Play স্টোর থেকে আপডেট হবে — অ্যাপ বন্ধ করে নতুন করে ডাউনলোড করতে হবে না।';
    } else {
      hint.textContent = latest.apkUrl
        ? 'এক ট্যাপে APK ডাউনলোড হবে, তারপর Android-এর ইনস্টলার নিজে খুলবে।'
        : 'এই রিলিজে APK নেই — GitHub রিলিজ পেজ খুলুন।';
    }
  }
  showProgress(0, '');
}

function setCancelVisible(on) {
  const c = tpl('btn-update-cancel');
  if (c) c.classList.toggle('hidden', !on);
}

function showProgress(percent, label) {
  const wrap = tpl('update-progress');
  const bar = tpl('update-progress-bar');
  const lbl = tpl('update-progress-label');
  if (!wrap) return;
  if (percent <= 0 && !label) {
    wrap.classList.add('hidden');
    setCancelVisible(false);
    return;
  }
  wrap.classList.remove('hidden');
  if (bar) bar.style.width = `${Math.max(2, Math.min(100, percent))}%`;
  if (lbl) lbl.textContent = label || `${percent}%`;
}

/* ── update actions ────────────────────────────────────── */
async function performPwaUpdate() {
  if (!latest) { toast('আপডেটের তথ্য পাওয়া যায়নি — ইন্টারনেট চেক করুন'); return; }
  busy = true;
  showProgress(35, 'নতুন সংস্করণ প্রস্তুত হচ্ছে…');
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update().catch(() => {});
        if (reg.waiting) {
          showProgress(75, 'নতুন ফাইল সক্রিয় হচ্ছে…');
          // Listen first: skipWaiting can take over synchronously.
          let done = false;
          const reloadOnce = () => {
            if (done) return;
            done = true;
            window.location.reload();
          };
          navigator.serviceWorker.addEventListener('controllerchange', reloadOnce, { once: true });
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          setTimeout(reloadOnce, 2500);
          return;
        }
      }
    }
    showProgress(100, 'রিলোড হচ্ছে…');
    window.location.reload();
  } catch (e) {
    showProgress(0, '');
    toast('আপডেট করা যায়নি — ইন্টারনেট চেক করুন');
    busy = false;
  }
}

async function performApkUpdate() {
  if (!latest) { toast('আপডেটের তথ্য পাওয়া যায়নি — ইন্টারনেট চেক করুন'); return; }
  const plugin = nativePlugin('ApkUpdater');
  if (!plugin) {
    window.open(latest.apkUrl || RELEASES_PAGE, '_blank');
    return;
  }
  // Prefer an asset from the official repository; otherwise fall back to the
  // stable /releases/latest/download/ URL (never an arbitrary third-party link).
  const url = isOfficialAsset(latest.apkUrl) ? latest.apkUrl : stableApkUrl();
  busy = true;
  const btn = tpl('btn-update-install');
  if (btn) { btn.disabled = true; btn.textContent = '⬇ ডাউনলোড হচ্ছে…'; }
  showProgress(2, 'ডাউনলোড শুরু হচ্ছে…');
  setCancelVisible(true);

  try {
    const info = await plugin.getInfo();
    // Already downloaded a previous attempt → no need to fetch 4 MB again.
    if (info && info.downloaded && info.pendingVersion === latest.versionName) {
      showProgress(100, 'ডাউনলোড আগেই হয়ে গেছে — ইনস্টলার খোলা হচ্ছে…');
      await launchInstaller(plugin);
      return;
    }
    if (info && info.canInstall === false) {
      // Android needs a one-time "allow installs from this app" grant.
      showProgress(0, '');
      const card = tpl('update-permission-note');
      if (card) card.classList.remove('hidden');
      if (btn) {
        btn.disabled = false;
        btn.textContent = '⚙️ ইনস্টল অনুমতি দিন';
        btn.dataset.action = 'permission';
      }
      busy = false;
      return;
    }
    await plugin.download({ url, version: latest.versionName });
    pollProgress(plugin);
  } catch (e) {
    busy = false;
    showProgress(0, '');
    if (btn) { btn.disabled = false; btn.textContent = '⬇ আবার চেষ্টা করুন'; }
    toast('ডাউনলোড শুরু করা যায়নি');
  }
}

let pollTimer = null;

function pollProgress(plugin) {
  if (pollTimer) clearInterval(pollTimer);
  let last = 0;
  pollTimer = setInterval(async () => {
    try {
      const p = await plugin.getProgress();
      if (!p) return;
      if (p.total > 0) {
        last = p.percent || last;
        showProgress(last, `ডাউনলোড হচ্ছে… ${last}%`);
      } else if (p.active) {
        last = Math.min(95, last + 3);
        showProgress(last, 'ডাউনলোড হচ্ছে…');
      }
      if (p.completed) {
        clearInterval(pollTimer); pollTimer = null;
        showProgress(100, 'ইনস্টলার খোলা হচ্ছে…');
        await launchInstaller(plugin);
      } else if (p.failed) {
        clearInterval(pollTimer); pollTimer = null;
        showProgress(0, '');
        busy = false;
        const btn = tpl('btn-update-install');
        if (btn) { btn.disabled = false; btn.textContent = '⬇ আবার চেষ্টা করুন'; }
        toast('ডাউনলোড ব্যর্থ — আবার চেষ্টা করুন');
      }
    } catch (e) { /* keep polling */ }
  }, 700);
}

async function launchInstaller(plugin) {
  try {
    const res = await plugin.install({ version: latest.versionName });
    if (res && res.needsPermission) {
      showProgress(0, '');
      const note = tpl('update-permission-note');
      if (note) note.classList.remove('hidden');
      const btn = tpl('btn-update-install');
      if (btn) { btn.disabled = false; btn.textContent = '⚙️ ইনস্টল অনুমতি দিন'; btn.dataset.action = 'permission'; }
      return;
    }
    showProgress(100, 'ইনস্টলার খোলা হয়েছে — “Install” চাপুন');
    const btn = tpl('btn-update-install');
    if (btn) btn.textContent = '✅ ইনস্টলার খোলা হয়েছে';
    // Once the user installs, Android updates the app in place. If they cancel,
    // the card stays available for another try next launch.
    busy = false;
  } catch (e) {
    showProgress(0, '');
    busy = false;
    const btn = tpl('btn-update-install');
    if (btn) { btn.disabled = false; btn.textContent = '⬇ আবার চেষ্টা করুন'; }
    toast('ইনস্টলার খোলা যায়নি');
  }
}

function isOfficialAsset(url) {
  try {
    const u = new URL(url);
    return /^https:$/.test(u.protocol)
      && u.hostname === 'github.com'
      && u.pathname.startsWith('/rohanmakesbd/Mobile-Doctor/releases/');
  } catch (e) { return false; }
}

function openPlayListing() {
  const market = `market://details?id=${encodeURIComponent(PLAY_STORE_ID)}`;
  const web = `https://play.google.com/store/apps/details?id=${encodeURIComponent(PLAY_STORE_ID)}`;
  // NativePlugin-free: try the Play app first, fall back to the web listing.
  const win = window.open(market, '_blank');
  setTimeout(() => {
    if (!win || win.closed) window.open(web, '_blank');
  }, 700);
}

async function openInstallPermission() {
  const plugin = nativePlugin('ApkUpdater');
  if (!plugin || !plugin.openInstallSettings) {
    toast('Android সেটিংস → বিশেষ অনুমতি → ইনস্টল করুন');
    return;
  }
  try {
    await plugin.openInstallSettings();
    toast('“এই সোর্স থেকে অনুমতি দিন” চালু করে ফিরে আসুন');
  } catch (e) {
    toast('সেটিংস খোলা যায়নি');
  }
}

/* ── bindings ──────────────────────────────────────────── */
function bindOnce() {
  if (listenersBound) return;
  listenersBound = true;

  const btn = tpl('btn-update-install');
  if (btn) {
    btn.addEventListener('click', async () => {
      if (busy) return;
      const action = btn.dataset.action || (isNative() ? 'apk' : 'pwa');
      if (action === 'permission') return openInstallPermission();
      if (action === 'pwa') return performPwaUpdate();
      if (action === 'play') return openPlayListing();
      return performApkUpdate();
    });
  }

  const later = tpl('btn-update-later');
  if (later) {
    later.addEventListener('click', () => {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      busy = false;
      if (latest) dismiss(latest.versionName);
      closeUpdateScreen();
    });
  }

  const cancel = tpl('btn-update-cancel');
  if (cancel) {
    cancel.addEventListener('click', async () => {
      const plugin = nativePlugin('ApkUpdater');
      if (plugin && plugin.cancel) await plugin.cancel().catch(() => {});
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      busy = false;
      showProgress(0, '');
      if (latest) dismiss(latest.versionName);
      closeUpdateScreen();
    });
  }

  const back = tpl('btn-update-back');
  if (back) back.addEventListener('click', closeUpdateScreen);

  // Returning from Android settings → re-check the permission automatically.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const note = tpl('update-permission-note');
    if (!note || note.classList.contains('hidden')) return;
    const plugin = nativePlugin('ApkUpdater');
    if (!plugin || !plugin.getInfo) return;
    plugin.getInfo().then((info) => {
      if (info && info.canInstall) {
        note.classList.add('hidden');
        const btn = tpl('btn-update-install');
        if (btn) { btn.textContent = '⬇ আপডেট ইনস্টল করুন'; btn.dataset.action = 'apk'; btn.disabled = false; }
      }
    }).catch(() => {});
  });
}

/* ── entry points ──────────────────────────────────────── */
/**
 * Check the release feed and, if a newer build exists, open the update screen.
 * Returns { latest, current, found, shown }.
 */
export async function checkForUpdate({ silent = true, force = false } = {}) {
  const [fresh, cur] = await Promise.all([fetchLatestRelease(), getCurrentRelease()]);
  current = cur;
  publishModel();
  if (!fresh) {
    if (!silent) toast('আপডেট চেক করা যায়নি — ইন্টারনেট সংযোগ নেই বা রিলিজ পাওয়া যায়নি');
    return { latest: null, current, found: false, shown: false };
  }
  latest = fresh;
  publishModel();

  // Native installs know their real version/versionCode — trust that over the bundle.
  let newer = isNewer(latest, current);
  const plugin = nativePlugin('ApkUpdater');
  if (plugin && plugin.getInfo) {
    try {
      const info = await plugin.getInfo();
      if (info && info.versionCode) {
        newer = latest.versionCode > info.versionCode;
      }
    } catch (e) { /* fall back to version.json comparison */ }
  }

  if (!newer) {
    updateAvailable = false;
    if (!silent) toast(`আপনি সর্বশেষ সংস্করণে আছেন ✓ (${current.versionName || '—'})`);
    hideUpdateBanner();
    const bell = document.getElementById('btn-top-update');
    if (bell) bell.classList.add('hidden');
    return { latest, current, found: false, shown: false };
  }

  updateAvailable = true;
  const bell = document.getElementById('btn-top-update');
  if (bell) bell.classList.remove('hidden');

  // On launch we open the full update page; later checks only show the banner.
  const shown = force ? openUpdateScreen('screen-home') : showUpdateBanner();
  return { latest, current, found: true, shown: !!shown };
}

/** Show the small in-app banner (non-blocking). */
export function showUpdateBanner() {
  if (!latest) return false;
  if (dismissed(latest.versionName)) return false;
  // never float the banner over the full update page (that overlap was the old bug)
  const updateScreen = document.getElementById('screen-update');
  if (updateScreen && !updateScreen.classList.contains('hidden')) return false;
  const banner = tpl('update-banner');
  if (!banner) return false;
  const txt = tpl('update-banner-text');
  if (txt) {
    txt.textContent = isNative()
      ? `নতুন সংস্করণ ${latest.versionName} পাওয়া গেছে — ট্যাপ করে আপডেট করুন`
      : `অ্যাপ আপডেট ${latest.versionName} প্রস্তুত — এক ট্যাপে আপডেট করুন`;
  }
  banner.classList.remove('hidden');
  return true;
}

export function hideUpdateBanner() {
  const banner = tpl('update-banner');
  if (banner) banner.classList.add('hidden');
}

/** Open the full update screen (from the banner or the topbar 🔔 button). */
export function openUpdateScreen(returnTo = 'screen-home') {
  if (!latest) return false;
  hideUpdateBanner();
  const ret = tpl('screen-update-return');
  if (ret) ret.value = returnTo;
  paint();
  bindOnce();
  showUpdateScreen();
  return true;
}

/** Wire up the DOM and do the first check. Safe to call once at boot. */
export function initUpdateUI() {
  bindOnce();

  const bell = document.getElementById('btn-top-update');
  if (bell) {
    bell.addEventListener('click', async () => {
      bell.disabled = true;
      const r = await checkForUpdate({ silent: false });
      bell.disabled = false;
      if (r && r.found) {
        openUpdateScreen(document.querySelector('.screen:not(.hidden)')?.id || 'screen-home');
      }
    });
  }

  const openBtn = document.getElementById('update-banner-btn');
  if (openBtn) {
    openBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const active = document.querySelector('.screen:not(.hidden)')?.id || 'screen-home';
      openUpdateScreen(active);
    });
  }
  const closeBtn = document.getElementById('update-banner-dismiss');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      if (latest) dismiss(latest.versionName);
      hideUpdateBanner();
    });
  }

  // Launch check: open the update screen immediately when a new build exists.
  // (One silent retry in case the first network attempt failed on cold start.)
  checkForUpdate({ silent: true, force: true }).then((r) => {
    if (r && r.found) {
      const active = document.querySelector('.screen:not(.hidden)')?.id || 'screen-home';
      openUpdateScreen(active);
    } else if (!r || !r.latest) {
      setTimeout(() => {
        checkForUpdate({ silent: true, force: true }).then((r2) => {
          if (r2 && r2.found) openUpdateScreen(document.querySelector('.screen:not(.hidden)')?.id || 'screen-home');
        });
      }, 6000);
    }
  });

  getAppVersionLabel();

  // Coming back from the background is a natural moment to look for a new build.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate({ silent: true });
  });
}

/** Fill the footer "সংস্করণ x.y.z" label and hide PWA-only chrome in the APK. */
export async function getAppVersionLabel() {
  const el = document.getElementById('app-version-label');
  let label = '';
  const plugin = nativePlugin('ApkUpdater');
  if (plugin && plugin.getInfo) {
    try {
      const info = await plugin.getInfo();
      label = info && info.versionName ? `v${info.versionName}` : '';
    } catch (e) { /* fall through */ }
  }
  if (!label) {
    const cur = current || (await getCurrentRelease());
    label = cur && cur.versionName ? `v${cur.versionName}` : '—';
  }
  if (el) el.textContent = label;
  document.body.classList.toggle('is-native', isNative());
  return label;
}

export { isNative };
