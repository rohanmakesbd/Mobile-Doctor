/* =====================================================
   মোবাইল ডক্টর — update feed (single source of truth)
   Every surface reads the same release feed:
     • native APK  → bundled version.json + release feed on GitHub Releases
     • PWA/browser → deployed version.json + release feed
   There is no hard-coded GitHub Pages URL any more (the old
   absolute APP_ROOT broke privacy, offline and custom domains).
   ===================================================== */

/* Where the live release feed lives. GitHub Releases is public, has no CORS
   restrictions on assets and gives a stable "latest APK" URL. */
export const RELEASE_REPO = 'rohanmakesbd/Mobile-Doctor';

/** User-facing release page (used only when an APK asset is missing). */
export const RELEASES_PAGE = `https://github.com/${RELEASE_REPO}/releases/latest`;

/**
 * Absolute, stable download URL for the in-app updater. Derived from the release asset
 * rather than trusting whatever URL the API returned, so a mirrored/re-hosted asset
 * cannot redirect the app somewhere unexpected.
 */
export function stableApkUrl() {
  return `https://github.com/${RELEASE_REPO}/releases/latest/download/mobile-doctor.apk`;
}

/**
 * Google Play listing. Play policy forbids apps that replace themselves by installing
 * an APK, so if this app is ever distributed through Play the update card must route to
 * the store listing instead. Filled in by the build once the listing exists; until then
 * APK installs from GitHub Releases stay on the native self-update path.
 */
export const PLAY_STORE_ID = '';

/** 'play' | 'apk' — decides which update mechanism the card offers. */
export function updateChannel() {
  return PLAY_STORE_ID ? 'play' : 'apk';
}

export const FEED_URLS = [
  `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`,
  // fallback: the version.json that ships next to the site (same origin → offline-friendly)
  './version.json',
];

export function isNative() {
  try {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  } catch (e) { return false; }
}

export function nativePlugin(name) {
  try {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
  } catch (e) { return null; }
}

/**
 * Android versionCode derived from a semantic version:
 *   major * 10000 + minor * 100 + patch     (1.0.1 → 10001)
 * Used for both the release tag and the manifest build, so "which is newer"
 * is decided by a single integer on every surface.
 */
export function versionCodeFromName(name) {
  const [maj = 0, min = 0, pat = 0] = String(name || '0').replace(/^v/, '').split('-')[0]
    .split('.').map((n) => parseInt(n, 10) || 0);
  return maj * 10000 + min * 100 + pat;
}

/** Compare two dotted version strings ("1.2.10" vs "1.2.9"). Returns >0 if a>b. */
export function compareVersions(a, b) {
  const norm = (v) => String(v || '0').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const x = norm(a); const y = norm(b);
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

const TIMEOUT_MS = 7000;

async function getJSON(url) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
      headers: { Accept: 'application/vnd.github+json, application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Normalise a GitHub Releases / version.json payload into one shape. */
function normalise(raw, source) {
  if (!raw) return null;
  if (raw.tag_name || raw.assets) {
    const name = String(raw.tag_name || '').replace(/^v/, '');
    const apk = (raw.assets || []).find((a) => /\.apk$/i.test(a.name || ''));
    return {
      versionCode: versionCodeFromName(name),
      versionName: name,
      apkUrl: apk ? apk.browser_download_url : null,
      apkSize: apk ? apk.size : 0,
      publishedAt: raw.published_at || null,
      notes: String(raw.body || '').trim(),
      source,
    };
  }
  return {
    versionCode: Number(raw.versionCode) || 0,
    versionName: String(raw.versionName || raw.version || ''),
    apkUrl: raw.apkUrl || null,
    apkSize: raw.apkSize || 0,
    publishedAt: raw.publishedAt || null,
    notes: Array.isArray(raw.releaseNotes) ? raw.releaseNotes.join('\n') : String(raw.releaseNotes || raw.releaseNote || ''),
    source,
  };
}

/**
 * Read the newest available release.
 * @param {{ currentVersionCode?: number }} opts
 * @returns {Promise<object|null>}
 */
export async function fetchLatestRelease() {
  for (const url of FEED_URLS) {
    const raw = await getJSON(url);
    const rel = normalise(raw, url);
    if (rel && rel.versionName) return rel;
  }
  return null;
}

/** The version baked into the installed APK (or the deployed site). */
export async function getCurrentRelease() {
  const current = await getJSON('./version.json');
  return normalise(current, './version.json') || { versionCode: 0, versionName: '0.0.0', apkUrl: null, notes: [] };
}

/** True when `latest` is genuinely newer than `current`. */
export function isNewer(latest, current) {
  if (!latest) return false;
  if (latest.versionCode && current && current.versionCode) {
    return latest.versionCode > current.versionCode;
  }
  return compareVersions(latest.versionName, current && current.versionName) > 0;
}
