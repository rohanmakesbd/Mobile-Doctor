/* ──────────────────────────────────────────────────────────
   Mobile Doctor — device detection (browser-only, no server)
   ────────────────────────────────────────────────────────── */

export function parseUserAgent(ua = '') {
  ua = ua || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const res = { platform: 'other', osName: 'অজানা', osVersion: '', isIOS: false, isAndroid: false };
  const mIOS = ua.match(/iPhone OS ([\d_]+)/i);
  const mIPad = ua.match(/iPad(?: OS ([\d_]+))?/i);
  const mAndroid = ua.match(/Android ([\d.]+)/i);
  const mWin = ua.match(/Windows NT ([\d.]+)/i);
  const mMac = ua.match(/Mac OS X ([\d_.]+)/i);
  const mLinux = ua.match(/Linux/i);

  if (mIOS) { res.platform = 'iphone'; res.osName = 'iOS'; res.osVersion = mIOS[1].replace(/_/g, '.'); res.isIOS = true; }
  else if (mIPad) { res.platform = 'ipad'; res.osName = 'iPadOS'; res.osVersion = (mIPad[1] || '').replace(/_/g, '.'); res.isIOS = true; }
  else if (mAndroid) {
    res.platform = 'android'; res.osName = 'Android'; res.osVersion = mAndroid[1]; res.isAndroid = true;
  } else if (mWin) { res.platform = 'windows'; res.osName = 'Windows'; res.osVersion = mWin[1]; }
  else if (mMac) { res.platform = 'mac'; res.osName = 'macOS'; res.osVersion = mMac[1].replace(/_/g, '.'); }
  else if (mLinux) { res.platform = 'linux'; res.osName = 'Linux'; }

  return res;
}

export function detectDeviceType(ua) {
  const { platform } = parseUserAgent(ua);
  if (platform === 'iphone' || platform === 'ipad' || platform === 'android') return platform === 'ipad' ? 'ipad' : platform === 'android' ? 'android' : 'iphone';
  return platform;
}

export function isPhoneDevice(ua) {
  const p = detectDeviceType(ua);
  return p === 'iphone' || p === 'android' || p === 'ipad';
}

/* ── Screen: resolution, DPR, refresh rate ─────────────── */
export async function getScreenInfo(timeoutMs = 2200) {
  const screen = {
    width: window.screen.width,
    height: window.screen.height,
    dpr: window.devicePixelRatio || 1,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
    refresh: 0,
  };
  screen.refresh = await measureRefresh(timeoutMs);
  return screen;
}

function measureRefresh(timeoutMs) {
  return new Promise((resolve) => {
    const deltas = [];
    let start = null;
    let frames = 0;
    let last = 0;
    const t0 = performance.now();

    function collect(t) {
      if (start === null) { start = t; last = t; return; }
      deltas.push(t - last); last = t; frames++;
      if (frames >= 90 || performance.now() - t0 >= timeoutMs) {
        if (deltas.length < 12) return resolve(0);
        deltas.sort((a, b) => a - b);
        const median = deltas[Math.floor(deltas.length / 2)];
        const fps = Math.round(1000 / median);
        // plausible refresh rates only
        const plausible = [24, 30, 40, 48, 50, 60, 90, 100, 120, 144, 165, 180];
        const best = plausible.reduce((p, c) => Math.abs(c - fps) < Math.abs(p - fps) ? c : p, 60);
        return resolve(fps > 10 && fps < 1000 ? fps : best);
      }
      requestAnimationFrame(collect);
    }
    requestAnimationFrame(collect);
    setTimeout(() => resolve(0), timeoutMs + 800);
  });
}

/* ── CPU: cores + rough benchmark ──────────────────────── */
export function getCoreCount() {
  return (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 0;
}

export async function runCpuBenchmark(iterations = 5, budgetMs = 3200) {
  const t0 = performance.now();
  const samples = [];
  for (let i = 0; i < iterations; i++) {
    if (performance.now() - t0 > budgetMs) break;
    const start = performance.now();
    let acc = 0;
    for (let n = 0; n < 2000000; n++) {
      acc += Math.sin(n + 1) * Math.cos((n % 97) + 1) + Math.sqrt((n % 97) + 1) * 1.0001;
    }
    // keep acc alive but avoid dead-code elimination
    const dur = performance.now() - start;
    if (acc > 1e12) console.log(acc);
    samples.push(dur);
    await new Promise((r) => setTimeout(r, 0));
  }
  samples.sort((a, b) => a - b);
  const median = samples.length ? samples[Math.floor(samples.length / 2)] : 0;
  return { median, iterationsDone: samples.length, msPerStep: median };
}

/* ── Memory ─────────────────────────────────────────────── */
export function getDeviceMemory() {
  if (typeof navigator !== 'undefined' && typeof navigator.deviceMemory === 'number') return navigator.deviceMemory;
  return null; // Chrome/Android exposes it; others return undefined
}

/* ── GPU (best-effort WebGL renderer) ──────────────────── */
export function getGPU() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return { available: false, renderer: 'WebGL উপলব্ধ নেই' };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    let renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    if (!renderer) renderer = 'অজানা GPU';
    renderer = String(renderer).replace(/ANGLE\s*\(/i, '').replace(/\)$/, '').trim();
    return { available: true, renderer };
  } catch (e) {
    return { available: false, renderer: 'অজানা GPU' };
  }
}

/* ── Camera availability ────────────────────────────────── */
export async function getCameraInfo(withLabels = false) {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return { supported: false, count: 0, labels: [] };
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    const video = devices.filter((d) => d.kind === 'videoinput');
    return {
      supported: true,
      count: video.length,
      labels: video.map((v) => (v.label || `ক্যামেরা ${video.indexOf(v) + 1}`)),
      hasFacingMode: video.some((v) => (v.label || '').toLowerCase().includes('front'))
        || video.some((v) => (v.label || '').toLowerCase().includes('back')),
    };
  } catch (e) {
    return { supported: false, count: 0, labels: [] };
  }
}

export async function getCameraWithLabels() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { supported: false, count: 0, labels: [], reason: 'unsupported' };
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((t) => t.stop());
    const info = await getCameraInfo(true);
    return { supported: true, count: info ? info.count : 1, labels: info ? info.labels : [], reason: 'ok' };
  } catch (e) {
    if (e && e.name === 'NotAllowedError') return { supported: false, count: 0, labels: [], reason: 'denied' };
    if (e && (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError')) return { supported: false, count: 0, labels: [], reason: 'nodevice' };
    return { supported: false, count: 0, labels: [], reason: 'error', message: e && e.message ? e.message : '' };
  }
}

/* ── Battery ────────────────────────────────────────────── */
export async function getBatteryInfo() {
  if (!('getBattery' in navigator)) return null;
  try {
    const b = await navigator.getBattery();
    return {
      supported: true,
      level: Math.round((b.level || 0) * 100),
      charging: b.charging,
      chargingTime: b.chargingTime ? Math.round(b.chargingTime / 60) : null,
      dischargingTime: b.dischargingTime ? Math.round(b.dischargingTime / 60) : null,
    };
  } catch (e) {
    return null;
  }
}

/* ── Storage quota (approximate) ────────────────────────── */
export async function getStorageInfo() {
  if (!navigator.storage || !navigator.storage.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    return {
      supported: true,
      usageMB: est.usage ? Math.round(est.usage / 1048576) : 0,
      quotaMB: est.quota ? Math.round(est.quota / 1048576) : 0,
    };
  } catch (e) {
    return null;
  }
}

/* ── Network ─────────────────────────────────────────────── */
export function getNetworkInfo() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!c) return null;
  return {
    supported: true,
    effectiveType: c.effectiveType || '—',
    downlink: c.downlink ?? null,
    rtt: c.rtt ?? null,
    saveData: !!c.saveData,
  };
}

/* ── Geolocation (optional) ─────────────────────────────── */
export function getTouchPoints() {
  return { touch: navigator.maxTouchPoints || 0, language: navigator.language || '—', visibility: document.visibilityState };
}

export function getRefreshFromRate(fps) {
  return fps > 10 ? fps : 0;
}
