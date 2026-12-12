import 'dart:math';

// Phone Doctor - phone spec & price database (ported from the web version)
// NOTE: launch prices are APPROXIMATE Bangladesh (BDT) market values and drift
// over time. Edit PHONE_DB to keep the app accurate. `spec` holds factory values
// used to detect possible replaced parts (spec mismatch).

class PhoneSpec {
  final int ram;
  final int storage;
  final String screen; // inches
  final int camera;
  final int battery;
  PhoneSpec({
    required this.ram,
    required this.storage,
    required this.screen,
    required this.camera,
    required this.battery,
  });
}

class Phone {
  final String brand;
  final String name;
  final int year;
  final int launch; // BDT
  final PhoneSpec spec;
  Phone({
    required this.brand,
    required this.name,
    required this.year,
    required this.launch,
    required this.spec,
  });
}

final List<Phone> PHONE_DB = [
  // Samsung
  Phone(brand: "Samsung", name: "Galaxy S21 Ultra", year: 2021, launch: 125000, spec: PhoneSpec(ram: 12, storage: 256, screen: "6.8", camera: 108, battery: 5000)),
  Phone(brand: "Samsung", name: "Galaxy S22 Ultra", year: 2022, launch: 165000, spec: PhoneSpec(ram: 12, storage: 256, screen: "6.8", camera: 108, battery: 5000)),
  Phone(brand: "Samsung", name: "Galaxy S23", year: 2023, launch: 105000, spec: PhoneSpec(ram: 8, storage: 256, screen: "6.1", camera: 50, battery: 3900)),
  Phone(brand: "Samsung", name: "Galaxy A52", year: 2021, launch: 32000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.5", camera: 64, battery: 4500)),
  Phone(brand: "Samsung", name: "Galaxy A53", year: 2022, launch: 38000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.5", camera: 64, battery: 5000)),
  Phone(brand: "Samsung", name: "Galaxy A54", year: 2023, launch: 45000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.4", camera: 50, battery: 5000)),
  Phone(brand: "Samsung", name: "Galaxy A14", year: 2023, launch: 18000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.6", camera: 50, battery: 5000)),
  Phone(brand: "Samsung", name: "Galaxy M13", year: 2022, launch: 16000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.6", camera: 50, battery: 5000)),

  // Xiaomi / Redmi / Poco
  Phone(brand: "Xiaomi", name: "Redmi Note 10", year: 2021, launch: 20000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.43", camera: 48, battery: 5000)),
  Phone(brand: "Xiaomi", name: "Redmi Note 11", year: 2022, launch: 22000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.43", camera: 50, battery: 5000)),
  Phone(brand: "Xiaomi", name: "Redmi Note 12", year: 2023, launch: 26000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.67", camera: 50, battery: 5000)),
  Phone(brand: "Xiaomi", name: "Redmi Note 12 Pro", year: 2023, launch: 35000, spec: PhoneSpec(ram: 8, storage: 256, screen: "6.67", camera: 108, battery: 5000)),
  Phone(brand: "Xiaomi", name: "Poco X3 Pro", year: 2021, launch: 26000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.67", camera: 48, battery: 5160)),
  Phone(brand: "Xiaomi", name: "Poco F3", year: 2021, launch: 30000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.67", camera: 48, battery: 4520)),
  Phone(brand: "Xiaomi", name: "Xiaomi 13", year: 2023, launch: 95000, spec: PhoneSpec(ram: 8, storage: 256, screen: "6.36", camera: 50, battery: 4500)),

  // Realme
  Phone(brand: "Realme", name: "Realme C35", year: 2022, launch: 17000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.6", camera: 50, battery: 5000)),
  Phone(brand: "Realme", name: "Realme C55", year: 2023, launch: 20000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.72", camera: 64, battery: 5000)),
  Phone(brand: "Realme", name: "Realme Narzo 50", year: 2022, launch: 19000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.6", camera: 50, battery: 5000)),
  Phone(brand: "Realme", name: "Realme 11 Pro", year: 2023, launch: 40000, spec: PhoneSpec(ram: 8, storage: 256, screen: "6.7", camera: 100, battery: 5000)),

  // Oppo / Vivo
  Phone(brand: "Oppo", name: "Oppo A57", year: 2022, launch: 18000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.56", camera: 13, battery: 5000)),
  Phone(brand: "Oppo", name: "Oppo F21 Pro", year: 2022, launch: 30000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.43", camera: 64, battery: 4500)),
  Phone(brand: "Vivo", name: "Vivo Y21", year: 2021, launch: 16000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.51", camera: 13, battery: 5000)),
  Phone(brand: "Vivo", name: "Vivo Y27", year: 2023, launch: 20000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.64", camera: 50, battery: 5000)),

  // iPhone
  Phone(brand: "Apple", name: "iPhone 11", year: 2019, launch: 80000, spec: PhoneSpec(ram: 4, storage: 64, screen: "6.1", camera: 12, battery: 3110)),
  Phone(brand: "Apple", name: "iPhone 12", year: 2020, launch: 95000, spec: PhoneSpec(ram: 4, storage: 128, screen: "6.1", camera: 12, battery: 2815)),
  Phone(brand: "Apple", name: "iPhone 13", year: 2021, launch: 110000, spec: PhoneSpec(ram: 4, storage: 128, screen: "6.1", camera: 12, battery: 3240)),
  Phone(brand: "Apple", name: "iPhone 14", year: 2022, launch: 130000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.1", camera: 12, battery: 3279)),

  // Others
  Phone(brand: "OnePlus", name: "OnePlus Nord 2", year: 2021, launch: 40000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.43", camera: 50, battery: 4500)),
  Phone(brand: "Google", name: "Pixel 6", year: 2021, launch: 60000, spec: PhoneSpec(ram: 8, storage: 128, screen: "6.4", camera: 50, battery: 4614)),
  Phone(brand: "Tecno", name: "Tecno Camon 19", year: 2022, launch: 17000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.8", camera: 64, battery: 5000)),
  Phone(brand: "Infinix", name: "Infinix Note 12", year: 2022, launch: 18000, spec: PhoneSpec(ram: 6, storage: 128, screen: "6.7", camera: 50, battery: 5000)),
];

// Estimate a fair USED price (BDT) from launch price, age and condition multiplier (0.5-1.0).
Map<String, dynamic> estimatePrice(Phone p, double conditionMult) {
  final now = DateTime.now();
  double yearsOld = (now.year - p.year).toDouble();
  if (now.month < 5) yearsOld += 0.5;
  if (yearsOld < 0) yearsOld = 0;
  // depreciation: roughly halve value every ~2 years
  final factor = pow(0.62, yearsOld / 2);
  final base = p.launch * factor;
  final price = ((base * conditionMult) / 1000).round() * 1000;
  final low = ((price * 0.9) / 1000).round() * 1000;
  final high = ((price * 1.12) / 1000).round() * 1000;
  return {
    'price': price,
    'low': low,
    'high': high,
    'yearsOld': yearsOld.toStringAsFixed(1),
  };
}

// Compare detected specs against factory spec to flag possible replaced parts.
List<String> checkReplacedParts(Phone p, Map<String, dynamic> d) {
  final flags = <String>[];
  final s = p.spec;
  if (d['ram'] != null && d['ram'] < s.ram) {
    flags.add('RAM কম পাওয়া গেছে (${d['ram']}GB detected vs ${s.ram}GB factory) — সম্ভাব্য রিপ্লেসড/লো-এন্ড ভ্যারিয়েন্ট');
  }
  if (d['storageGB'] != null && d['storageGB'] < s.storage * 0.9) {
    flags.add('স্টোরেজ কম (${d['storageGB']}GB vs ${s.storage}GB factory)');
  }
  if (d['screenInches'] != null) {
    final specInch = double.tryParse(s.screen) ?? 0;
    if (specInch > 0 && (d['screenInches'] - specInch).abs() > 0.4) {
      flags.add('স্ক্রিন সাইজ মিলছে না — সম্ভাব্য রিপ্লেসড ডিসপ্লে');
    }
  }
  if (d['batteryDesign'] != null && d['batteryDesign'] < s.battery * 0.6) {
    flags.add('ব্যাটারি ক্যাপাসিটি কম (${d['batteryDesign']} vs ${s.battery}mAh) — সম্ভাব্য রিপ্লেসড/নন-অরিজিনাল');
  }
  return flags;
}
