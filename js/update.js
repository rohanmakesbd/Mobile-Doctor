/* =====================================================
   মোবাইল ডক্টর — in-app update check
   - Polls the deployed version.json on page load
   - Shows an in-app banner when a newer version exists
   - PWA: one-click auto-reload to the new version
   - APK (Capacitor WebView): banner offers a copy-link button
     (self-install of an APK is not possible — user downloads manually)
   ===================================================== */

const LAST_KNOWN_KEY = 'mobile-doctor-version';
const DISMISSED_KEY = 'mobile-doctor-dismissed';
const APP_ROOT = 'https://rohanmakesbd.github.io/Mobile-Doctor/';

function isNative() {
  try {
    return !!(window.Capacitor && (window.Capacitor.isNativePlatform?.() || window.Capacitor.getPlatform?.() === 'android' || window.Capacitor.getPlatform?.() === 'ios'));
  } catch (e) { return false; }
}

function showLocalToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function showUpdateBanner(data, actionOverride = null) {
  const banner = document.getElementById('update-banner');
  if (!banner) return;
  const dismissed = sessionStorage.getItem(DISMISSED_KEY);
  if (dismissed === data.version) return;

  const native = isNative();
  const text = document.getElementById('update-banner-text');
  if (text) {
    text.textContent = native
      ? 'নতুন সংস্করণ এসেছে — GitHub Actions থেকে নতুন APK ডাউনলোড করুন'
      : 'অ্যাপের নতুন সংস্করণ এসেছে — এখনই আপডেট করুন';
  }
  banner.dataset.url = data.apkUrl || APP_ROOT;
  banner.dataset.version = data.version;
  banner.dataset.action = actionOverride || (native ? 'copy' : 'reload');
  const btn = document.getElementById('update-banner-btn');
  if (btn) btn.dataset.action = banner.dataset.action;
  banner.classList.remove('hidden');
}

function hideUpdateBanner() {
  const banner = document.getElementById('update-banner');
  if (banner) banner.classList.add('hidden');
}

async function performUpdate(action, url) {
  if (action === 'copy') {
    try {
      await navigator.clipboard.writeText(url);
      showLocalToast('লিঙ্ক কপি হয়েছে — নতুন APK ডাউনলোড করতে GitHub খুলুন');
    } catch (e) {
      showLocalToast('লিঙ্ক: ' + url);
    }
    return;
  }
  // PWA: let the waiting service worker take over, then reload
  try {
    if (navigator.serviceWorker) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        let fired = false;
        window.addEventListener('controllerchange', function onChange() {
          if (fired) return;
          fired = true;
          window.location.reload();
        }, { once: true });
        setTimeout(() => window.location.reload(), 1500); // fallback
        return;
      }
    }
  } catch (e) { /* fall through to reload */ }
  window.location.reload();
}

async function readBundledVersion() {
  // The APK bundles its own version.json — it is the exact build the user installed.
  try {
    const res = await fetch('./version.json', { cache: 'no-store' });
    if (res.ok) {
      const built = await res.json();
      return built && built.version ? built.version : null;
    }
  } catch (e) { /* offline / not bundled */ }
  return null;
}

export async function checkForUpdate(opts = {}) {
  const { silent = false, onChange = null } = opts;
  try {
    // always poll the deployed version (absolute URL — the APK is bundled, not served)
    const res = await fetch(APP_ROOT + 'version.json', { cache: 'no-store' });
    if (!res.ok) {
      if (!silent && onChange) onChange(null, false);
      return;
    }
    const latest = await res.json();
    if (!latest || !latest.version) return;

    if (isNative()) {
      // APK: compare against the build this app was installed with
      const baseline = await readBundledVersion();
      if (baseline) {
        if (latest.version !== baseline && latest.version !== sessionStorage.getItem(DISMISSED_KEY)) {
          showUpdateBanner(latest);
          if (onChange) onChange(latest, true);
        }
        return;
      }
    }

    // PWA (browser / Add to Home Screen): localStorage-based fallback
    const stored = localStorage.getItem(LAST_KNOWN_KEY);
    if (stored && latest.version !== stored && latest.version !== sessionStorage.getItem(DISMISSED_KEY)) {
      showUpdateBanner(latest);
      if (onChange) onChange(latest, true);
      return;
    }
    // first load: record the version — do NOT nag on first sight
    localStorage.setItem(LAST_KNOWN_KEY, latest.version);
    if (onChange) onChange(latest, false);
  } catch (e) {
    if (!silent && onChange) onChange(null, false);
  }
}

export function initUpdateCheck() {
  const banner = document.getElementById('update-banner');
  if (!banner) return;

  banner.querySelector('#update-banner-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('update-banner-btn');
    await performUpdate(btn?.dataset.action || 'reload', banner.dataset.url);
  });

  banner.querySelector('#update-banner-dismiss')?.addEventListener('click', () => {
    const v = banner.dataset.version;
    if (v) sessionStorage.setItem(DISMISSED_KEY, v);
    hideUpdateBanner();
  });

  // page load: silent check
  checkForUpdate({ silent: true });

  // service-worker waiting (PWA auto-update path)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then((reg) => {
      if (reg && reg.waiting) showUpdateBanner({ version: 'sw-waiting', apkUrl: null });
      reg && reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              showUpdateBanner({ version: 'sw-waiting', apkUrl: null });
            }
          });
        }
      });
    }).catch(() => {});
  }
}

export { hideUpdateBanner };
