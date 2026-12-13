/* ──────────────────────────────────────────────────────────
   Mobile Doctor — catalog data & recommendations
   All prices are approximate launch market prices (USD) and
   depreciation, used only for rough market estimates.
   ────────────────────────────────────────────────────────── */

export const CATALOG = [
  { id: 'iphone-15-pro-max', brand: 'Apple', name: 'iPhone 15 Pro Max', type: 'iphone', year: 2023, priceUSD: 1199, ramGB: 8, screenIn: 6.7, cameraMP: 48, batteryMah: 4422, tier: 'flagship', soc: 'A17 Pro' },
  { id: 'iphone-15-pro', brand: 'Apple', name: 'iPhone 15 Pro', type: 'iphone', year: 2023, priceUSD: 999, ramGB: 8, screenIn: 6.1, cameraMP: 48, batteryMah: 3274, tier: 'flagship', soc: 'A17 Pro' },
  { id: 'iphone-15', brand: 'Apple', name: 'iPhone 15', type: 'iphone', year: 2023, priceUSD: 799, ramGB: 6, screenIn: 6.1, cameraMP: 48, batteryMah: 3349, tier: 'mid', soc: 'A16' },
  { id: 'iphone-14', brand: 'Apple', name: 'iPhone 14', type: 'iphone', year: 2022, priceUSD: 699, ramGB: 6, screenIn: 6.1, cameraMP: 12, batteryMah: 3279, tier: 'mid', soc: 'A15' },
  { id: 'iphone-13', brand: 'Apple', name: 'iPhone 13', type: 'iphone', year: 2021, priceUSD: 699, ramGB: 4, screenIn: 6.1, cameraMP: 12, batteryMah: 3227, tier: 'mid', soc: 'A15' },
  { id: 'iphone-12', brand: 'Apple', name: 'iPhone 12', type: 'iphone', year: 2020, priceUSD: 699, ramGB: 4, screenIn: 6.1, cameraMP: 12, batteryMah: 2815, tier: 'mid', soc: 'A14' },
  { id: 'iphone-11', brand: 'Apple', name: 'iPhone 11', type: 'iphone', year: 2019, priceUSD: 599, ramGB: 4, screenIn: 6.1, cameraMP: 12, batteryMah: 3110, tier: 'mid', soc: 'A13' },
  { id: 'iphone-se', brand: 'Apple', name: 'iPhone SE', type: 'iphone', year: 2022, priceUSD: 429, ramGB: 4, screenIn: 4.7, cameraMP: 12, batteryMah: 1828, tier: 'entry', soc: 'A15 Bionic' },
  { id: 'galaxy-s24-ultra', brand: 'Samsung', name: 'Galaxy S24 Ultra', type: 'android', year: 2024, priceUSD: 1299, ramGB: 12, screenIn: 6.8, cameraMP: 200, batteryMah: 5000, tier: 'flagship', soc: 'Snapdragon 8 Gen 3' },
  { id: 'galaxy-s24-plus', brand: 'Samsung', name: 'Galaxy S24+', type: 'android', year: 2024, priceUSD: 999, ramGB: 12, screenIn: 6.7, cameraMP: 50, batteryMah: 4900, tier: 'flagship', soc: 'Snapdragon 8 Gen 3' },
  { id: 'galaxy-s24', brand: 'Samsung', name: 'Galaxy S24', type: 'android', year: 2024, priceUSD: 799, ramGB: 8, screenIn: 6.2, cameraMP: 50, batteryMah: 4000, tier: 'mid', soc: 'Snapdragon 8 Gen 3' },
  { id: 'galaxy-s23-ultra', brand: 'Samsung', name: 'Galaxy S23 Ultra', type: 'android', year: 2023, priceUSD: 1199, ramGB: 12, screenIn: 6.8, cameraMP: 200, batteryMah: 5000, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'galaxy-s23', brand: 'Samsung', name: 'Galaxy S23', type: 'android', year: 2023, priceUSD: 799, ramGB: 8, screenIn: 6.1, cameraMP: 50, batteryMah: 3900, tier: 'mid', soc: 'Snapdragon 8 Gen 2' },
  { id: 'galaxy-s21-ultra', brand: 'Samsung', name: 'Galaxy S21 Ultra', type: 'android', year: 2021, priceUSD: 1199, ramGB: 12, screenIn: 6.8, cameraMP: 108, batteryMah: 5000, tier: 'flagship', soc: 'Snapdragon 888' },
  { id: 'galaxy-a54', brand: 'Samsung', name: 'Galaxy A54', type: 'android', year: 2023, priceUSD: 449, ramGB: 8, screenIn: 6.4, cameraMP: 50, batteryMah: 5000, tier: 'mid', soc: 'Exynos 1380' },
  { id: 'galaxy-a34', brand: 'Samsung', name: 'Galaxy A34', type: 'android', year: 2023, priceUSD: 349, ramGB: 6, screenIn: 6.6, cameraMP: 48, batteryMah: 5000, tier: 'mid', soc: 'Exynos 1480' },
  { id: 'galaxy-a14', brand: 'Samsung', name: 'Galaxy A14', type: 'android', year: 2023, priceUSD: 159, ramGB: 4, screenIn: 6.6, cameraMP: 50, batteryMah: 5000, tier: 'entry', soc: 'Snapdragon 680' },
  { id: 'galaxy-zfold5', brand: 'Samsung', name: 'Galaxy Z Fold5', type: 'android', year: 2023, priceUSD: 1799, ramGB: 12, screenIn: 7.6, cameraMP: 50, batteryMah: 4400, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'galaxy-zflip5', brand: 'Samsung', name: 'Galaxy Z Flip5', type: 'android', year: 2023, priceUSD: 1099, ramGB: 8, screenIn: 6.7, cameraMP: 12, batteryMah: 3700, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'pixel-8-pro', brand: 'Google', name: 'Pixel 8 Pro', type: 'android', year: 2023, priceUSD: 999, ramGB: 12, screenIn: 6.7, cameraMP: 50, batteryMah: 5050, tier: 'flagship', soc: 'Tensor G3' },
  { id: 'pixel-8', brand: 'Google', name: 'Pixel 8', type: 'android', year: 2023, priceUSD: 699, ramGB: 8, screenIn: 6.2, cameraMP: 50, batteryMah: 4492, tier: 'mid', soc: 'Tensor G3' },
  { id: 'pixel-7', brand: 'Google', name: 'Pixel 7', type: 'android', year: 2022, priceUSD: 599, ramGB: 8, screenIn: 6.3, cameraMP: 50, batteryMah: 4355, tier: 'mid', soc: 'Tensor G2' },
  { id: 'oneplus-12', brand: 'OnePlus', name: 'OnePlus 12', type: 'android', year: 2024, priceUSD: 999, ramGB: 12, screenIn: 6.82, cameraMP: 50, batteryMah: 5400, tier: 'flagship', soc: 'Snapdragon 8 Gen 3' },
  { id: 'oneplus-11', brand: 'OnePlus', name: 'OnePlus 11', type: 'android', year: 2023, priceUSD: 699, ramGB: 16, screenIn: 6.7, cameraMP: 50, batteryMah: 5000, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'oneplus-10t', brand: 'OnePlus', name: 'OnePlus 10T', type: 'android', year: 2023, priceUSD: 499, ramGB: 12, screenIn: 6.66, cameraMP: 50, batteryMah: 4800, tier: 'mid', soc: 'Snapdragon 8+ Gen 1' },
  { id: 'xiaomi-14', brand: 'Xiaomi', name: 'Xiaomi 14', type: 'android', year: 2024, priceUSD: 999, ramGB: 12, screenIn: 6.36, cameraMP: 50, batteryMah: 4610, tier: 'flagship', soc: 'Snapdragon 8 Gen 3' },
  { id: 'xiaomi-13-pro', brand: 'Xiaomi', name: 'Xiaomi 13 Pro', type: 'android', year: 2023, priceUSD: 899, ramGB: 12, screenIn: 6.73, cameraMP: 50, batteryMah: 4820, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'redmi-note-13', brand: 'Xiaomi', name: 'Redmi Note 13', type: 'android', year: 2024, priceUSD: 299, ramGB: 8, screenIn: 6.67, cameraMP: 108, batteryMah: 5000, tier: 'entry', soc: 'Helio G99 Ultra' },
  { id: 'vivo-x100', brand: 'Vivo', name: 'Vivo X100', type: 'android', year: 2024, priceUSD: 899, ramGB: 16, screenIn: 6.78, cameraMP: 50, batteryMah: 5400, tier: 'flagship', soc: 'Snapdragon 8 Gen 3' },
  { id: 'nothing-phone-2', brand: 'Nothing', name: 'Nothing Phone (2)', type: 'android', year: 2023, priceUSD: 599, ramGB: 12, screenIn: 6.7, cameraMP: 50, batteryMah: 4700, tier: 'mid', soc: 'Snapdragon 8+ Gen 1' },
  { id: 'moto-edge-50-pro', brand: 'Motorola', name: 'Edge 50 Pro', type: 'android', year: 2024, priceUSD: 749, ramGB: 12, screenIn: 6.7, cameraMP: 50, batteryMah: 4500, tier: 'mid', soc: 'Snapdragon 7s Gen 2' },
  { id: 'infinix-note-40', brand: 'Infinix', name: 'Note 40', type: 'android', year: 2024, priceUSD: 239, ramGB: 8, screenIn: 6.67, cameraMP: 108, batteryMah: 5000, tier: 'entry', soc: 'Helio G100 Ultra' },
  { id: 'tecno-pova-5', brand: 'Tecno', name: 'Pova 5', type: 'android', year: 2024, priceUSD: 199, ramGB: 8, screenIn: 6.78, cameraMP: 50, batteryMah: 6000, tier: 'entry', soc: 'Helio G100' },
  { id: 'itel-p55', brand: 'Itel', name: 'P55', type: 'android', year: 2024, priceUSD: 139, ramGB: 4, screenIn: 6.7, cameraMP: 50, batteryMah: 5000, tier: 'entry', soc: 'Unisoc T7200' },
  { id: 'moto-g-power', brand: 'Motorola', name: 'Moto G Power', type: 'android', year: 2024, priceUSD: 229, ramGB: 4, screenIn: 6.5, cameraMP: 50, batteryMah: 5000, tier: 'entry', soc: 'Snapdragon 680' },
  { id: 'redmi-note-13s', brand: 'Xiaomi', name: 'Redmi Note 13S', type: 'android', year: 2024, priceUSD: 279, ramGB: 8, screenIn: 6.6, cameraMP: 108, batteryMah: 5000, tier: 'entry', soc: 'Helio G99 Ultra' },
  { id: 'realme-gt-6', brand: 'Realme', name: 'GT 6', type: 'android', year: 2024, priceUSD: 599, ramGB: 12, screenIn: 6.78, cameraMP: 64, batteryMah: 5500, tier: 'mid', soc: 'Snapdragon 8s Gen 3' },
  { id: 'redmi-note-11', brand: 'Xiaomi', name: 'Redmi Note 11', type: 'android', year: 2022, priceUSD: 219, ramGB: 6, screenIn: 6.43, cameraMP: 108, batteryMah: 5000, tier: 'entry', soc: 'Snapdragon 680' },
  { id: 'oppo-a60', brand: 'Oppo', name: 'A60', type: 'android', year: 2024, priceUSD: 179, ramGB: 8, screenIn: 6.67, cameraMP: 50, batteryMah: 5000, tier: 'entry', soc: 'Snapdragon 680' },
  { id: 'xiaomi-13', brand: 'Xiaomi', name: 'Xiaomi 13', type: 'android', year: 2023, priceUSD: 899, ramGB: 12, screenIn: 6.36, cameraMP: 50, batteryMah: 4500, tier: 'flagship', soc: 'Snapdragon 8 Gen 2' },
  { id: 'samsung-note-20-ultra', brand: 'Samsung', name: 'Galaxy Note 20 Ultra', type: 'android', year: 2020, priceUSD: 1399, ramGB: 12, screenIn: 6.9, cameraMP: 108, batteryMah: 4500, tier: 'flagship', soc: 'Snapdragon 865+' },
];

export const GAMES = {
  phone: {
    flagship: [
      { name: 'PUBG Mobile Ultra', note: 'সর্বোচ্চ সেটিংস ও HDR — মসৃণ' },
      { name: 'Genshin Impact', note: 'উচ্চ সেটিংস — ভালো GPU দরকার' },
      { name: 'Call of Duty Mobile', note: 'সর্বোচ্চ কোয়ালিটি চলবে' },
      { name: 'Honor of Kings', note: 'সর্বোচ্চ FPS সাপোর্ট' },
      { name: 'Honkai: Star Rail', note: 'উচ্চ কোয়ালিটি' },
      { name: 'Asphalt 9', note: 'HD গ্রাফিক্স' },
    ],
    mid: [
      { name: 'PUBG Mobile', note: 'HD/Medium — ঠিকমতো চলবে' },
      { name: 'Free Fire Max', note: 'সর্বোচ্চ FPS' },
      { name: 'Call of Duty Mobile', note: 'High/Medium' },
      { name: 'Mobile Legends', note: 'Max/Extreme — ভালো' },
      { name: 'Asphalt 9', note: 'Medium' },
      { name: 'Genshin Impact', note: 'Low — সীমিত' },
    ],
    entry: [
      { name: 'Free Fire', note: 'Ultra/Smooth — মসৃণ চলবে' },
      { name: 'Mobile Legends', note: 'High' },
      { name: 'Call of Duty Mobile', note: 'Low/Smooth — চলবে' },
      { name: 'Subway Surfers', note: 'সর্বোচ্চ FPS' },
      { name: 'Asphalt 9', note: 'Low — মাঝারি' },
      { name: 'Candy Crush', note: 'আকন' },
    ],
    low: [
      { name: 'Mobile Legends', note: 'Low' },
      { name: 'Free Fire', note: 'Low/Smooth' },
      { name: 'Subway Surfers', note: 'ভালো' },
      { name: 'Candy Crush', note: 'আকন' },
      { name: 'Wordle / 3D', note: 'কোনো সমস্যা নেই' },
    ],
  },
  pc: {
    flagship: [
      { name: 'Elden Ring', note: 'High — মসৃণ চলবে' },
      { name: 'Cyberpunk 2077', note: 'Medium High' },
      { name: 'Valorant', note: 'Ultra' },
      { name: 'GTA V', note: 'Ultra' },
      { name: 'League of Legends', note: 'Max' },
      { name: 'Whittle / Witcher 3', note: 'High' },
    ],
    mid: [
      { name: 'Valorant', note: 'High' },
      { name: 'Dota 2', note: 'Ultra' },
      { name: 'League of Legends', note: 'High' },
      { name: 'Hades', note: 'High' },
      { name: 'Stardew Valley', note: 'Max' },
      { name: 'Minecraft (High)', note: 'ভালো' },
    ],
    entry: [
      { name: 'League of Legends', note: 'Medium' },
      { name: 'Dota 2', note: 'Medium' },
      { name: 'Fortnite', note: 'Low/Medium' },
      { name: 'Minecraft', note: 'Medium' },
      { name: 'Counter-Strike 2', note: 'Low/Medium' },
      { name: 'Stardew Valley', note: 'Max' },
    ],
    low: [
      { name: 'League of Legends', note: 'Low' },
      { name: 'Minecraft', note: 'Low' },
      { name: 'Stardew Valley', note: 'ভালো' },
      { name: 'Roblox', note: 'Low' },
      { name: 'Balatro', note: 'ভালো' },
    ],
  },
};

export const BEST_FOR = {
  flagship: ['ফটোগ্রাফি', 'গেমিং সর্বোচ্চ', 'স্ট্রিমিং', 'প্রোডাক্টিভিটি'],
  mid: ['গেমিং', 'প্রোডাক্টিভিটি', 'স্ট্রিমিং', 'দৈনন্দিন ব্যবহার'],
  entry: ['দৈনন্দিন ব্যবহার', 'স্ট্রিমিং', 'সোশ্যাল/কন্টেন্ট', 'ছাত্রফোন'],
  low: ['দৈনন্দিন', 'ছাত্রফোন', 'ব্রাউজিং/সোশ্যাল'],
};

export const DEVICE_TYPES = {
  iphone: 'iPhone (Apple)',
  ipad: 'iPad',
  android: 'Android',
  ios: 'iPhone/iOS',
  windows: 'Windows PC',
  mac: 'Mac',
  linux: 'Linux',
  other: 'অন্যান্য',
};

export const CONDITION_LABELS = {
  new: 'নতুন',
  'like-new': 'প্রায় নতুন',
  good: 'ভাল',
  fair: 'মাঝারি',
  damaged: 'ক্ষতিগ্রস্ত',
};

/* App themes keyed to health tier for the "verdict" copy */
export const VERDICTS = [
  { min: 85, label: 'বিশেষজ্ঞ মূল্যায়ন: আদর্শ', cls: '', note: 'ডিভাইস খুব ভালো অবস্থায় আছে — সময়মতো সার্ভিস দিতে হবে।' },
  { min: 70, label: 'ভালো অবস্থা', cls: '', note: 'বেশিরভাগ কাজ চালানো চলবে — কিছু অংশ পরীক্ষা করতে পারেন।' },
  { min: 55, label: 'মাঝারি অবস্থা', cls: 'warn', note: 'কিছু অংশ পরীক্ষা করুন — ব্যাটারি ও স্ক্রিন মিলিয়ে দেখুন।' },
  { min: 40, label: 'পুরনো/সমস্যাপূর্ণ', cls: 'warn', note: 'সার্ভিস ও রিপ্লেসমেন্ট বিবেচনা করুন।' },
  { min: 0, label: 'পরিবর্তন করুন', cls: 'danger', note: 'এই ডিভাইস পূর্ণ সম্ভাবনায় নয় — নতুন ডিভাইস বিবেচনা করুন।' },
];
