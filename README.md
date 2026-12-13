# 🩺 মোবাইল ডক্টর — Mobile Doctor

> মোবাইল, iPhone এবং পিসির ডাক্তার — একটি **সম্পূর্ণ ব্রাউজারভিত্তিক** PWA অ্যাপ।
> মডেল, RAM, ক্যামেরা, বয়স, অবস্থা, দাম, পারফরম্যান্স, গেম সামর্থ্য, জাল/রিফাইন্ড সন্দেহ — সব একটি পেইজে।

![CI](https://github.com/rohanmakesbd/Mobile-Doctor/actions/workflows/ci.yml/badge.svg)

---

## ✨ এটি কি?

**মোবাইল ডক্টর** একটি মোবাইল/আইফোন/পিসি **ডিভাইস হেলথ পরীক্ষক**। এটি ব্যবহারকারীর ব্রাউজার থেকেই সব যাচাই করে — কোনো সার্ভার, কোনো API, কোনো ডাটাবেস — **একটি জায়গা থেকে অন্য জায়গায় কোনো তথ্য যায় না**। Google Play/App Store হতে এটি মোবাইলে ইনস্টলযোগ্য (PWA)।

## 🔍 এটি কী কী চেক করে?

| বিষয় | ব্রাউজারে যাচাই |
|---|---|
| 📱 মডেল ও অপারেটিং সিস্টেম | UA + ক্যাটালগ match (Android / iOS / Windows / macOS / Linux / iPad) |
| 💊 RAM (আনুমানিক) | `navigator.deviceMemory` |
| 🖥️ CPU কোর + JS বেঞ্চমার্ক | `navigator.hardwareConcurrency` + JS পারফরম্যান্স টাস্ক |
| 🖥️ স্ক্রিন | রেজোলিউশন, DPR, রিফ্রেশ রেট (rAF পরিমাপ) |
| 📷 ক্যামেরা | ক্যামেরার সংখ্যা ( লেবেল — শুধু পারমিশনে) |
| 🔋 ব্যাটারি | লেভেল + চার্জিং স্ট্যাটাস (`navigator.getBattery`) |
| 💾 স্টোরেজ | `navigator.storage.estimate` কোটা (আনুমানিক) |
| 🌐 নেটওয়ার্ক | `navigator.connection` (effectiveType, downlink) |
| 🎨 GPU | WebGL renderer স্ট্রিং |
| 💰 মূল্য | ক্যাটালগ মডেল / বয়স / অবস্থা / রিফাইন্ড অনুসারে আনুমানিক মার্কেট মূল্য |
| 🎮 পারফরম্যান্স & গেম | CPU/GPU বেঞ্চমার্ক + ক্যাটালগ tier → গেম তালিকা |
| 🕰️ বয়স | কিনেছেন বছর + ক্যাটালগ launch year → পুরনো/নতুন মূল্যায়ন |
| 🛡️ জাল / রিফাইন্ড / চেঞ্জ | বয়স + অবস্থা + ওয়ার্নটি + IMEI স্ট্যাটাসের ভিত্তিতে সন্দেহ স্কোর (শারীরিক যাচাই ছাড়া নিশ্চিত নয়) |
| 🆕 ব্র্যান্ড নতুন | যা যা যাচাই করা যায় (স্ক্রিন/OS/ব্যাটারি/ক্যামেরা/নেটওয়ার্ক) vs. যেগুলো যায় না (সিল, IMEI, ব্যাটারি স্বাস্থ্য, ফিজিক্যাল স্পেক) |

## 🧱 প্রযুক্তি

- **Vanilla HTML / CSS / JavaScript** (ES modules) — কোনো বিল্ড-ধাপ, কোনো ফ্রেমওয়ার্ক
- **PWA** — `manifest.webmanifest` + `service-worker.js` (অফলাইন, Add to Home Screen)
- **GitHub Pages** — `.github/workflows/deploy.yml` দিয়ে গিটহাব থেকেই রান
- **Android** — Capacitor 8 (WebView shell) + একটি কাস্টম নেটিভ প্লাগইন (`ApkUpdaterPlugin`) এক-ট্যাপ ইন-অ্যাপ আপডেটের জন্য
- **CI/CD** — GitHub Actions: `ci.yml` (প্রিফ্লাইট + ২টি headless end-to-end টেস্ট), `deploy.yml` (Pages), `release-apk.yml` (সাইন করা APK/AAB → GitHub Releases)
- **কোনো third-party frontend dependency নেই** — শুধু vanilla + browser APIs

## 🚀 কিভাবে চালাবেন (Local)

```bash
# 1) static server (সবচেয়ে সহজ)
npm run serve          # http://localhost:8080
# অথবা কোনও static server ব্যবহার করুন:
python3 -m http.server 8080
```

তারপর ব্রাউজারে খুলুন — **মোবাইলে ইনস্টল করুন**: ব্রাউজার মেনু → *Add to Home Screen / Add to Dock* (Android: Chrome, iOS: Safari)।

ডেভেলপমেন্ট টুলস:

```bash
npm install              # devDependencies (jsdom + esbuild + Capacitor CLI, টেস্ট/বিল্ডের জন্য)
npm run check            # প্রিফ্লাইট — assets, manifest, version sync, Android প্রজেক্ট
npm test                 # headless DOM end-to-end টেস্ট (jsdom + esbuild)
npm run test:update      # আপডেট ফ্লো টেস্ট — PWA reload + APK এক-ট্যাপ ইনস্টল + পারমিশন
npm run version:show     # বর্তমান সংস্করণ দেখুন
npm run version:bump patch
```

## 🌐 গিটহাবে রান — GitHub Pages

অ্যাপটি GitHub Pages-এ ডিপ্লয় হয় (`.github/workflows/deploy.yml`), এবং
`version.json`-ও একইসাথে প্রকাশিত হয় যাতে PWA/ব্রাউজার সংস্করণ জানে কে নতুন।

- **লাইভ URL:** https://rohanmakesbd.github.io/Mobile-Doctor/
- `main`-এ পুশ করলেই ডিপ্লয় হয়; হাতে চালাতে `Actions → Deploy to GitHub Pages → Run workflow`
- Pages সোর্স **GitHub Actions**-এ সেট থাকতে হবে (Settings → Pages)

> ⚠️ **নোট:** GitHub Pages শুধু **public** repo-তে ফ্রি। repo private হলে Pages ডিপ্লয়
> fail করবে (অথবা GitHub Pro লাগবে)। বর্তমানে repo public।

অ্যাপটি রেপোর রুট ডিরেক্টরিতে রয়েছে — `base` path কনফিগারেশন প্রয়োজন নেই।

## 📱 Android APK — একবার ইনস্টল, তারপর অ্যাপ নিজেই আপডেট হবে

APK আর "GitHub Actions → artifact খুঁজে ডাউনলোড" করার দরকার নেই। প্রতিটি শিপে একটি
**release-signed APK** স্বয়ংক্রিয়ভাবে GitHub Releases-এ প্রকাশিত হয়, এবং অ্যাপ নিজেই
নতুন সংস্করণ খুঁজে নেয়।

### প্রথমবার ইনস্টল (একবারই)

1. মোবাইলে খুলুন: **https://github.com/rohanmakesbd/Mobile-Doctor/releases/latest**
2. `mobile-doctor.apk` ডাউনলোড করে খুলুন
3. Android জিজ্ঞেস করলে **"এই সোর্স থেকে ইনস্টল করার অনুমতি দিন"** চালু করুন (একবার)

> Play Store-এ প্রকাশিত হলে Play Store থেকেই ইনস্টল করুন — নিচে "Play Store" দেখুন।

### এরপর: নতুন আপডেট এলে

1. অ্যাপ খুললেই **আপডেট পেজ** আসে (বর্তমান → নতুন সংস্করণ, রিলিজ নোট, সাইজ)
2. **⬇ আপডেট ইনস্টল করুন** চাপুন
3. APK ডাউনলোড হয় (প্রোগ্রেসসহ) → Android-এর ইনস্টলার নিজে খোলে → **Install** চাপুন

অ্যাপ, ডেটা, সেটিংস সব অপরিবর্তিত থাকে (in-place update)। "পরে করব" চাপলে আপডেট
স্ক্রিন বন্ধ হয় কিন্তু টপবারে 🔔 বাটন থেকে যখন খুশি আবার খোলা যায়।

### প্রযুক্তিগতভাবে এটি কীভাবে কাজ করে

| ধাপ | কী হয় |
|---|---|
| ১ | `.github/workflows/release-apk.yml` `version.json` থেকে versionName/versionCode নিয়ে **release APK + AAB** বানায় |
| ২ | `apksigner` দিয়ে যাচাই করে `mobile-doctor.apk`, `mobile-doctor-<version>.apk`, `.aab` ও `.sha256` GitHub Release-এ প্রকাশ করে |
| ৩ | অ্যাপ চালু হলে `js/update-core.js` GitHub Releases API থেকে সর্বশেষ রিলিজ পড়ে |
| ৪ | versionCode বেশি হলে `js/update.js` আপডেট পেজ খোলে |
| ৫ | APK-তে বাটনটি নেটিভ `ApkUpdater` প্লাগইন ডাকে (`android/app/src/main/java/com/mobiledoctor/app/ApkUpdaterPlugin.java`) |
| ৬ | প্লাগইন `DownloadManager` দিয়ে APK নামায় → `FileProvider` URI → `ACTION_VIEW` → সিস্টেম ইনস্টলার |

> 🔐 **সিগনেচার কেন গুরুত্বপূর্ণ:** Android একই প্যাকেজের নতুন সংস্করণ ইনস্টল করে *শুধু*
> আগেরটির মতো একই কী দিয়ে সাইন করা থাকলে। তাই সাইডলোড বিল্ডের জন্য একটি স্থায়ী কী
> `android/keystore/mobile-doctor-sideload.p12`-এ রাখা আছে (পাবলিক, শুধু ফ্রি সাইডলোডের
> জন্য)। Play-এর জন্য আলাদা আপলোড কী — দেখুন `android/keystore/README.md`।

### PWA (ডাউনলোড ছাড়া)

ব্রাউজারে https://rohanmakesbd.github.io/Mobile-Doctor/ খুলে **"Add to Home Screen"**।
PWA-তে আপডেট এক ট্যাপেই হয় — service worker নতুন ফাইল নেয় এবং অ্যাপ নিজেই রিলোড হয়;
একটি APK-ও ডাউনলোড করতে হয় না।

### রিলিজ প্রকাশ করা (ডেভেলপার)

```bash
npm run version:bump patch   # অথবা: minor / major, বা npm run version:set 1.2.0
git commit -am "feat: …" && git push        # main-এ পুশ → Release APK ওয়ার্কফ্লো নিজেই বাকিটা করে
```

অথবা GitHub UI → **Actions → Release APK → Run workflow** → bump বেছে নিন।
ওয়ার্কফ্লো নিজেই: ভার্সন বাড়ায় → সাইন করে → APK/AAB যাচাই করে → Release প্রকাশ করে
→ `version.json` কমিট করে। একই ভার্সন আগে প্রকাশিত থাকলে স্বয়ংক্রিয়ভাবে পরের patch-এ যায়,
তাই প্রতিটি APK আগেরটির ওপর ইনস্টল হয়।

## 🏪 Google Play Store

অ্যাপটি Play Store-এর জন্য প্রস্তুত — তবে দুটি জিনিস **আপনাকে** একবার করতে হবে
(এগুলো কোডে করা যায় না):

1. **আপলোড কী** — `android/keystore/README.md` দেখে `ANDROID_KEYSTORE_BASE64` ইত্যাদি
   সিক্রেট সেট করুন (Play নিজের আপলোড কী দাবি করে)।
2. **Play Console অ্যাকাউন্ট** — `store/listing/play-listing-bn.md`-এর কপি, ডেটা-সেফটি
   উত্তর ও `store/assets/`-এর গ্রাফিক্স দিয়ে লিস্টিং তৈরি করুন, তারপর
   `android/app/build/outputs/bundle/release/app-release.aab` আপলোড করুন।

> ⚠️ **Play পলিসি:** Play-তে প্রকাশিত অ্যাপ নিজে নিজে APK ইনস্টল (self-update) করতে
> পারে না। Play-এর জন্য বিল্ডে `REQUEST_INSTALL_PACKAGES` পারমিশন বাদ দিতে হবে এবং
> `js/update-core.js`-এ `PLAY_STORE_ID` সেট করতে হবে — তখন আপডেট পেজ স্বয়ংক্রিয়ভাবে
> "Play Store থেকে আপডেট করুন" দেখাবে।

## ✏️ অ্যাপের নাম / আইকন বদলানো

| কী | কোথায় |
|---|---|
| Android অ্যাপের নাম | `android/app/src/main/res/values/strings.xml` (`app_name`, `title_activity_main`) |
| Android অ্যাপ আইডি | `capacitor.config.json` (`appId`) + `android/app/build.gradle` (`applicationId`, `namespace`) + জাভা প্যাকেজ ফোল্ডার |
| PWA নাম | `index.html` (`<title>`, `apple-mobile-web-app-title`) + `manifest.webmanifest` (`name`, `short_name`) |
| লঞ্চার আইকন | `assets/icon-512.png` → তারপর Play-এর জন্য `store/assets/play-icon-512.png` |

আইকন বদলালে `store/assets/render_feature.py` আবার চালিয়ে feature graphic নতুন করে নিন।
নাম/আইডি বদলানোর পর: `npm run check && npm test && npm run test:update`।

## 🎚️ এটি যাচাই করে কিন্তু যাচাই করতে পারে না

এটি একটি **আনুমানিক** টুল — ব্রাউজার সরাসরি ফিজিক্যাল হার্ডওয়্যার পড়তে পারে না।

- ✅ ব্রাউজার থেকে যাচাই: OS/মডেল, স্ক্রিন, CPU, RAM (আনুমানিক), GPU, ব্যাটারি স্তর, ক্যামেরা সংখ্যা, স্টোরেজ কোটা, নেটওয়ার্ক
- ❌ যা ব্রাউজার দিয়ে পড়তে পারে না: IMEI, ব্যাটারি স্বাস্থ্য %, সিল/প্যাকেজিং, ফিজিক্যাল স্পেক (MP), স্পিকার/মাইক/পোর্টের অবস্থা — **শারীরিক যাচাই** দরকার
- ⚠️ **চুরা/চুরি করা ফোন বোঝা যায় না** — চুরি যাচাই সরকারি স্ট্রিম, প্রস্তুতকারক ওয়ার্নটি পোর্টাল বা IMEI যাচাই সেবা দিয়ে করুন

## 📁 প্রজেক্ট কাঠামো

```
index.html                     — PWA HTML shell (হোম / ফোনের তথ্য / চেকআপ / রিপোর্ট / আপডেট)
privacy.html                   — প্রাইভেসি পলিসি (Play Store-এর জন্য আবশ্যক)
css/styles.css                 — নতুন ডিজাইন সিস্টেম (teal #0B6E69 · warm off-white #F1F5F5 · Bengali-first)
js/app.js                      — মডেল/স্ক্যান/রিপোর্ট orchestration
js/detect.js                   — ব্রাউজার ক্যামেরা/CPU/GPU/ব্যাটারি/স্মৃতি/স্টোরেজ/নেটওয়ার্ক detection
js/report.js                   — আনুমানিক health/price/risk/games engine
js/data.js                     — ডিভাইস ক্যাটালগ + গেম তালিকা + Best For তালিকা
js/update-core.js              — রিলিজ ফিড (GitHub Releases + version.json), ভার্সন তুলনা
js/update.js                   — আপডেট পেজ, প্রোগ্রেস, এক-ট্যাপ ইনস্টল
manifest.webmanifest           — PWA manifest
service-worker.js              — অ্যাপ শেল precache
version.json                   — 🔴 সংস্করণের একক সূত্র (versionName + versionCode)
capacitor.config.json          — Android অ্যাপ আইডি/নাম/সেটিংস
android/                       — নেটিভ অ্যান্ড্রয়েড প্রজেক্ট (কমিট করা, CLI-নির্ভর নয়)
android/app/src/main/java/com/mobiledoctor/app/
   ApkUpdaterPlugin.java       — APK ডাউনলোড + সিস্টেম ইনস্টলার (এক-ট্যাপ আপডেট)
   MainActivity.java           — প্লাগইন রেজিস্ট্রেশন
android/keystore/              — সাইডলোড সাইনিং কী + Play কী ইনস্ট্রাকশন
assets/                        — app icon ও favicon
assets/fonts/                  — bundle করা Noto Sans Bengali ফন্ট (বাংলা+ল্যাটিন, offline)
scripts/check.js               — preflight (assets/manifest/version sync/Android) (CI)
scripts/test-dom.mjs           — headless DOM end-to-end টেস্ট: সব স্ক্রিন + প্রতিটি বাটন (CI)
scripts/test-update.mjs        — আপডেট ফ্লো টেস্ট: PWA + APK + পারমিশন (CI)
scripts/release-version.js     — ভার্সন bump/set ও Gradle স্ট্যাম্পিং
store/                         — Play Store কপি, গ্রাফিক্স, রেন্ডার স্ক্রিপ্ট
.github/workflows/              — ci.yml · deploy.yml · release-apk.yml
```

## 🎨 ডিজাইন

নতুন ডিজাইনটি একটি standalone HTML ডিজাইন ফাইল থেকে ইমপ্লিমেন্ট করা হয়েছে — একই রঙ, টাইপোগ্রাফি ও
স্ক্রিন প্রবাহ:

| টোকেন | মান |
|---|---|
| প্রাইমারি teal | `#0B6E69` (`#0A4F4C` গাঢ়, `#DCEFEC` হালকা) |
| ব্যাকগ্রাউন্ড | `#F1F5F5` · সারফেস `#FFFFFF` · টেক্সট `#14262F` / `#4A5E66` |
| অ্যাকসেন্ট | mint pulse `#7FE3C6` · focus `#B77900` |
| ফন্ট | bundled Noto Sans Bengali (Anek Bangla ফলব্যাক) |

স্ক্রিন: **হোম** (হাতের ফোনের স্ন্যাপশট + CTA) → **ফোনের তথ্য** (সেগমেন্টেড অপশন বাটন, IMEI/নোট, ক্যামেরা সুইচ)
→ **চেকআপ চলছে** (৮ ধাপের লাইভ প্রগ্রেস, ডার্ক teal) → **রিপোর্ট** (স্কোর, দাম, সন্দেহ, পরীক্ষার টেবিল,
নিজে-দেখুন চেকলিস্ট, গেম) → **আপডেট**।

## 🔒 গোপনীয়তা ও প্রাইভাসি

- কোনো সার্ভার নেই, কোনো API নেই, কোনো tracker নেই, কোনো অ্যানালিটিক্স নেই
- IMEI/সিরিয়াল-মতো তথ্য শুধুমাত্র আপনার ব্রাউজারে/অ্যাপে থাকে (মেমরিতে, অস্থায়ী)
- ইন্টারনেট লাগে শুধু **আপডেট চেক** ও **APK ডাউনলোডে** (GitHub Releases)
- `Noto Sans Bengali` ফন্টটি লোকাল assets-এ bundle করা আছে (`assets/fonts/`) — অফলাইনও চলে
- সম্পূর্ণ প্রাইভেসি পলিসি: [privacy.html](privacy.html)

## 📄 লাইসেন্স

MIT — দেখুন [LICENSE](LICENSE)।

---

## English summary

**Mobile Doctor** is a browser-based device doctor PWA (Bengali-first, also works on iOS/Android/Windows/macOS/Linux). It runs entirely in the browser — no backend — and installs as an app ("Add to Home Screen"). It inspects device model/OS, RAM, CPU cores + JS benchmark, screen refresh, cameras, battery, storage quota, network and GPU — then produces a health score, an estimated used-market price, old/refurbished risk flags, games-compatibility, best-use chips, and a physical-verification checklist for the parts the browser cannot see (IMEI, battery health, seals, physical specs). Deploys to **GitHub Pages** via `.github/workflows/deploy.yml` on push to `main`. `.github/workflows/release-apk.yml` builds a **release-signed APK** and publishes it to GitHub Releases. The app ships a native Capacitor plugin (`ApkUpdaterPlugin`) so that when a newer `versionCode` is published, the app opens an in-app update page on launch and one tap downloads the APK and opens the Android installer — no manual GitHub visit. `.github/workflows/ci.yml` runs a preflight check plus two headless end-to-end tests (esbuild + jsdom): the full scan flow, and the update flow for both PWA and APK (including the one-time install permission detour).
