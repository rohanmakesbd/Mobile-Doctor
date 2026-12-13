# Play Store / release assets

| ফাইল | কাজ |
|---|---|
| `assets/play-icon-512.png` | Play Store অ্যাপ আইকন (512×512, PNG) |
| `assets/play-feature-1024x500.png` | Feature graphic (1024×500) |
| `assets/play-splash-2732.png` | স্প্ল্যাশ (2732×2732, dark) |
| `assets/ic_launcher*.png` | লেগ্যাসি লঞ্চার আইকন (48–192px) |
| `assets/ic_launcher_foreground-432.png` | অ্যাডাপটিভ আইকন foreground (safe zone-এ) |
| `assets/ic_launcher_background-432.png` | অ্যাডাপটিভ আইকন background |
| `listing/play-listing-bn.md` | নাম, সংক্ষিপ্ত/সম্পূর্ণ বর্ণনা, ডেটা-সেফটি উত্তর, পারমিশন জাস্টিফিকেশন |
| `assets/render_feature.py` | feature graphic পুনরায় তৈরি করার স্ক্রিপ্ট (HarfBuzz + FreeType) |

## Feature graphic আবার বানাতে

```bash
pip install pillow uharfbuzz freetype-py fonttools brotli
python3 store/assets/render_feature.py
```

> বাংলা লিপি ঠিকভাবে রেন্ডার করতে HarfBuzz শেপিং দরকার — Pillow একা পারে না।
> স্ক্রিপ্টটি অ্যাপের **বান্ডল করা** Noto Sans Bengali সাবসেট ফন্টই ব্যবহার করে,
> তাই গ্রাফিক্স আর অ্যাপের চেহারা একই থাকে।

## স্ক্রিনশট

Play Console-এ 2–8টি ফোন স্ক্রিনশট (1080×1920) দরকার। ক্যাপশন-প্ল্যান
`listing/play-listing-bn.md`-এ আছে। অ্যাপ চালিয়ে নিন (`npm run serve`) এবং
Chrome DevTools → Device toolbar → Pixel 7 → screenshot নিন; অথবা
`npx playwright screenshot --device="Pixel 7"` ব্যবহার করুন।
