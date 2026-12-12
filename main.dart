import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'phone_db.dart';
import 'diagnostics.dart';

void main() => runApp(const PhoneDoctorApp());

class PhoneDoctorApp extends StatefulWidget {
  const PhoneDoctorApp({super.key});
  @override
  State<PhoneDoctorApp> createState() => _PhoneDoctorAppState();
}

class TestItem {
  final String name;
  final String status; // running | pass | warn | fail
  final String detail;
  TestItem({required this.name, required this.status, required this.detail});
}

class _PhoneDoctorAppState extends State<PhoneDoctorApp> {
  int _screen = 0; // 0 home, 1 scan, 2 screentest, 3 report
  Phone? _phone;
  DiagResult _diag = DiagResult();
  bool _pro = false;
  List<TestItem> _tests = [];
  String _brand = '';
  String _modelId = '';
  final int _gridCols = 4;
  final int _gridRows = 6;
  final Set<int> _touchedCells = {};

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then((sp) => setState(() => _pro = sp.getBool('pd_pro') ?? false));
  }

  List<String> get _brands => [...<String>{for (final p in PHONE_DB) p.brand}];
  List<Phone> get _models => PHONE_DB.where((p) => p.brand == _brand).toList();

  void _setTest(String name, String status, String detail) {
    setState(() {
      final i = _tests.indexWhere((t) => t.name == name);
      if (i == -1) {
        _tests.add(TestItem(name: name, status: status, detail: detail));
      } else {
        _tests[i] = TestItem(name: name, status: status, detail: detail);
      }
    });
  }

  Future<void> _wait() => Future.delayed(const Duration(milliseconds: 300));

  Future<void> _start() async {
    if (_modelId.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('আগে ফোনের মডেল সিলেক্ট করুন')));
      return;
    }
    _phone = PHONE_DB.firstWhere((p) => '${p.brand}|${p.name}' == _modelId);
    _tests = [];
    _diag = DiagResult();
    _touchedCells.clear();
    setState(() => _screen = 1);

    _setTest('ডিভাইস আইডেন্টিটি', 'running', 'চলছে…');
    _diag.device = await getDeviceInfo();
    _setTest('ডিভাইস আইডেন্টিটি', 'pass', 'তথ্য সংগ্রহ হয়েছে');
    await _wait();

    _setTest('ব্যাটারি', 'running', 'চলছে…');
    _diag.battery = await getBattery();
    final lvl = _diag.battery?['level'] ?? 100;
    _setTest('ব্যাটারি', lvl < 20 ? 'warn' : 'pass', 'লেভেল $lvl%');
    await _wait();

    _setTest('স্টোরেজ', 'running', 'চলছে…');
    _diag.storage = await getStorage();
    final pct = _diag.storage?['pct'] ?? 0;
    _setTest('স্টোরেজ', pct > 90 ? 'warn' : 'pass',
        '${_diag.storage?['freeGB']?.toStringAsFixed(1)}/${_diag.storage?['totalGB']?.toStringAsFixed(1)} GB');
    await _wait();

    _setTest('নেটওয়ার্ক', 'running', 'চলছে…');
    _diag.network = await getNetwork();
    _setTest('নেটওয়ার্ক', 'pass', _diag.network ?? '');
    await _wait();

    setState(() => _screen = 2);
  }

  void _finishScreenTest() {
    final total = _gridCols * _gridRows;
    final touched = _touchedCells.length;
    _diag.screen = {'touched': touched, 'total': total, 'missed': total - touched};
    final missed = total - touched;
    final st = missed == 0 ? 'pass' : missed <= 2 ? 'warn' : 'fail';
    _setTest('স্ক্রিন ও টাচ', st, '$touched/$total বক্স');

    double penalty = 0;
    final lvl = _diag.battery?['level'] ?? 100;
    if (lvl < 20) {
      penalty += 0.15;
    } else if (lvl < 50) {
      penalty += 0.05;
    }
    final ratio = missed / total;
    if (ratio > 0) penalty += (ratio * 1.5).clamp(0.0, 0.3);
    if (!_diag.sensorOk) penalty += 0.05;
    if (!_diag.cameraOk) penalty += 0.1;
    final pct = _diag.storage?['pct'] ?? 0;
    if (pct > 90) penalty += 0.05;
    _diag.conditionMult = (1 - penalty).clamp(0.5, 1.0);

    final detected = <String, dynamic>{};
    if (_diag.device['ramGB'] != null) detected['ram'] = _diag.device['ramGB'];
    if (_diag.storage != null) detected['storageGB'] = _diag.storage!['totalGB'];
    if (_diag.device['screenInches'] != null) detected['screenInches'] = _diag.device['screenInches'];
    _diag.replacedFlags = _phone != null ? checkReplacedParts(_phone!, detected) : [];

    setState(() => _screen = 3);
  }

  Future<void> _unlockPro() async {
    _pro = true;
    final sp = await SharedPreferences.getInstance();
    await sp.setBool('pd_pro', true);
    setState(() {});
  }

  void _share() {
    final price = _phone != null ? estimatePrice(_phone!, _diag.conditionMult) : null;
    final text = 'Phone Doctor রিপোর্ট\nমডেল: ${_phone != null ? '${_phone!.brand} ${_phone!.name}' : 'N/A'}\n'
        'কন্ডিশন: ${(_diag.conditionMult * 100).round()}%'
        '${_pro && price != null ? '\nন্যায্য দাম: ৳ ${_format(price['price'] as int)}' : ''}';
    Share.share(text);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Phone Doctor',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        primaryColor: const Color(0xFF0D9488),
        colorScheme: ColorScheme.dark(primary: const Color(0xFF0D9488), secondary: const Color(0xFFD4A017)),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF0D9488)),
        ),
      ),
      home: Scaffold(
        appBar: AppBar(title: const Text('🩺 Phone Doctor'), backgroundColor: const Color(0xFF0D9488)),
        body: _screen == 0
            ? _buildHome()
            : _screen == 1
                ? _buildScan()
                : _screen == 2
                    ? _buildScreenTest()
                    : _buildReport(),
      ),
    );
  }

  Widget _buildHome() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(children: [
        _card('১. ফোনটি সিলেক্ট করুন', [
          DropdownButtonFormField<String>(
            value: _brand.isEmpty ? null : _brand,
            hint: const Text('ব্র্যান্ড'),
            items: _brands.map((b) => DropdownMenuItem(value: b, child: Text(b))).toList(),
            onChanged: (v) => setState(() {
              _brand = v!;
              _modelId = '';
            }),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _modelId.isEmpty ? null : _modelId,
            hint: const Text('মডেল'),
            items: _models
                .map((m) => DropdownMenuItem(value: '${m.brand}|${m.name}', child: Text('${m.name} (${m.year})')))
                .toList(),
            onChanged: (v) => setState(() => _modelId = v!),
          ),
        ]),
        _card('২. স্ক্যান শুরু করুন', [
          const Text('ফোনের মডেল, RAM, স্ক্রিন, ব্যাটারি, স্টোরেজ, নেটওয়ার্ক ও টাচ পরীক্ষা করবে।',
              style: TextStyle(color: Colors.grey)),
          const SizedBox(height: 12),
          ElevatedButton(onPressed: _start, child: const Text('🔍 ফুল স্ক্যান শুরু করুন')),
        ]),
        _card('💎 Phone Doctor Pro', [
          const Text('Pro-তে: নির্ভুল দাম + রেঞ্জ, রিপ্লেসড পার্টস অ্যালার্ট, শেয়ার/এক্সপোর্ট।',
              style: TextStyle(color: Colors.grey)),
          const SizedBox(height: 12),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFD4A017)),
            onPressed: _pro ? null : _unlockPro,
            child: Text(_pro ? '✅ Pro অ্যাক্টিভ' : 'Pro আনলক করুন'),
          ),
        ]),
      ]),
    );
  }

  Widget _card(String title, List<Widget> children) => Card(
        color: const Color(0xFF1E293B),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 8),
            ...children,
          ]),
        ),
      );

  Widget _buildScan() {
    return Column(children: [
      const Padding(padding: EdgeInsets.all(16), child: Text('স্ক্যান চলছে…', style: TextStyle(fontSize: 18))),
      Expanded(
        child: ListView(
          children: _tests
              .map((t) => ListTile(
                    leading: Icon(_iconFor(t.status), color: _colorFor(t.status)),
                    title: Text(t.name),
                    subtitle: Text(t.detail, style: const TextStyle(color: Colors.grey)),
                  ))
              .toList(),
        ),
      ),
    ]);
  }

  IconData _iconFor(String s) =>
      s == 'pass' ? Icons.check_circle : s == 'warn' ? Icons.warning : s == 'fail' ? Icons.error : Icons.hourglass_empty;
  Color _colorFor(String s) =>
      s == 'pass' ? Colors.green : s == 'warn' ? Colors.orange : s == 'fail' ? Colors.red : Colors.grey;

  Widget _buildScreenTest() {
    final total = _gridCols * _gridRows;
    return Column(children: [
      const Padding(
          padding: EdgeInsets.all(12),
          child: Text('স্ক্রিন টেস্ট: সবুজ বক্সগুলোতে একবার করে টাচ করুন', style: TextStyle(fontSize: 15))),
      Expanded(
        child: GridView.count(
          crossAxisCount: _gridCols,
          padding: const EdgeInsets.all(8),
          mainAxisSpacing: 4,
          crossAxisSpacing: 4,
          children: List.generate(total, (i) {
            final touched = _touchedCells.contains(i);
            return GestureDetector(
              onTap: () => setState(() => _touchedCells.add(i)),
              child: Container(
                decoration: BoxDecoration(
                  color: touched ? Colors.teal.shade800 : Colors.black,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Center(child: Text(touched ? '✓' : '', style: const TextStyle(color: Colors.white))),
              ),
            );
          }),
        ),
      ),
      Padding(
        padding: const EdgeInsets.all(12),
        child: Column(children: [
          const Text('ম্যানুয়াল চেক (এই ডিভাইসে অটো-ডিটেক্ট সাপোর্ট নাও থাকতে পারে):',
              style: TextStyle(color: Colors.grey, fontSize: 13)),
          const SizedBox(height: 8),
          Row(children: [
            Expanded(
              child: FilterChip(
                label: const Text('ক্যামেরা ঠিক আছে'),
                selected: _diag.cameraOk,
                onSelected: (v) => setState(() => _diag.cameraOk = v),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: FilterChip(
                label: const Text('সেন্সর ঠিক আছে'),
                selected: _diag.sensorOk,
                onSelected: (v) => setState(() => _diag.sensorOk = v),
              ),
            ),
          ]),
          const SizedBox(height: 8),
          ElevatedButton(onPressed: _finishScreenTest, child: const Text('টেস্ট শেষ')),
        ]),
      ),
    ]);
  }

  Widget _buildReport() {
    final price = _phone != null ? estimatePrice(_phone!, _diag.conditionMult) : null;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(children: [
        const Text('📋 ডায়াগনস্টিক রিপোর্ট', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        _section('📱 ফোন তথ্য', [
          _row('মডেল', _phone != null ? '${_phone!.brand} ${_phone!.name}' : 'সিলেক্ট করা হয়নি'),
          if (_diag.device['brand'] != null) _row('ব্র্যান্ড (ডিভাইস)', _diag.device['brand']),
          if (_diag.device['model'] != null) _row('মডেল (ডিভাইস)', _diag.device['model']),
          _row('CPU কোর', '${_diag.device['cores'] ?? '?'}'),
          if (_diag.device['ramGB'] != null) _row('RAM', '${(_diag.device['ramGB'] as double).toStringAsFixed(1)} GB'),
          if (_diag.device['resolution'] != null) _row('রেজোলিউশন', _diag.device['resolution']),
        ]),
        _section('🧪 পরীক্ষার ফল', [
          if (_diag.battery != null)
            _row('ব্যাটারি', '${_diag.battery!['level']}% (চার্জিং: ${_diag.battery!['charging'] ? 'হ্যাঁ' : 'না'})'),
          if (_diag.screen != null)
            _row('স্ক্রিন টাচ',
                '${_diag.screen!['touched']}/${_diag.screen!['total']} বক্স, মিস ${_diag.screen!['missed']}',
                _diag.screen!['missed'] == 0 ? 'ok' : 'warn'),
          _row('ক্যামেরা', _diag.cameraOk ? 'ঠিক আছে' : 'সমস্যা', _diag.cameraOk ? 'ok' : 'bad'),
          _row('সেন্সর', _diag.sensorOk ? 'ঠিক আছে' : 'সমস্যা', _diag.sensorOk ? 'ok' : 'bad'),
          if (_diag.storage != null)
            _row('স্টোরেজ',
                '${_diag.storage!['freeGB'].toStringAsFixed(1)}/${_diag.storage!['totalGB'].toStringAsFixed(1)} GB (${_diag.storage!['pct']}%)',
                _diag.storage!['pct'] > 90 ? 'warn' : 'ok'),
          if (_diag.network != null) _row('নেটওয়ার্ক', _diag.network!),
        ]),
        _section('🔧 রিপ্লেসড পার্টস চেক', _pro
            ? (_diag.replacedFlags.isEmpty
                ? const [Text('✅ কোনো রিপ্লেসড পার্টস সনাক্ত হয়নি', style: TextStyle(color: Colors.grey))]
                : _diag.replacedFlags.map((f) => _row('⚠️', f, 'warn')).toList())
            : const [Text('🔒 Pro আনলক করলে বিস্তারিত দেখবেন।', style: TextStyle(color: Colors.grey))]),
        if (_phone != null)
          _section('💰 ন্যায্য দাম (আনুমানিক)', [
            if (_pro && price != null) ...[
              Center(
                  child: Text('৳ ${_format(price['price'] as int)}',
                      style: const TextStyle(fontSize: 30, fontWeight: FontWeight.bold, color: Color(0xFFD4A017)))),
              Center(child: Text('রেঞ্জ: ৳ ${_format(price['low'] as int)} – ৳ ${_format(price['high'] as int)}',
                  style: const TextStyle(color: Colors.grey))),
              Center(
                  child: Text('আনুমানিক বয়স: ${price['yearsOld']} বছর • কন্ডিশন: ${(_diag.conditionMult * 100).round()}%',
                      style: const TextStyle(color: Colors.grey))),
            ] else
              const Center(
                  child: Text('🔒 Pro আনলক করলে নির্ভুল দাম + রেঞ্জ', style: TextStyle(color: Colors.grey))),
          ]),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(child: ElevatedButton(onPressed: _share, child: const Text('শেয়ার'))),
          const SizedBox(width: 8),
          Expanded(child: ElevatedButton(onPressed: () => setState(() => _screen = 0), child: const Text('↺ নতুন স্ক্যান'))),
        ]),
      ]),
    );
  }

  Widget _section(String title, List<Widget> children) => Card(
        color: const Color(0xFF1E293B),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
            const SizedBox(height: 8),
            ...children,
          ]),
        ),
      );

  Widget _row(String k, String v, [String cls = '']) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Expanded(child: Text(k, style: const TextStyle(color: Colors.grey))),
          Expanded(
              child: Text(v,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                      color: cls == 'ok'
                          ? Colors.green
                          : cls == 'warn'
                              ? Colors.orange
                              : cls == 'bad'
                                  ? Colors.red
                                  : Colors.white))),
        ]),
      );

  String _format(int n) => n.toString().replaceAllMapped(RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'), (m) => '${m[1]},');
}
