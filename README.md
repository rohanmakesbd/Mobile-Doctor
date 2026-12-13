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
- **CI** — GitHub Actions (`ci.yml`): প্রিফ্লাইট চেক + headless DOM end-to-end টেস্ট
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
npm install            # devDependencies (jsdom + esbuild, শুধু টেস্টের জন্য)
npm run check          # প্রিফ্লাইট — সব এক্সরেস করা assets না থাকা পর্যন্ত এন্ড-টু-এন্ড চেক
npm test               # headless DOM end-to-end টেস্ট (jsdom + esbuild)
```

## 🌐 গিটহাবে রান — GitHub Pages

অ্যাপটি GitHub Pages-এ ডিপ্লয় হয় — একটি GitHub Actions ওয়ার্কফ্লো দিয়ে। সম্পূর্ণ ক্লিক-পাথ:

1. repo homepage → `Settings` → বাম সাইডবার → **General**
2. নিচে **Danger Zone** → **Change visibility**
3. ডায়ালগ-এ **Make public** সিলেক্ট করো, repo-এর নাম টাইপ করে **I understand, change repository visibility** চাপো
4. repo homepage ফিরে `Settings` → **Pages**
5. **Source** ড্রপডাউন থেকে **GitHub Actions** সিলেক্ট করো → **Save** করো
6. `Actions` ট্যাব → বাম মিটার → **Deploy to GitHub Pages** → সবুজ **Run workflow** বাটন → ডায়ালগ-এ branch **main** রেখে **Run workflow** চাপো (অথবা `main`-এ পুশ করলে স্বয়ংক্রিয় রান হবে)
7. কয়েক সেকেন্ড পর `Actions → Deploy to GitHub Pages → ✅ success` দেখলেই `Settings → Pages` পেজ-এ URL দেখবে: `https://rohanmakesbd.github.io/Mobile-Doctor/`

> 💡 টিপ: private repo থাকলে `Setup Pages` স্টপে ওয়ার্কফ্লো fail করতে পারত; এখন repo public হিসেবে সেট করা আছে। নিচের **Source: GitHub Actions** সেট শুধু নিশ্চিতভাবে সেট করা দিতে হবে — সেটি Settings UI-তে নিজেই করা হয় (API 403)।

অ্যাপটি রেপোর রুট ডিরেক্টরিতে রয়েছে — `base` path কনফিগারেশন প্রয়োজন নেই।

## 📱 Android APK — কিভাবে ডাউনলোড করবেন

গিটহাব **Actions** দিয়ে **APK** বানানো যায় (Capacitor + Gradle)। ধাপে ধাপে:

1. repo → `Actions` ট্যাব → বাম মিটারে **Build APK (Android)** → সবুজ **Run workflow** বাটন ক্লিক করো
2. ডায়ালগ-এ branch **main** রেখে **Run workflow** ক্লিক করো (অথবা `main`-এ পুশ করলেই স্বয়ংক্রিয় রান হবে)
3. কিছুক্ষণ অপেক্ষা করো — ওয়ার্কফ্লো **✅ success** দেখলে হবে
4. একই রানের পেজে **Artifacts** সেকশনে **mobile-doctor-debug-apk** ডাউনলোড করো (`app-debug.apk`)

> ⚠️ Debug APK — ব্যক্তিগত side-load-এ ঠিক, Play Store-এ নয়। Release/signing-এর জন্য নিজের keystore লাগবে — প্রয়োজনে সেটিও কনফিগার করতে পারি।

**ডাউনলোড করে চালানো**: APK-র ফাইলটি Android মোবাইলে খুলুন (Settings → Apps → Install unknown apps চালু করার প্রয়োজন হতে পারে)।

**PWA অপশন** — APK না বানিয়েও `Add to Home Screen` দিয়ে অ্যাপ ইনস্টল করতে পারেন (ডাউনলোড দরকার নেই)।

## 🔔 অ্যাপ আপডেট — ইন-অ্যাপ নোটিফিকেশন

যখন নতুন কোড `main`-এ push হবে (Pages deploy + APK build), অ্যাপটি স্বয়ংক্রিয়ভাবে পুরনো সংস্করণে আপডেট বিজ্ঞপ্তি দেখায় — প্রতীক: 🔔

**কীভাবে কাজ করে:**
1. প্রতিটি deploy-এ `version.json` (git SHA + timestamp) fresh stamp করা হয় (`deploy.yml` / `build-apk.yml`)
2. অ্যাপটি page load এ `version.json` fetch করে — যদি সংস্করণ বদলে থাকে (ই ধরনের `b49bc3a-20261213050000`), তবে **🔄 আপডেট  banner** দেখায়
3. **PWA / Browser**: "আপডেট করুন" বাটনে চাপলে নতুন service worker সক্রিয় হয় → স্বয়ংক্রিয় রিলোড (নতুন UI/সেটআপ)
4. **APK (Android)**: Self-install করা যাবে না (Android নিয়ম) — banner-এ **"लिঙ্ক কপি করুন"** বাটন → GitHub Actions-এ নতুন APK ডাউনলোড → install

**Footer / manual**: উপরের টপে **🔔 আপডেট** বাটন দিয়ে manually check করা যায় (নেটওয়ার্ক/CORS সমস্যা হলে toast দেখায়)।

অতিরিক্ত: `service-worker.js` এ `version.json` কখনো cache হয় না (সবসময় fresh) এবং পুরনো cache স্বয়ংক্রিয় delete হয়।

## ✏️ অ্যাপের নাম পরিবর্তন / app rename

অ্যাপের নামটি **তিন জায়গায়** থাকে — সেগুলিকে একসাথে পরিবর্তন করতে হবে, নয়তো সূচক/টাইল/launcher আলাদা পড়বে:

1. **Android APK** — `.github/workflows/build-apk.yml` এ `npx cap init` কমান্ডের প্রথম আর্গুমেন্ট (বর্তমানে `"মোবাইল ডক্টর"`)
2. **PWA / iOS / Add to Home Screen** — `index.html` এ `<title>` ও `apple-mobile-web-app-title`, `manifest.webmanifest` এ `"name"`/`"short_name"`

তারপর **GitHub UI → Actions → Build APK (Android) → Run workflow** ক্লিক করে আবার APK বানান (অথবা `main`-এ পুশ করেই)। PWA-র নামের জন্য আপনার মোবাইলে `Settings → Apps → PWA` refresh করতে হবে (force-stop + reopen অথবা home screen থেকে অ্যাপ delete করে পুনরায় ইনস্টল)।

## 🔁 অ্যাপে আপডেট — কিভাবে নতুন বিল্ড এসে যাবে

বর্তমান `main`-এ পুশ করা হলে দুইটি ওয়ার্কফ্লো স্বয়ংক্রিয় রান হয়:

- **Deploy to GitHub Pages** → অ্যাপের PWA সংস্করণ রিনিউ → service worker নতুন cache দিয়ে নতুন শেল ইনস্টল করে
- **Build APK (Android)** → `mobile-doctor-debug-apk` artifact রিনিউ → আপনার মোবাইলে নতুন APK ডাউনলোড করে sideload করতে হবে

নতুন **পুল রিকোয়েস্ট** পাঠালে স্বয়ংক্রিয়ভাবে ওয়ার্কফ্লো রান হয়নি — **PR-কে merge করলে** `main`-এ push হয়, তবেই অ্যাপের রিনিউ হয়। PR শুধু review-এর জন্য।

## 🎚️ এটি যাচাই করে কিন্তু যাচাই করতে পারে না

এটি একটি **আনুমানিক** টুল — ব্রাউজার সরাসরি ফিজিক্যাল হার্ডওয়্যার পড়তে পারে না।

- ✅ ব্রাউজার থেকে যাচাই: OS/মডেল, স্ক্রিন, CPU, RAM (আনুমানিক), GPU, ব্যাটারি স্তর, ক্যামেরা সংখ্যা, স্টোরেজ কোটা, নেটওয়ার্ক
- ❌ যা ব্রাউজার দিয়ে পড়তে পারে না: IMEI, ব্যাটারি স্বাস্থ্য %, সিল/প্যাকেজিং, ফিজিক্যাল স্পেক (MP), স্পিকার/মাইক/পোর্টের অবস্থা — **শারীরিক যাচাই** দরকার
- ⚠️ **চুরা/চুরি করা ফোন বোঝা যায় না** — চুরি যাচাই সরকারি স্ট্রিম, প্রস্তুতকারক ওয়ার্নটি পোর্টাল বা IMEI যাচাই সেবা দিয়ে করুন

## 📁 প্রজেক্ট কাঠামো

```
index.html              — PWA HTML shell (Bengali-first UI)
css/styles.css          — ডার্ক গ্লাস + স্বাস্থ্য CSS
js/app.js               — মডেল/স্ক্যান/রিপোর্ট orchestration
js/detect.js            — ব্রাউজার ক্যামেরা/CPU/GPU/ব্যাটারি/স্মৃতি/স্টোরেজ/নেটওয়ার্ক detection
js/report.js           — আনুমানিক health/price/risk/games engine
js/data.js             — ডিভাইস ক্যাটালগ + গেম তালিকা + Best For তালিকা
manifest.webmanifest   — PWA manifest (system integration)
service-worker.js      — অ্যাপ শেল precache
assets/                — app icon ও favicon
assets/fonts/          — bundle করা Noto Sans Bengali ফন্ট (বাংলা+ল্যাটিন, offline)
scripts/check.js       — preflight asset/manifest validator (CI)
scripts/test-dom.mjs   — headless DOM end-to-end টেস্ট (CI)
.github/workflows/     — CI + Pages deploy
```

## 🔒 গোপনীয়তা ও প্রাইভাসি

- কোনো সার্ভার নেই, কোনো API নেই, কোনো tracker নেই
- IMEI/সিরিয়াল-মতো তথ্য শুধুমাত্র আপনার ব্রাউজারে থাকে (মেমরিতে, অস্থায়ী)
- `Noto Sans Bengali` ফন্টটি লোকাল assets-এ bundle করা আছে (`assets/fonts/`) — ওয়েবনেটেই দরকার হয় না, অফলাইনও চলে

## 📄 লাইসেন্স

MIT — দেখুন [LICENSE](LICENSE)।

---

## English summary

**Mobile Doctor** is a browser-based device doctor PWA (Bengali-first, also works on iOS/Android/Windows/macOS/Linux). It runs entirely in the browser — no backend — and installs as an app ("Add to Home Screen"). It inspects device model/OS, RAM, CPU cores + JS benchmark, screen refresh, cameras, battery, storage quota, network and GPU — then produces a health score, an estimated used-market price, old/refurbished risk flags, games-compatibility, best-use chips, and a physical-verification checklist for the parts the browser cannot see (IMEI, battery health, seals, physical specs). Deploys to **GitHub Pages** via `.github/workflows/deploy.yml` on push to `main`; `.github/workflows/ci.yml` runs a preflight check and a headless DOM end-to-end test (esbuild + jsdom) on every push and PR.
