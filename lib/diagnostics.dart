// Phone Doctor - diagnostics using ONLY cross-platform Flutter plugins so the
// same codebase builds on Android, iOS and Windows without errors.
// (Camera/sensor auto-detection is a manual self-check in the UI because those
//  hardware plugins do not support desktop builds.)

import 'dart:io';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:battery_plus/battery_plus.dart';
import 'package:disk_space/disk_space.dart';
import 'package:connectivity_plus/connectivity_plus.dart';

class DiagResult {
  Map<String, dynamic> device = <String, dynamic>{};
  Map<String, dynamic>? battery;
  Map<String, dynamic>? storage;
  String? network;
  Map<String, dynamic>? screen;
  bool cameraOk = true; // manual self-check
  bool sensorOk = true; // manual self-check
  List<String> replacedFlags = <String>[];
  double conditionMult = 1.0;
}

Future<Map<String, dynamic>> getDeviceInfo() async {
  final d = <String, dynamic>{};
  d['platform'] = Platform.operatingSystem;
  d['cores'] = Platform.numberOfProcessors;
  try {
    final di = DeviceInfoPlugin();
    if (Platform.isAndroid) {
      final a = await di.androidInfo;
      d['brand'] = a.brand;
      d['model'] = a.model;
      if (a.totalMemory != null) d['ramGB'] = a.totalMemory! / 1e9;
      d['resolution'] = '${a.displayMetrics.widthPx}x${a.displayMetrics.heightPx}';
      if (a.displayMetrics.densityDpi > 0) {
        d['screenInches'] = a.displayMetrics.widthPx / a.displayMetrics.densityDpi;
      }
    } else if (Platform.isIOS) {
      final i = await di.iosInfo;
      d['brand'] = 'Apple';
      d['model'] = i.model;
      if (i.screenSize != null) {
        d['resolution'] = '${i.screenSize!.width.round()}x${i.screenSize!.height.round()}';
      }
    } else if (Platform.isWindows) {
      final w = await di.windowsInfo;
      d['brand'] = 'Windows';
      d['model'] = w.computerName;
    }
  } catch (_) {
    // ignore - device info is best-effort
  }
  return d;
}

Future<Map<String, dynamic>> getBattery() async {
  try {
    final b = Battery();
    final level = await b.batteryLevel;
    final state = await b.batteryState;
    return {
      'level': level,
      'charging': state == BatteryState.charging || state == BatteryState.full,
    };
  } catch (_) {
    return {'level': 100, 'charging': false, 'error': true};
  }
}

Future<Map<String, dynamic>> getStorage() async {
  try {
    final total = (await DiskSpace.getTotalSpace) ?? 0.0;
    final free = (await DiskSpace.getFreeSpace) ?? 0.0;
    final pct = total > 0 ? (((total - free) / total) * 100).round() : 0;
    return {'totalGB': total / 1e9, 'freeGB': free / 1e9, 'pct': pct};
  } catch (_) {
    return {'totalGB': 0.0, 'freeGB': 0.0, 'pct': 0};
  }
}

Future<String> getNetwork() async {
  try {
    final r = await Connectivity().checkConnectivity();
    final first = r.isNotEmpty ? r.first : null;
    return first?.name ?? 'unknown';
  } catch (_) {
    return 'unknown';
  }
}
