import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:url_launcher/url_launcher.dart';

const fcnGreen = Color(0xFF0A683B);
const fcnGreenDark = Color(0xFF063E23);
const fcnCrimson = Color(0xFFC8231A);
const fcnRed = Color(0xFF16A34A);
const fcnMint = Color(0xFFE6F4EB);
const fcnCream = Color(0xFFF4F8F5);
const fcnInk = Color(0xFF112318);
const fcnMuted = Color(0xFF52645A);
const fellowshipLink = 'https://chat.whatsapp.com/HZIpZMMkABy7boeVaQ1pJf?s=sw&p=a&iam=2';

String optimizedCloudinary(String url, int width) {
  if (!url.contains('/image/upload/')) return url;
  return url.replaceFirst('/image/upload/', '/image/upload/f_auto,q_auto:good,w_$width,c_limit/');
}

String fcnWhatsAppUrl(String phone, [String? name]) {
  var digits = phone.replaceAll(RegExp(r'\D'), '');
  if (digits.startsWith('0')) digits = '234${digits.substring(1)}';
  final target = (name ?? '').trim();
  final msg = target.isNotEmpty
      ? "Hello $target, I'm reaching out to you from the FCN Unimaid app."
      : "Hello, I'm reaching out to you from the FCN Unimaid app.";
  return 'https://wa.me/$digits?text=${Uri.encodeComponent(msg)}';
}


bool validRegistration(String value) => RegExp(r'^\d{2}/01/06/\d{4}$').hasMatch(value.trim().toUpperCase());
String memberEmail(String reg) => '${reg.trim().toUpperCase().replaceAll('/', '-')}@members.fcnunimaid.invalid';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Safe public client configuration defaults for release builds. Build-time
  // dart-defines can override these, but missing CI variables won't break auth.
  const url = String.fromEnvironment('SUPABASE_URL', defaultValue: 'https://wezlzxlzuumudhyqnrdq.supabase.co');
  const key = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY', defaultValue: 'sb_publishable_NxpGmnkPxLY5pOw9G9Y9sw_UEJHcSnu');
  if (url.isNotEmpty && key.isNotEmpty) {
    try { await Supabase.initialize(url: url, anonKey: key); } catch (_) { /* show a friendly setup state in-app */ }
  }
  runApp(const FcnApp());
}

class FcnApp extends StatelessWidget {
  const FcnApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'FCN Unimaid', debugShowCheckedModeBanner: false,
    theme: ThemeData(useMaterial3: true, scaffoldBackgroundColor: fcnCream,
      colorScheme: ColorScheme.fromSeed(seedColor: fcnGreen, primary: fcnGreen, secondary: fcnRed),
      appBarTheme: const AppBarTheme(backgroundColor: fcnCream, foregroundColor: fcnInk, elevation: 0, centerTitle: false),
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: Colors.white,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 17),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Color(0xFFDDE6DD))),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Color(0xFFDDE6DD))),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: fcnGreen, width: 1.5))),
      filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: fcnGreen, foregroundColor: Colors.white, minimumSize: const Size.fromHeight(54), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)), textStyle: const TextStyle(fontWeight: FontWeight.w700))),
      textTheme: const TextTheme(
        headlineLarge: TextStyle(fontSize: 30, fontWeight: FontWeight.w800, height: 1.12, letterSpacing: -0.6, color: fcnInk),
        headlineMedium: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, height: 1.18, letterSpacing: -0.4, color: fcnInk),
        headlineSmall: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, height: 1.24, letterSpacing: -0.3, color: fcnInk),
        titleLarge: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, height: 1.28, color: fcnInk),
        titleMedium: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, height: 1.35, color: fcnInk),
        bodyLarge: TextStyle(fontSize: 15, height: 1.55, color: fcnInk),
        bodyMedium: TextStyle(fontSize: 14, height: 1.5, color: fcnInk),
        bodySmall: TextStyle(fontSize: 12, height: 1.45, color: fcnMuted),
        labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, letterSpacing: 0.1),
      ),
    ),
    home: const WelcomeScreen(),
  );
}

class FcnSkeletonBox extends StatefulWidget {
  final double? width;
  final double height;
  final double radius;
  final Color? color;
  const FcnSkeletonBox({super.key, this.width, this.height = 14, this.radius = 10, this.color});
  @override
  State<FcnSkeletonBox> createState() => _FcnSkeletonBoxState();
}

class _FcnSkeletonBoxState extends State<FcnSkeletonBox> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;
  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 1050))..repeat(reverse: true);
  }
  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }
  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _ctrl,
    builder: (context, _) {
      final base = widget.color ?? const Color(0xFFE3ECE5);
      final highlight = widget.color != null ? widget.color!.withOpacity(0.45) : const Color(0xFFF1F6F2);
      return Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: Color.lerp(base, highlight, _ctrl.value),
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      );
    },
  );
}

class FcnSkeletonList extends StatelessWidget {
  final int count;
  const FcnSkeletonList({super.key, this.count = 4});
  @override
  Widget build(BuildContext context) => ListView.separated(
    padding: const EdgeInsets.all(16),
    itemCount: count,
    separatorBuilder: (_, __) => const SizedBox(height: 12),
    itemBuilder: (context, _) => Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: const Color(0xFFE1E8DF))),
      child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        FcnSkeletonBox(width: 96, height: 18, radius: 999),
        SizedBox(height: 12),
        FcnSkeletonBox(width: 220, height: 16),
        SizedBox(height: 8),
        FcnSkeletonBox(height: 12),
        SizedBox(height: 6),
        FcnSkeletonBox(width: 170, height: 12),
      ]),
    ),
  );
}

class FcnSkeletonCards extends StatelessWidget {
  final int count;
  const FcnSkeletonCards({super.key, this.count = 4});
  @override
  Widget build(BuildContext context) => ListView.separated(
    padding: const EdgeInsets.all(16),
    itemCount: count,
    separatorBuilder: (_, __) => const SizedBox(height: 12),
    itemBuilder: (context, _) => Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20), border: Border.all(color: const Color(0xFFE1E8DF))),
      child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        FcnSkeletonBox(width: 150, height: 18),
        SizedBox(height: 10),
        FcnSkeletonBox(height: 12),
        SizedBox(height: 6),
        FcnSkeletonBox(width: 210, height: 12),
        SizedBox(height: 12),
        FcnSkeletonBox(width: 130, height: 12),
      ]),
    ),
  );
}

class FcnSkeletonProfile extends StatelessWidget {
  const FcnSkeletonProfile({super.key});
  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(16),
    children: [
      const FcnSkeletonBox(height: 175, radius: 24),
      const SizedBox(height: 12),
      Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(22), border: Border.all(color: const Color(0xFFE1E8DF))),
        child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            FcnSkeletonBox(width: 82, height: 82, radius: 41),
            SizedBox(width: 14),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              FcnSkeletonBox(width: 170, height: 20),
              SizedBox(height: 8),
              FcnSkeletonBox(width: 120, height: 12),
            ])),
          ]),
          SizedBox(height: 16),
          FcnSkeletonBox(height: 12),
          SizedBox(height: 8),
          FcnSkeletonBox(width: 220, height: 12),
        ]),
      ),
      const SizedBox(height: 14),
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: const Color(0xFFE1E8DF))),
        child: const Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          FcnSkeletonBox(width: 160, height: 14),
          SizedBox(height: 12),
          FcnSkeletonBox(width: 210, height: 12),
          SizedBox(height: 12),
          FcnSkeletonBox(width: 180, height: 12),
        ]),
      ),
    ],
  );
}

class FcnMark extends StatelessWidget {
  final double size;
  const FcnMark({super.key, this.size = 44});
  @override
  Widget build(BuildContext context) => SizedBox(
    width: size,
    height: size,
    child: Image.asset(
      'assets/fcn_logo.png',
      width: size,
      height: size,
      fit: BoxFit.contain,
      errorBuilder: (_, __, ___) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: fcnGreen,
          borderRadius: BorderRadius.circular(size * .28),
          border: Border.all(color: fcnMint, width: 1.5),
        ),
        child: Center(
          child: Text('FCN', style: TextStyle(color: Colors.white, fontSize: size * .29, fontWeight: FontWeight.w800)),
        ),
      ),
    ),
  );
}

class BrandRow extends StatelessWidget {
  const BrandRow({super.key});
  @override
  Widget build(BuildContext context) => Row(children: const [
    FcnMark(), SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('FCN Unimaid', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: fcnInk, letterSpacing: -0.3)),
      SizedBox(height: 2), Text('Fellowship of Christian Nurses', style: TextStyle(fontSize: 12, color: fcnMuted, fontWeight: FontWeight.w500)),
    ])),
  ]);
}

class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});
  @override State<WelcomeScreen> createState() => _WelcomeScreenState();
}
class _WelcomeScreenState extends State<WelcomeScreen> {
  final PageController controller = PageController();
  int page = 0;
  final slides = const [
    ('Growing in faith.\nServing with love.','A Christ-centred nursing family growing in compassion, knowledge and fellowship.', null, 'assets/images/hero-fellowship.jpg'),
    ('Learn. Practice.\nBecome excellent.','Explore level-based study resources and untimed CBT practice with answers and explanations.', Icons.menu_book_rounded, 'assets/images/unit-academics.jpg'),
    ('Connect. Encourage.\nServe together.','Meet fellowship members, follow events, share encouragement and stay connected with FCN UNIMAID.', Icons.people_alt_rounded, 'assets/images/community-alumni.jpg'),
  ];
  void finish() => Navigator.push(context, MaterialPageRoute(builder: (_) => const SignInScreen()));
  @override void dispose() { controller.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Column(children: [
    Padding(padding: const EdgeInsets.fromLTRB(22,18,22,10),child: Row(children: [const Expanded(child: BrandRow()),TextButton(onPressed: finish,child: const Text('Skip'))])),
    Expanded(child: PageView.builder(controller:controller,itemCount:slides.length,onPageChanged:(v)=>setState(()=>page=v),itemBuilder:(context,index){
      final slide=slides[index];
      final slideIcon = slide.$3;
      final bgAsset = slide.$4;
      return Padding(padding: const EdgeInsets.fromLTRB(22,18,22,14),child: Column(children:[
        Expanded(child: Container(width:double.infinity,decoration:BoxDecoration(gradient:const LinearGradient(begin:Alignment.topLeft,end:Alignment.bottomRight,colors:[fcnGreen,fcnGreenDark]),borderRadius:BorderRadius.circular(32),boxShadow:const [BoxShadow(color:Color(0x28063E23),blurRadius:28,offset:Offset(0,14))]),child:ClipRRect(borderRadius:BorderRadius.circular(32),child:Stack(fit:StackFit.expand,children:[
          Image.asset(bgAsset,fit:BoxFit.cover,errorBuilder:(_,__,___)=>const SizedBox.shrink()),
          Container(decoration:const BoxDecoration(gradient:LinearGradient(begin:Alignment.topCenter,end:Alignment.bottomCenter,colors:[Color(0x55063E23),Color(0xD9052414)]))),
          Positioned(right:-60,top:-75,child:Container(width:260,height:260,decoration:BoxDecoration(shape:BoxShape.circle,border:Border.all(color:Colors.white24,width:1)))),
          Positioned(left:-50,bottom:-100,child:Container(width:230,height:230,decoration:BoxDecoration(shape:BoxShape.circle,border:Border.all(color:Colors.white24,width:1)))),
          Center(child:Container(width:144,height:144,decoration:BoxDecoration(color:Colors.white.withOpacity(.16),borderRadius:BorderRadius.circular(36),border:Border.all(color:Colors.white.withOpacity(.28)),boxShadow:const [BoxShadow(color:Color(0x33000000),blurRadius:28,offset:Offset(0,12))]),child:Center(child: slideIcon == null ? const FcnMark(size: 102) : Icon(slideIcon, color: Colors.white, size: 64)))),
          const Positioned(left:24,bottom:22,child:Text('Faith · Knowledge · Service',style:TextStyle(color:Color(0xFFDDF4E4),fontSize:12,letterSpacing:.2,fontWeight:FontWeight.w600))),
        ])))),
        const SizedBox(height:26),Align(alignment:Alignment.centerLeft,child:Text(slide.$1,style:const TextStyle(fontSize:30,height:1.1,fontWeight:FontWeight.w800,color:fcnInk,letterSpacing:-.6))),
        const SizedBox(height:12),Align(alignment:Alignment.centerLeft,child:Text(slide.$2,style:const TextStyle(fontSize:14,height:1.65,color:fcnMuted))),
      ]));
    })),
    Padding(padding:const EdgeInsets.fromLTRB(22,8,22,22),child:Row(children:[
      Row(children:List.generate(slides.length,(i)=>AnimatedContainer(duration:const Duration(milliseconds:220),margin:const EdgeInsets.only(right:6),width:page==i?27:7,height:7,decoration:BoxDecoration(color:page==i?fcnGreen:const Color(0xFFD5E5D9),borderRadius:BorderRadius.circular(20))))),
      const Spacer(),
      SizedBox(width:150,child:FilledButton(onPressed:()=>page<slides.length-1?controller.nextPage(duration:const Duration(milliseconds:280),curve:Curves.easeOut):finish(),child:Text(page<slides.length-1?'Next  →':'Get started  →'))),
    ])),
    TextButton(onPressed:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>const RegisterScreen())),child:const Text('New member? Create account')),
    const SizedBox(height:8),
  ])));
}

class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});
  @override State<SignInScreen> createState() => _SignInScreenState();
}
class _SignInScreenState extends State<SignInScreen> {
  final reg = TextEditingController(), password = TextEditingController();
  bool busy = false, hide = true;
  String error = '';
  @override void dispose() { reg.dispose(); password.dispose(); super.dispose(); }
  Future<void> submit() async {
    final raw = reg.text.trim();
    if (raw.isEmpty) { setState(() => error = 'Enter your registered name or registration number (NN/01/06/NNNN).'); return; }
    if (password.text.isEmpty) { setState(() => error = 'Enter your password.'); return; }
    if (!Supabase.instance.isInitialized) { setState(() => error = 'App configuration is incomplete. Please contact the fellowship administrator.'); return; }
    setState(() { busy = true; error = ''; });
    try {
      final isReg = validRegistration(raw);
      if (isReg) {
        await Supabase.instance.client.auth.signInWithPassword(email: memberEmail(raw.toUpperCase()), password: password.text);
      } else if (raw.contains('@')) {
        await Supabase.instance.client.auth.signInWithPassword(email: raw, password: password.text);
      } else {
        final res = await Supabase.instance.client.functions.invoke('fcn-exco-auth', body: {
          'action': 'login',
          'mode': 'member',
          'identifier': raw,
          'password': password.text,
        });
        final data = res.data;
        if (res.status >= 200 && res.status < 300 && data is Map && data['success'] == true && data['session'] is Map) {
          final refresh = data['session']['refresh_token']?.toString() ?? '';
          await Supabase.instance.client.auth.setSession(refresh);
        } else {
          final msg = data is Map ? (data['error'] ?? 'Invalid name or password.').toString() : 'Sign in failed.';
          if (mounted) setState(() { error = msg; busy = false; });
          return;
        }
      }
      if (mounted) Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (_) => const MemberDashboard()), (_) => false);
    } on AuthException catch (e) { if (mounted) setState(() => error = e.message); }
      catch (_) { if (mounted) setState(() => error = 'Could not sign in. Check your connection and try again.'); }
    if (mounted) setState(() => busy = false);
  }
  @override
  Widget build(BuildContext context) => AuthScaffold(title: 'Welcome back', subtitle: 'Sign in with your registered name or registration number', child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    TextField(controller: reg, keyboardType: TextInputType.text, decoration: const InputDecoration(labelText: 'Registered name or Reg. number', hintText: 'Full name or NN/01/06/NNNN', prefixIcon: Icon(Icons.badge_outlined))),
    const SizedBox(height: 14), TextField(controller: password, obscureText: hide, decoration: InputDecoration(labelText: 'Password', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(onPressed: () => setState(() => hide = !hide), icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined)))),
    if (error.isNotEmpty) ErrorBanner(error), const SizedBox(height: 18),
    FilledButton(onPressed: busy ? null : submit, child: Text(busy ? 'Signing in…' : 'Sign in')),
    const SizedBox(height: 10), TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RegisterScreen())), child: const Text('New to FCN? Register here')),
    TextButton.icon(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ExcoPortalLoginScreen())), icon: const Icon(Icons.admin_panel_settings_outlined, size: 18), label: const Text('EXCO Administration Portal')),
    TextButton.icon(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AboutFcnScreen())), icon: const Icon(Icons.info_outline, size: 18), label: const Text('Public Access · About FCN & Units')),
  ]));
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});
  @override State<RegisterScreen> createState() => _RegisterScreenState();
}
class _RegisterScreenState extends State<RegisterScreen> {
  final name = TextEditingController(), reg = TextEditingController(), phone = TextEditingController(), password = TextEditingController();
  String error = '', success = '', level = '100';
  bool busy = false, hide = true;
  @override void dispose() { name.dispose(); reg.dispose(); phone.dispose(); password.dispose(); super.dispose(); }
  Future<void> submit() async {
    if (name.text.trim().length < 3) { setState(() => error = 'Please enter your full name.'); return; }
    if (!validRegistration(reg.text)) { setState(() => error = 'Enter the format NN/01/06/NNNN.'); return; }
    if (phone.text.trim().length < 7) { setState(() => error = 'Enter a valid contact number.'); return; }
    if (password.text.length < 8) { setState(() => error = 'Use a password with at least 8 characters.'); return; }
    if (!Supabase.instance.isInitialized) { setState(() => error = 'App configuration is incomplete. Please contact the fellowship administrator.'); return; }
    setState(() { busy = true; error = ''; success = ''; });
    try {
      final response = await Supabase.instance.client.functions.invoke('fcn-register-member', body: {
        'registration_number': reg.text.trim().toUpperCase(), 'display_name': name.text.trim(),
        'phone': phone.text.trim(), 'current_level': level, 'password': password.text,
      });
      final data = response.data;
      if (response.status >= 200 && response.status < 300 && data is Map && data['success'] == true) {
        if (mounted) setState(() => success = 'Account created. You can now sign in.');
      } else { if (mounted) setState(() => error = data is Map ? (data['error'] ?? data['message'] ?? 'Registration failed').toString() : 'Registration failed.'); }
    } catch (_) { if (mounted) setState(() => error = 'Registration failed. Check your connection and try again.'); }
    if (mounted) setState(() => busy = false);
  }
  @override
  Widget build(BuildContext context) => AuthScaffold(title: 'Join the fellowship', subtitle: 'Create your FCN member account', child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    TextField(controller: name, textCapitalization: TextCapitalization.words, decoration: const InputDecoration(labelText: 'Full name', prefixIcon: Icon(Icons.person_outline))),
    const SizedBox(height: 12), TextField(controller: reg, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Registration number', hintText: 'NN/01/06/NNNN', prefixIcon: Icon(Icons.badge_outlined))),
    const SizedBox(height: 12), TextField(controller: phone, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone / WhatsApp number', prefixIcon: Icon(Icons.phone_outlined))),
    const SizedBox(height: 12), DropdownButtonFormField<String>(value: level, decoration: const InputDecoration(labelText: 'Current nursing level', prefixIcon: Icon(Icons.school_outlined)), items: ['100','200','300','400','500'].map((v) => DropdownMenuItem(value: v, child: Text('$v Level'))).toList(), onChanged: (v) => setState(() => level = v ?? '100')),
    const SizedBox(height: 8), const Text('You can update your level from your profile after promotion. Fellowship administrators can also manage member levels.', style: TextStyle(color: fcnMuted, fontSize: 12, height: 1.5)),
    const SizedBox(height: 12), TextField(controller: password, obscureText: hide, decoration: InputDecoration(labelText: 'Password (8+ characters)', prefixIcon: const Icon(Icons.lock_outline), suffixIcon: IconButton(onPressed: () => setState(() => hide = !hide), icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined)))),
    if (error.isNotEmpty) ErrorBanner(error), if (success.isNotEmpty) SuccessBanner(success), const SizedBox(height: 16),
    FilledButton(onPressed: busy ? null : submit, child: Text(busy ? 'Creating account…' : 'Create account')),
    TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SignInScreen())), child: const Text('Already a member? Sign in')),
  ]));
}

class AuthScaffold extends StatelessWidget {
  final String title, subtitle; final Widget child;
  const AuthScaffold({super.key, required this.title, required this.subtitle, required this.child});
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: ListView(padding: const EdgeInsets.fromLTRB(22, 20, 22, 30), children: [
    const BrandRow(), const SizedBox(height: 28), IconButton(alignment: Alignment.centerLeft, onPressed: () => Navigator.maybePop(context), icon: const Icon(Icons.arrow_back)),
    Container(padding: const EdgeInsets.all(22), decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(24), border: Border.all(color: const Color(0xFFE1E8DF)), boxShadow: const [BoxShadow(color: Color(0x10003B21), blurRadius: 25, offset: Offset(0, 10))]),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text(title, style: const TextStyle(fontSize: 27, fontWeight: FontWeight.w800, color: fcnGreenDark, letterSpacing: -.7)),
        const SizedBox(height: 7), Text(subtitle, style: const TextStyle(color: fcnMuted, fontSize: 12)), const SizedBox(height: 24), child,
      ])),
  ])));
}

class ErrorBanner extends StatelessWidget {
  final String message; const ErrorBanner(this.message, {super.key});
  @override Widget build(BuildContext context) => Container(margin: const EdgeInsets.only(top: 14), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: const Color(0xFFFFF0ED), borderRadius: BorderRadius.circular(12)), child: Text(message, style: const TextStyle(color: Color(0xFF9A3025), fontSize: 12)));
}
class SuccessBanner extends StatelessWidget {
  final String message; const SuccessBanner(this.message, {super.key});
  @override Widget build(BuildContext context) => Container(margin: const EdgeInsets.only(top: 14), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: fcnMint, borderRadius: BorderRadius.circular(12)), child: Text(message, style: const TextStyle(color: fcnGreen, fontSize: 12)));
}

class MemberDashboard extends StatefulWidget {
  const MemberDashboard({super.key});
  @override State<MemberDashboard> createState() => _MemberDashboardState();
}
class _MemberDashboardState extends State<MemberDashboard> {
  String memberName = 'Fellowship member', registration = '', level = '100', memberRole = 'member';
  bool profileLoading = true;
  static const modules = [
    ('About FCN', 'History, vision, mission, constitution & leadership', Icons.info_outline, 'about'),
    ('Units & departments', 'Evangelism, Prayer, Holistic Voices & Academics', Icons.layers_outlined, 'units'),
    ('Learning & courses', 'Bible study, publications & nursing resources', Icons.menu_book_outlined, 'learning'),
    ('Practice CBT', 'Untimed practice and answer explanations', Icons.quiz_outlined, 'cbt'),
    ('Practice history', 'Revisit completed attempts and corrections', Icons.history, 'history'),
    ('Announcements', 'Official fellowship notices', Icons.campaign_outlined, 'announcements'),
    ('Digital archives', 'Session & semester institutional records', Icons.archive_outlined, 'archives'),
    ('Alumni platform', 'Connect with graduated FCN members', Icons.school_outlined, 'alumni'),
    ('Fellowship archive', 'Reports, documents and shared files', Icons.folder_open_outlined, 'files'),
    ('Gallery & events', 'Memories, activities and upcoming events', Icons.photo_library_outlined, 'gallery'),
    ('Community', 'Connect with fellowship members', Icons.groups_outlined, 'community'),
    ('Member directory', 'Find members and connect with consent', Icons.people_outline, 'members'),
    ('Notifications', 'Comments, likes and fellowship updates', Icons.notifications_none, 'notifications'),
  ];
  @override void initState() { super.initState(); _loadMember(); }
  Future<void> _loadMember() async {
    if (!Supabase.instance.isInitialized) {
      if (mounted) setState(() => profileLoading = false);
      return;
    }
    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) {
        if (mounted) setState(() => profileLoading = false);
        return;
      }
      final data = await Supabase.instance.client.from('profiles').select('display_name,current_level,role').eq('id',user.id).maybeSingle();
      if (!mounted || data == null) return;
      setState(() { memberName=(data['display_name']??'Fellowship member').toString(); level=(data['current_level']??'100').toString(); memberRole=(data['role']??'member').toString(); });
    } catch (_) { /* Dashboard remains usable if profile details are temporarily unavailable. */ }
    if (mounted) setState(() => profileLoading=false);
  }
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const BrandRow(), actions: [IconButton(tooltip: 'Sign out', onPressed: () async { if (Supabase.instance.isInitialized) await Supabase.instance.client.auth.signOut(); if (context.mounted) Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (_) => const WelcomeScreen()), (_) => false); }, icon: const Icon(Icons.logout))]),
    body: ListView(padding: const EdgeInsets.fromLTRB(20, 18, 20, 30), children: [
      Container(padding: const EdgeInsets.all(22), decoration: BoxDecoration(gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [fcnGreen, fcnGreenDark]), borderRadius: BorderRadius.circular(26), boxShadow: const [BoxShadow(color: Color(0x22063E23), blurRadius: 24, offset: Offset(0, 12))]), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          const Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Members\' Portal', style: TextStyle(color: Color(0xFFA7F3C8), fontSize: 12, fontWeight: FontWeight.w600)),
            SizedBox(height: 6),
          ])),
          Container(padding: const EdgeInsets.all(6), decoration: BoxDecoration(color: Colors.white.withOpacity(.12), borderRadius: BorderRadius.circular(14)), child: const FcnMark(size: 38)),
        ]),
        Text('Welcome, ${memberName.split(' ').first}.', style: const TextStyle(color: Colors.white, fontSize: 29, fontWeight: FontWeight.w800, letterSpacing: -.4)),
        const SizedBox(height: 8), const Text('Grow in faith, knowledge and service.', style: TextStyle(color: Color(0xFFE0EEE4), fontSize: 13.5)),
        const SizedBox(height: 16), Container(padding: const EdgeInsets.symmetric(horizontal:12,vertical:9),decoration:BoxDecoration(color:Colors.white.withOpacity(.14),borderRadius:BorderRadius.circular(12)),child:profileLoading?const FcnSkeletonBox(width:165,height:14,color:Color(0x44FFFFFF)):Text('$level Level  ·  FCN Member',style:const TextStyle(color:Colors.white,fontSize:12.5,fontWeight:FontWeight.w600))),
        const SizedBox(height: 10), TextButton.icon(onPressed:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>const MemberProfileScreen())),icon:const Icon(Icons.manage_accounts_outlined,color:Colors.white),label:const Text('Manage profile & ID privacy settings',style:TextStyle(color:Colors.white))),
      ])),
      if (['executive','admin','super_admin'].contains(memberRole)) ...[
        const SizedBox(height: 16),
        Card(color: Colors.white, child: ListTile(
          leading: const Icon(Icons.shield_outlined, color: fcnGreen, size: 30),
          title: const Text('EXCO Administration Portal', style: TextStyle(fontWeight: FontWeight.w800)),
          subtitle: const Text('Executive reports, semester archives, minutes, finances & handovers'),
          trailing: const Icon(Icons.arrow_forward_ios, size: 16, color: fcnGreen),
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ExcoPortalScreen())),
        )),
        Card(color: Colors.white, child: ListTile(
          leading: const Icon(Icons.admin_panel_settings_outlined, color: fcnGreen, size: 30),
          title: const Text('Member level management', style: TextStyle(fontWeight: FontWeight.w800)),
          subtitle: const Text('Member directory, level promotions and live administration overview'),
          trailing: const Icon(Icons.arrow_forward_ios, size: 16, color: fcnGreen),
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminMemberManagementScreen())),
        )),
      ],
      const SizedBox(height: 20), const Text('Explore FCN', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: fcnInk)), const SizedBox(height: 12),
      GridView.count(shrinkWrap:true,physics:const NeverScrollableScrollPhysics(),crossAxisCount:2,crossAxisSpacing:12,mainAxisSpacing:12,childAspectRatio:.92,
        children:modules.map((m)=>InkWell(borderRadius:BorderRadius.circular(18),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>FeatureScreen(title:m.$1,description:m.$2,icon:m.$3,slug:m.$4))),child:Container(padding:const EdgeInsets.all(15),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(18),border:Border.all(color:const Color(0xFFE1E8DF))),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Container(width:42,height:42,decoration:BoxDecoration(color:fcnMint,borderRadius:BorderRadius.circular(13)),child:Icon(m.$3,color:fcnGreen)),const Spacer(),Text(m.$1,style:const TextStyle(fontWeight:FontWeight.w800,color:fcnInk)),const SizedBox(height:5),Text(m.$2,style:const TextStyle(fontSize:11.5,color:fcnMuted,height:1.4)),const SizedBox(height:7),const Align(alignment:Alignment.centerRight,child:Icon(Icons.arrow_forward_rounded,size:16,color:fcnGreen))])))).toList()),
    ]));
}

class MemberProfileScreen extends StatefulWidget {
  const MemberProfileScreen({super.key});
  @override State<MemberProfileScreen> createState() => _MemberProfileScreenState();
}
class _MemberProfileScreenState extends State<MemberProfileScreen> {
  final name=TextEditingController(),phone=TextEditingController(),bio=TextEditingController();
  final picker=ImagePicker();
  String registration='',level='100',browsingLevel='100',role='member',avatarUrl='',coverUrl='',notice='',profileVisibility='public';
  XFile? avatarFile,coverFile;
  bool loading=true,saving=false,directoryVisible=true,showPhone=false,allowWhatsApp=false,showBio=true,showLevel=true,showAvatar=true,showRegNumber=false,allowRequests=true;
  bool editorExpanded=false;
  @override void initState(){super.initState();load();}
  @override void dispose(){name.dispose();phone.dispose();bio.dispose();super.dispose();}
  Future<void> load() async {
    if(!Supabase.instance.isInitialized){setState(() { notice='Supabase is not configured.'; loading=false; });return;}
    final user=Supabase.instance.client.auth.currentUser;
    if(user==null){setState(() { notice='Please sign in to view your member profile.'; loading=false; });return;}
    try{
      Map<String,dynamic>? response;
      const baseCols='display_name,registration_number,phone,bio,avatar_url,cover_url,current_level,browsing_level,role,directory_visible,show_phone_in_directory,allow_whatsapp_contact,profile_visibility,show_bio,show_current_level,show_avatar,allow_friend_requests';
      try{
        response=await Supabase.instance.client.from('profiles').select('$baseCols,show_registration_number').eq('id',user.id).maybeSingle();
      }catch(_){
        response=await Supabase.instance.client.from('profiles').select(baseCols).eq('id',user.id).maybeSingle();
      }
      if(!mounted)return;
      if(response==null){setState(() { notice='Member profile could not be found.'; loading=false; });return;}
      final profile = response;
      name.text=(profile['display_name']??'').toString();phone.text=(profile['phone']??'').toString();bio.text=(profile['bio']??'').toString();
      setState(() { avatarUrl=(profile['avatar_url']??'').toString(); coverUrl=(profile['cover_url']??'').toString(); registration=(profile['registration_number']??'').toString(); level=(profile['current_level']??'100').toString(); browsingLevel=(profile['browsing_level']??profile['current_level']??'100').toString(); role=(profile['role']??'member').toString(); directoryVisible=profile['directory_visible']==true; showPhone=profile['show_phone_in_directory']==true; allowWhatsApp=profile['allow_whatsapp_contact']==true; profileVisibility=(profile['profile_visibility']??'public').toString(); showBio=profile['show_bio']!=false; showLevel=profile['show_current_level']!=false; showAvatar=profile['show_avatar']!=false; showRegNumber=profile['show_registration_number']==true; allowRequests=profile['allow_friend_requests']!=false; notice=''; loading=false; });
    }catch(_){if(mounted)setState(() { notice='Could not load your profile. Check your connection.'; loading=false; });}
  }
  String? normalizedWhatsApp(String value){var digits=value.replaceAll(RegExp(r'\D'),'');if(digits.startsWith('0'))digits='234'+digits.substring(1);return digits.length>=10&&digits.length<=15?'+$digits':null;}
  Future<void> pickPhoto(bool isCover) async {
    final file=await picker.pickImage(source:ImageSource.gallery,imageQuality:84,maxWidth:isCover?2000:1200,maxHeight:isCover?900:1200);
    if(file==null||!mounted)return;
    setState(()=>isCover?coverFile=file:avatarFile=file);
  }
  Future<String> uploadPhoto(XFile file,String category) async {
    final bytes=await file.readAsBytes(),client=Supabase.instance.client;
    final mime=file.mimeType??'image/jpeg';
    final signed=await client.functions.invoke('cloudinary-upload-signature',body:{'category':category,'mime_type':mime,'file_size_bytes':bytes.length});
    final data=Map<String,dynamic>.from(signed.data as Map);
    if(signed.status<200||signed.status>=300||data['signature']==null)throw Exception(data['error']??'Photo upload could not be prepared.');
    final request=http.MultipartRequest('POST',Uri.parse(data['upload_url'].toString()));
    for(final key in ['api_key','timestamp','signature','folder','public_id','type']){request.fields[key]=data[key].toString();}
    request.fields['overwrite']='false';
    request.files.add(http.MultipartFile.fromBytes('file',bytes,filename:file.name));
    final response=await request.send(),body=jsonDecode(await response.stream.bytesToString()) as Map<String,dynamic>;
    if(response.statusCode<200||response.statusCode>=300)throw Exception((body['error'] is Map ? body['error']['message'] : body['error'])?.toString()??'Cloudinary photo upload failed.');
    return body['secure_url'].toString();
  }
  Future<void> save() async {
    final user=Supabase.instance.client.auth.currentUser;
    final rawWhatsApp=phone.text.trim(),whatsapp=rawWhatsApp.isEmpty?null:normalizedWhatsApp(rawWhatsApp);if(user==null||name.text.trim().length<3||(rawWhatsApp.isNotEmpty&&whatsapp==null)){setState(()=>notice='Enter your full name and a valid WhatsApp number, e.g. +2348012345678.');return;}
    setState(() { saving=true; notice='Saving profile and photos…'; });
    try{
      var newAvatar=avatarUrl,newCover=coverUrl;
      if(avatarFile!=null)newAvatar=await uploadPhoto(avatarFile!,'member-profiles');
      if(coverFile!=null)newCover=await uploadPhoto(coverFile!,'member-covers');
      final basePayload={'display_name':name.text.trim(),'phone':whatsapp,'bio':bio.text.trim().isEmpty?null:bio.text.trim(),'avatar_url':newAvatar.isEmpty?null:newAvatar,'cover_url':newCover.isEmpty?null:newCover,'current_level':level,'browsing_level':browsingLevel,'directory_visible':directoryVisible,'show_phone_in_directory':showPhone,'allow_whatsapp_contact':allowWhatsApp,'profile_visibility':profileVisibility,'show_bio':showBio,'show_current_level':showLevel,'show_avatar':showAvatar,'allow_friend_requests':allowRequests};
      try{
        await Supabase.instance.client.from('profiles').update({...basePayload,'show_registration_number':showRegNumber}).eq('id',user.id);
      }catch(_){
        await Supabase.instance.client.from('profiles').update(basePayload).eq('id',user.id);
      }
      if(!mounted)return;setState(() { saving=false; avatarUrl=newAvatar; coverUrl=newCover; avatarFile=null; coverFile=null; notice='Your profile, photos and privacy settings have been saved.'; });
    }catch(e){if(!mounted)return;setState(() { saving=false; notice='Could not save profile: $e'; });}
  }
  Widget photoAction(String label,VoidCallback action)=>OutlinedButton.icon(onPressed:saving?null:action,icon:const Icon(Icons.add_a_photo_outlined),label:Text(label));
  @override Widget build(BuildContext context){
    if(loading)return Scaffold(appBar:AppBar(title:const Text('Member profile')),body:const FcnSkeletonProfile());
    return Scaffold(appBar:AppBar(title:const Text('My profile')),body:ListView(padding:const EdgeInsets.fromLTRB(16,16,16,30),children:[
      ClipRRect(borderRadius:BorderRadius.circular(24),child:Stack(children:[
        Container(height:175,width:double.infinity,decoration:BoxDecoration(color:fcnGreen,gradient:coverFile==null&&coverUrl.isEmpty?const LinearGradient(colors:[fcnGreen,fcnGreenDark],begin:Alignment.topLeft,end:Alignment.bottomRight):null,image:coverFile!=null?DecorationImage(image:FileImage(File(coverFile!.path)),fit:BoxFit.cover):coverUrl.isNotEmpty?DecorationImage(image:NetworkImage(optimizedCloudinary(coverUrl, 1400)),fit:BoxFit.cover):null),child:coverUrl.isEmpty&&coverFile==null?const Align(alignment:Alignment.bottomLeft,child:Padding(padding:EdgeInsets.all(18),child:Text('Faith · Knowledge · Service',style:TextStyle(color:Colors.white,fontSize:12,fontWeight:FontWeight.w600,letterSpacing:0.2)))):null),
        Positioned(right:12,bottom:12,child:photoAction('Change cover',()=>pickPhoto(true))),
      ])),
      const SizedBox(height:0),
      Card(color:Colors.white,shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(22)),child:Padding(padding:const EdgeInsets.all(18),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Row(crossAxisAlignment:CrossAxisAlignment.end,children:[
          CircleAvatar(radius:43,backgroundColor:fcnMint,backgroundImage:avatarFile!=null?FileImage(File(avatarFile!.path)):avatarUrl.startsWith('http')?NetworkImage(optimizedCloudinary(avatarUrl, 320)) as ImageProvider:null,child:avatarFile==null&&avatarUrl.isEmpty?const Icon(Icons.person_outline,size:42,color:fcnGreen):null),
          const SizedBox(width:14),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(name.text.isEmpty?'Fellowship member':name.text,style:const TextStyle(fontSize:20,fontWeight:FontWeight.w900,color:fcnInk)),const SizedBox(height:5),Text('$level Level  ·  FCN Member',style:const TextStyle(color:fcnMuted,fontSize:12))])),
        ]),
        const SizedBox(height:12),photoAction('Update profile photo',()=>pickPhoto(false)),
        const SizedBox(height:12),Text(bio.text.isEmpty?'Add a short introduction to your profile.':bio.text,style:const TextStyle(color:fcnMuted,height:1.5)),
      ]))),
      const SizedBox(height:16),Card(color:Colors.white,child:Column(children:[
        ListTile(leading:const Icon(Icons.badge_outlined,color:fcnGreen),title:const Text('Registration number'),subtitle:Text('$registration · ${showRegNumber ? 'Public' : 'Private (only you)'}')),
        const Divider(height:1),ListTile(leading:const Icon(Icons.school_outlined,color:fcnGreen),title:const Text('Current nursing level'),subtitle:Text('$level Level')),
        const Divider(height:1),ListTile(leading:const Icon(Icons.menu_book_outlined,color:fcnGreen),title:const Text('Study resources browsing level'),subtitle:DropdownButton<String>(value:browsingLevel,items:['100','200','300','400','500'].map((v)=>DropdownMenuItem(value:v,child:Text('$v Level'))).toList(),onChanged:(v){if(v!=null)setState(()=>browsingLevel=v);}),),
        const Divider(height:1),ListTile(leading:const Icon(Icons.verified_user_outlined,color:fcnGreen),title:const Text('Member role'),subtitle:Text(role.replaceAll('_',' '))),
      ])),
      const SizedBox(height:14),if(phone.text.trim().isEmpty||!allowWhatsApp||bio.text.trim().isEmpty)Card(color:fcnMint,child:Padding(padding:const EdgeInsets.all(16),child:Row(children:[const Icon(Icons.chat_bubble_outline,color:fcnGreen),const SizedBox(width:12),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('Complete your fellowship profile',style:TextStyle(fontWeight:FontWeight.w800,color:fcnInk)),const SizedBox(height:4),Text(phone.text.trim().isEmpty?'Add your WhatsApp number so friends can reach you directly.':!allowWhatsApp?'Review your WhatsApp number and choose whether members can chat with you.':'Add a short introduction and review your privacy settings.',style:const TextStyle(color:fcnMuted,fontSize:12,height:1.4))])),TextButton(onPressed:()=>setState(()=>editorExpanded=true),child:const Text('Add details'))]))),
      Card(color:Colors.white,child:ExpansionTile(key:ValueKey(editorExpanded),initiallyExpanded:editorExpanded,onExpansionChanged:(v)=>setState(()=>editorExpanded=v),title:const Text('Edit profile & privacy settings',style:TextStyle(fontWeight:FontWeight.w800)),subtitle:const Text('Photos, WhatsApp number, ID privacy & visibility'),childrenPadding:const EdgeInsets.all(16),children:[
        TextField(controller:name,decoration:const InputDecoration(labelText:'Full name')),
        const SizedBox(height:12),TextField(controller:phone,keyboardType:TextInputType.phone,decoration:const InputDecoration(labelText:'WhatsApp number',hintText:'+234 801 234 5678')),
        const SizedBox(height:12),TextField(controller:bio,maxLines:3,maxLength:280,decoration:const InputDecoration(labelText:'Short introduction')),
        const SizedBox(height:12),DropdownButtonFormField<String>(value:level,decoration:const InputDecoration(labelText:'Current nursing level'),items:['100','200','300','400','500'].map((v)=>DropdownMenuItem(value:v,child:Text('$v Level'))).toList(),onChanged:(v){if(v!=null)setState(()=>level=v);}),
        const SizedBox(height:12),DropdownButtonFormField<String>(value:browsingLevel,decoration:const InputDecoration(labelText:'Study resources level'),items:['100','200','300','400','500'].map((v)=>DropdownMenuItem(value:v,child:Text('$v Level'))).toList(),onChanged:(v){if(v!=null)setState(()=>browsingLevel=v);}),
        const SizedBox(height:12),DropdownButtonFormField<String>(value:profileVisibility,decoration:const InputDecoration(labelText:'Who can view your profile'),items:const [DropdownMenuItem(value:'public',child:Text('All active members')),DropdownMenuItem(value:'friends',child:Text('Friends only')),DropdownMenuItem(value:'private',child:Text('Only me'))],onChanged:(v){if(v!=null)setState(()=>profileVisibility=v);}),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show my registration / ID number'),subtitle:const Text('Keep your ID personal when off, or enable to display it on your profile.'),value:showRegNumber,onChanged:(v)=>setState(()=>showRegNumber=v),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show me in member directory'),value:directoryVisible,onChanged:(v)=>setState(()=>directoryVisible=v),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show profile photo'),value:showAvatar,onChanged:(v)=>setState(()=>showAvatar=v),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show my introduction'),value:showBio,onChanged:(v)=>setState(()=>showBio=v),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show nursing level'),value:showLevel,onChanged:(v)=>setState(()=>showLevel=v),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Show my WhatsApp number'),value:showPhone,onChanged:(v)=>setState(() { showPhone=v; if(!v)allowWhatsApp=false; }),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Allow WhatsApp chat'),subtitle:const Text('Members can open a direct FCN-tagged WhatsApp conversation.'),value:allowWhatsApp,onChanged:(v)=>setState(() { allowWhatsApp=v; if(v)showPhone=true; }),activeColor:fcnGreen),
        SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Allow friend requests'),value:allowRequests,onChanged:(v)=>setState(()=>allowRequests=v),activeColor:fcnGreen),
        const SizedBox(height:12),SizedBox(width:double.infinity,child:FilledButton(onPressed:saving?null:save,child:Text(saving?'Saving…':'Save profile & privacy'))),
      ])),
      if(notice.isNotEmpty)Padding(padding:const EdgeInsets.only(top:14),child:Text(notice,style:const TextStyle(color:fcnMuted))),
    ]));
  }
}

class PracticeHistoryScreen extends StatelessWidget {
  const PracticeHistoryScreen({super.key});
  @override Widget build(BuildContext context) => Scaffold(appBar:AppBar(title:const Text('Practice history')),body:FutureBuilder<List<Map<String,dynamic>>>(
    future:Supabase.instance.client.from('quiz_attempts').select('id,quiz_id,question_count,submitted_at').order('submitted_at',ascending:false).limit(50),
    builder:(context,snapshot){
      if(snapshot.connectionState==ConnectionState.waiting)return const FcnSkeletonList(count: 4);
      if(snapshot.hasError)return const Center(child:Text('Could not load your practice history.'));
      final rows=snapshot.data??[];
      if(rows.isEmpty)return const Center(child:Padding(padding:EdgeInsets.all(24),child:Text('Your completed practice attempts will appear here.')));
      return ListView.separated(padding:const EdgeInsets.all(18),itemCount:rows.length,separatorBuilder:(_,__)=>const SizedBox(height:10),itemBuilder:(context,index){
        final row=rows[index];final total=(row['question_count']??0).toString();
        return Card(color:Colors.white,child:ListTile(leading:const Icon(Icons.history,color:fcnGreen),title:const Text('Practice completed',style:TextStyle(fontWeight:FontWeight.w800)),subtitle:Text('$total questions · answers and explanations available'),trailing:Text((row['submitted_at']??'').toString().split('T').first)));
      });
    }));
}

class PracticeQuizScreen extends StatefulWidget {
  final String quizId,title;
  const PracticeQuizScreen({super.key,required this.quizId,required this.title});
  @override State<PracticeQuizScreen> createState()=>_PracticeQuizScreenState();
}
class _PracticeQuizScreenState extends State<PracticeQuizScreen>{
  final Map<String,String> selected={};bool submitting=false;Map<String,dynamic>? result;String error='';
  Future<List<Map<String,dynamic>>> loadQuestions()async{
    final questions=await Supabase.instance.client.from('quiz_questions').select('id,prompt,position,points').eq('quiz_id',widget.quizId).order('position');
    final ids=questions.map((q)=>q['id'].toString()).toList();
    if(ids.isEmpty)return [];
    final options=await Supabase.instance.client.from('quiz_options').select('id,question_id,position,option_content').inFilter('question_id',ids).order('position');
    for(final q in questions){q['options']=options.where((o)=>o['question_id']==q['id']).toList();}
    return questions;
  }
  String textValue(dynamic value){if(value is Map)return (value['text']??value['markdown']??value['content']??'').toString();return value?.toString()??'';}
  String correctText(Map item){final options=(item['options'] as List?)??[];for(final raw in options){final option=raw as Map;if(option['id']==item['correct_option_id'])return textValue(option['content']);}return 'Answer unavailable';}
  Future<void> submit(List<Map<String,dynamic>> questions)async{
    setState(()=>submitting=true);try{
      final responses=questions.map((q)=>{'question_id':q['id'].toString(),'option_id':selected[q['id'].toString()]}).toList();
      final data=await Supabase.instance.client.rpc('submit_practice_quiz',params:{'p_quiz_id':widget.quizId,'p_responses':responses});
      if(data is Map)setState(()=>result=Map<String,dynamic>.from(data));else setState(()=>error='The review response was not recognised.');
    }catch(e){setState(()=>error='Could not submit this practice session. Please check your connection and try again.');}
    if(mounted)setState(()=>submitting=false);
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:Text(widget.title)),body:FutureBuilder<List<Map<String,dynamic>>>(future:loadQuestions(),builder:(context,snapshot){
    if(snapshot.connectionState==ConnectionState.waiting)return const FcnSkeletonList(count: 4);
    if(snapshot.hasError)return const Center(child:Text('Could not load this quiz.'));
    final questions=snapshot.data??[];
    if(questions.isEmpty)return const Center(child:Text('This quiz has no published questions yet.'));
    if(result!=null){final review=(result!['review'] as List?)??[];return ListView(padding:const EdgeInsets.all(18),children:[
      Card(color:fcnMint,child:Padding(padding:const EdgeInsets.all(18),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('Practice completed',style:TextStyle(fontSize:23,fontWeight:FontWeight.w800,color:fcnGreenDark)),const SizedBox(height:6),const Text('Review the correct answers and explanations below.')]))),
      const SizedBox(height:12),...review.map((r){final item=r as Map;return Card(color:Colors.white,child:Padding(padding:const EdgeInsets.all(15),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(textValue(item['prompt']),style:const TextStyle(fontWeight:FontWeight.w800)),const SizedBox(height:8),Text('Correct answer: ${correctText(item)}',style:const TextStyle(color:fcnGreen)),if(textValue(item['explanation']).isNotEmpty)Padding(padding:const EdgeInsets.only(top:8),child:Text('Explanation: ${textValue(item['explanation'])}',style:const TextStyle(height:1.5)))])));}),TextButton(onPressed:()=>Navigator.pop(context),child:const Text('Return to practice list'))]);}
    return ListView(padding:const EdgeInsets.all(18),children:[
      Text('Untimed practice · ${questions.length} questions',style:const TextStyle(color:fcnMuted,fontWeight:FontWeight.w700)),const SizedBox(height:12),
      ...questions.map((q){final id=q['id'].toString();final options=(q['options'] as List).cast<Map<String,dynamic>>();return Card(color:Colors.white,child:Padding(padding:const EdgeInsets.all(15),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text('Question ${q['position']}',style:const TextStyle(color:fcnGreen,fontWeight:FontWeight.w800)),const SizedBox(height:7),Text(textValue(q['prompt']),style:const TextStyle(fontSize:15,fontWeight:FontWeight.w700)),const SizedBox(height:8),...options.map((o)=>RadioListTile<String>(contentPadding:EdgeInsets.zero,value:o['id'].toString(),groupValue:selected[id],title:Text(textValue(o['option_content'])),onChanged:(v)=>setState(()=>selected[id]=v!),dense:true))])));}),
      if(error.isNotEmpty)Padding(padding:const EdgeInsets.all(8),child:Text(error,style:const TextStyle(color:Colors.red))),
      const SizedBox(height:12),FilledButton(onPressed:submitting?null:()=>submit(questions),child:Text(submitting?'Submitting…':'Finish practice · show answers & explanations')),
    ]);
  }));
}

class PublicMemberProfileScreen extends StatelessWidget {
  final String memberId;
  const PublicMemberProfileScreen({super.key,required this.memberId});
  Future<Map<String,dynamic>?> loadMember() async {
    final result=await Supabase.instance.client.rpc('get_member_profile',params:{'p_member_id':memberId});
    final rows=List<Map<String,dynamic>>.from(result as List);
    return rows.isEmpty?null:rows.first;
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Member profile')),body:FutureBuilder<Map<String,dynamic>?>(
    future:loadMember(),builder:(context,snapshot){
      if(snapshot.connectionState==ConnectionState.waiting)return const FcnSkeletonProfile();
      if(snapshot.hasError||snapshot.data==null)return const Center(child:Padding(padding:EdgeInsets.all(24),child:Text('This profile is private or unavailable.',textAlign:TextAlign.center)));
      final member=snapshot.data!,name=(member['display_name']??'FCN member').toString(),avatar=(member['avatar_url']??'').toString(),cover=(member['cover_url']??'').toString(),phone=(member['phone']??'').toString(),reg=(member['registration_number']??'').toString(),dept=(member['department']??'Nursing Science').toString(),office=(member['exco_office']??'').toString(),canChat=phone.isNotEmpty&&member['allow_whatsapp_contact']==true;
      return ListView(padding:const EdgeInsets.all(16),children:[
        ClipRRect(borderRadius:BorderRadius.circular(22),child:Container(height:175,decoration:BoxDecoration(color:fcnGreen,image:cover.startsWith('http')?DecorationImage(image:NetworkImage(optimizedCloudinary(cover,1200)),fit:BoxFit.cover):null),child:cover.isEmpty?const Align(alignment:Alignment.bottomLeft,child:Padding(padding:EdgeInsets.all(18),child:Text('FAITH · KNOWLEDGE · SERVICE',style:TextStyle(color:Colors.white,fontWeight:FontWeight.w800)))):null)),
        Card(color:Colors.white,shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(22)),child:Padding(padding:const EdgeInsets.all(18),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
          Row(children:[CircleAvatar(radius:38,backgroundColor:fcnMint,backgroundImage:avatar.startsWith('http')?NetworkImage(optimizedCloudinary(avatar,320)):null,child:avatar.startsWith('http')?null:const Icon(Icons.person_outline,size:34,color:fcnGreen)),const SizedBox(width:14),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(name,style:const TextStyle(fontSize:21,fontWeight:FontWeight.w900,color:fcnInk)),if(member['current_level']!=null)Text('${member['current_level']} Level · $dept',style:const TextStyle(color:fcnGreen,fontWeight:FontWeight.w700,fontSize:12)),if(office.isNotEmpty)Text('EXCO · $office',style:const TextStyle(color:fcnGreenDark,fontWeight:FontWeight.w700,fontSize:11)),if(reg.isNotEmpty&&(member['show_registration_number']==true))Text('ID: $reg',style:const TextStyle(color:fcnMuted,fontSize:11))]))]),
          if((member['bio']??'').toString().isNotEmpty)Padding(padding:const EdgeInsets.only(top:16),child:Text(member['bio'].toString(),style:const TextStyle(color:fcnMuted,height:1.5))),
          if(canChat)Padding(padding:const EdgeInsets.only(top:18),child:SizedBox(width:double.infinity,child:FilledButton.icon(onPressed:()=>launchUrl(Uri.parse(fcnWhatsAppUrl(phone,name)),mode:LaunchMode.externalApplication),icon:const Icon(Icons.chat_bubble_outline),label:Text('Chat on WhatsApp · $phone'))))
          else const Padding(padding:EdgeInsets.only(top:18),child:Text('WhatsApp contact is kept private by this member.',style:TextStyle(color:fcnMuted,fontSize:12))),
        ]))),
      ]);
    }));
}

class MemberDirectoryScreen extends StatefulWidget {
  const MemberDirectoryScreen({super.key});
  @override State<MemberDirectoryScreen> createState()=>_MemberDirectoryScreenState();
}
class _MemberDirectoryScreenState extends State<MemberDirectoryScreen>{
  final search=TextEditingController();
  String level='all',uid='';
  late Future<List<Map<String,dynamic>>> request;
  bool busy=false;
  @override void initState(){super.initState();request=load();}
  @override void dispose(){search.dispose();super.dispose();}
  Future<List<Map<String,dynamic>>> load()async{
    final client=Supabase.instance.client,user=client.auth.currentUser;
    if(user==null)throw Exception('Please sign in again.');
    uid=user.id;
    final result=await client.rpc('search_member_directory',params:{'p_query':search.text.trim().isEmpty?null:search.text.trim(),'p_level':level=='all'?null:level});
    final rows=List<Map<String,dynamic>>.from(result as List);
    final edges=await client.from('friendships').select('id,requester_id,addressee_id,status').or('requester_id.eq.$uid,addressee_id.eq.$uid');
    for(final member in rows){
      final matches=(edges as List).cast<Map<String,dynamic>>().where((e)=>e['requester_id']==member['id']||e['addressee_id']==member['id']).toList();
      final edge=matches.isEmpty?null:matches.first;
      if(edge!=null){member['friendship_id']=edge['id'];member['friendship_status']=edge['status'];member['friendship_incoming']=edge['addressee_id']==uid;}
    }
    return rows;
  }
  void refresh(){setState(()=>request=load());}
  Future<void> friendAction(Map<String,dynamic> member,{bool decline=false})async{
    if(busy)return;setState(()=>busy=true);
    try{
      final client=Supabase.instance.client,id=member['friendship_id']?.toString();
      if(id==null){await client.from('friendships').insert({'requester_id':uid,'addressee_id':member['id']});}
      else if(member['friendship_status']=='pending'&&member['friendship_incoming']==true){
        if(decline){await client.from('friendships').delete().eq('id',id);}
        else{await client.from('friendships').update({'status':'accepted'}).eq('id',id);}
      }else{await client.from('friendships').delete().eq('id',id);}
      if(mounted)setState(()=>request=load());
    }catch(e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('Could not update connection: $e')));}
    finally{if(mounted)setState(()=>busy=false);}
  }
  Widget friendButton(Map<String,dynamic> member){
    final state=member['friendship_status'],incoming=member['friendship_incoming']==true;
    if(state=='accepted')return OutlinedButton.icon(onPressed:busy?null:()=>friendAction(member),icon:const Icon(Icons.person_remove_alt_1,size:16),label:const Text('Remove friend'));
    if(state=='pending'&&incoming)return Wrap(spacing:6,children:[FilledButton(onPressed:busy?null:()=>friendAction(member),child:const Text('Accept')),TextButton(onPressed:busy?null:()=>friendAction(member,decline:true),child:const Text('Decline'))]);
    if(state=='pending')return OutlinedButton.icon(onPressed:busy?null:()=>friendAction(member),icon:const Icon(Icons.close,size:16),label:const Text('Request sent · Cancel'));
    return FilledButton.icon(onPressed:busy?null:()=>friendAction(member),icon:const Icon(Icons.person_add_alt_1,size:16),label:const Text('Add friend'));
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Member directory')),body:Column(children:[
    Padding(padding:const EdgeInsets.fromLTRB(16,12,16,8),child:TextField(controller:search,onChanged:(_)=>refresh(),decoration:const InputDecoration(prefixIcon:Icon(Icons.search),hintText:'Search members by name or bio'))),
    Padding(padding:const EdgeInsets.symmetric(horizontal:16),child:DropdownButtonFormField<String>(value:level,decoration:const InputDecoration(labelText:'Academic level'),items:const [DropdownMenuItem(value:'all',child:Text('All levels')),DropdownMenuItem(value:'100',child:Text('100 Level')),DropdownMenuItem(value:'200',child:Text('200 Level')),DropdownMenuItem(value:'300',child:Text('300 Level')),DropdownMenuItem(value:'400',child:Text('400 Level')),DropdownMenuItem(value:'500',child:Text('500 Level'))],onChanged:(value){if(value!=null){level=value;refresh();}})),
    Expanded(child:FutureBuilder<List<Map<String,dynamic>>>(future:request,builder:(context,snapshot){
      if(snapshot.connectionState==ConnectionState.waiting)return const FcnSkeletonList(count: 5);
      if(snapshot.hasError)return Center(child:Text(snapshot.error.toString()));
      final rows=snapshot.data??[];
      if(rows.isEmpty)return const Center(child:Text('No matching members found.'));
      return RefreshIndicator(onRefresh:()async{setState(()=>request=load());await request;},child:ListView.separated(padding:const EdgeInsets.all(16),itemCount:rows.length,separatorBuilder:(_,__)=>const SizedBox(height:9),itemBuilder:(context,index){
        final member=rows[index],phone=(member['phone']??'').toString(),memberName=(member['display_name']??'Member').toString(),canContact=member['allow_whatsapp_contact']==true&&phone.isNotEmpty,avatarUrl=(member['avatar_url']??'').toString();
        return Card(color:Colors.white,shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(18)),child:Padding(padding:const EdgeInsets.all(14),child:Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
          InkWell(borderRadius:BorderRadius.circular(28),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>PublicMemberProfileScreen(memberId:member['id'].toString()))),child:CircleAvatar(radius:26,backgroundColor:fcnMint,foregroundColor:fcnGreen,backgroundImage:avatarUrl.startsWith('http')?NetworkImage(avatarUrl):null,child:avatarUrl.startsWith('http')?null:const Icon(Icons.person_outline))),
          const SizedBox(width:12),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
            InkWell(onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>PublicMemberProfileScreen(memberId:member['id'].toString()))),child:Text(memberName,style:const TextStyle(fontWeight:FontWeight.w800,fontSize:14))),
            if(member['current_level']!=null)Text(member['current_level'].toString()+' Level',style:const TextStyle(color:fcnGreen,fontSize:11,fontWeight:FontWeight.w700)),
            if((member['bio']??'').toString().isNotEmpty)Padding(padding:const EdgeInsets.only(top:5),child:Text(member['bio'].toString(),style:const TextStyle(color:fcnMuted,fontSize:12))),
            const SizedBox(height:8),Wrap(spacing:8,runSpacing:6,children:[OutlinedButton.icon(onPressed:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>PublicMemberProfileScreen(memberId:member['id'].toString()))),icon:const Icon(Icons.person_outline,size:16),label:const Text('View profile')),if(canContact)OutlinedButton.icon(onPressed:()=>launchUrl(Uri.parse(fcnWhatsAppUrl(phone,memberName)),mode:LaunchMode.externalApplication),icon:const Icon(Icons.chat,size:16),label:const Text('Chat on WhatsApp')) else const Text('Contact details kept private',style:TextStyle(color:fcnMuted,fontSize:11))]),
            const SizedBox(height:5),friendButton(member),
          ])),
        ])));
      }));
    })),
  ]));
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  late Future<List<Map<String, dynamic>>> request;

  Future<List<Map<String, dynamic>>> load() {
    return Supabase.instance.client
        .from('notifications')
        .select('id,event_type,title,body,href,read_at,created_at')
        .order('created_at', ascending: false)
        .limit(100);
  }

  @override
  void initState() {
    super.initState();
    request = load();
  }

  Future<void> markRead(String id) async {
    await Supabase.instance.client
        .from('notifications')
        .update({'read_at': DateTime.now().toUtc().toIso8601String()})
        .eq('id', id);
    if (mounted) {
      setState(() {
        request = load();
      });
    }
  }

  Future<void> markAll() async {
    await Supabase.instance.client
        .from('notifications')
        .update({'read_at': DateTime.now().toUtc().toIso8601String()})
        .isFilter('read_at', null);
    if (mounted) {
      setState(() {
        request = load();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          IconButton(
            tooltip: 'Mark all read',
            onPressed: markAll,
            icon: const Icon(Icons.done_all),
          ),
        ],
      ),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: request,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const FcnSkeletonList(count: 5);
          }
          if (snapshot.hasError) {
            return const Center(child: Text('Could not load notifications.'));
          }
          final rows = snapshot.data ?? [];
          if (rows.isEmpty) {
            return const Center(child: Text('You are all caught up.'));
          }
          return RefreshIndicator(
            onRefresh: () async {
              final next = load();
              setState(() {
                request = next;
              });
              await next;
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: rows.length,
              separatorBuilder: (_, __) => const SizedBox(height: 8),
              itemBuilder: (context, index) {
                final notice = rows[index];
                final unread = notice['read_at'] == null;
                final type = (notice['event_type'] ?? '').toString();
                final icon = type == 'post_comment'
                    ? Icons.comment_outlined
                    : type == 'post_like'
                        ? Icons.favorite_border
                        : type == 'event'
                            ? Icons.event_outlined
                            : type == 'announcement'
                                ? Icons.campaign_outlined
                                : Icons.notifications_outlined;
                return Card(
                  color: unread ? fcnMint : Colors.white,
                  child: ListTile(
                    leading: Icon(icon, color: fcnGreen),
                    title: Text(
                      (notice['title'] ?? 'Update').toString(),
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text(
                      '${notice['body'] ?? ''}\n${notice['created_at'] ?? ''}',
                      style: const TextStyle(fontSize: 11, height: 1.5),
                    ),
                    isThreeLine: true,
                    trailing: unread
                        ? IconButton(
                            tooltip: 'Mark read',
                            onPressed: () => markRead(notice['id'].toString()),
                            icon: const Icon(Icons.done, color: fcnGreen),
                          )
                        : null,
                    onTap: unread
                        ? () => markRead(notice['id'].toString())
                        : null,
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}

class FeatureScreen extends StatelessWidget {
  final String title,description,slug;final IconData icon;
  const FeatureScreen({super.key,required this.title,required this.description,required this.icon,required this.slug});
  @override Widget build(BuildContext context){
    if(slug=='about')return const AboutFcnScreen();
    if(slug=='units')return const UnitsDirectoryScreen();
    if(slug=='alumni')return const AlumniPlatformScreen();
    if(slug=='archives')return const DigitalArchivesScreen();
    if(slug=='history')return const PracticeHistoryScreen();
    if(slug=='members')return const MemberDirectoryScreen();
    if(slug=='notifications')return const NotificationsScreen();
    if(slug=='community')return const CommunityFeedScreen();
    final table=switch(slug){'learning'=>'courses','announcements'=>'announcements','files'=>'file_records','gallery'=>'gallery_albums','events'=>'fellowship_events','cbt'=>'practice_quizzes',_=>''};
    if(table.isEmpty)return Scaffold(appBar:AppBar(title:Text(title)),body:Center(child:Padding(padding:const EdgeInsets.all(28),child:Text(description,textAlign:TextAlign.center))));
    final query=Supabase.instance.client.from(table).select().eq('status','published').order('created_at',ascending:false);
    return Scaffold(appBar:AppBar(title:Text(title)),body:FutureBuilder<List<Map<String,dynamic>>>(
      future:query.limit(50),
      builder:(context,snapshot){
        if(snapshot.connectionState==ConnectionState.waiting)return const FcnSkeletonList(count: 5);
        if(snapshot.hasError)return const Center(child:Padding(padding:EdgeInsets.all(24),child:Text('Could not load this section. Please try again later.',textAlign:TextAlign.center)));
        final rows=snapshot.data??[];
        if(rows.isEmpty)return const Center(child:Padding(padding:EdgeInsets.all(25),child:Text('Nothing has been published here yet.',textAlign:TextAlign.center,style:TextStyle(color:fcnMuted))));
        return ListView.separated(padding:const EdgeInsets.all(18),itemCount:rows.length,separatorBuilder:(_,__)=>const SizedBox(height:10),itemBuilder:(context,index){
          final row=rows[index];
          final heading=(row['title']??row['name']??row['course_code']??title).toString();
          final rawBody=row['description']??row['body']??row['summary']??row['instructions']??'';
          final body=rawBody is Map?(rawBody['markdown']??rawBody['text']??rawBody['content']??'').toString():rawBody.toString();
          VoidCallback? action;
          if(slug=='cbt')action=()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>PracticeQuizScreen(quizId:row['id'].toString(),title:heading)));
          return Card(color:Colors.white,child:ListTile(title:Text(heading,style:const TextStyle(fontWeight:FontWeight.w700)),subtitle:body.isEmpty?null:Text(body,maxLines:4,overflow:TextOverflow.ellipsis),leading:Icon(icon,color:fcnGreen),onTap:action));
        });
      },
    ));
  }
}

class CommunityFeedScreen extends StatefulWidget {
  const CommunityFeedScreen({super.key});
  @override
  State<CommunityFeedScreen> createState() => _CommunityFeedScreenState();
}

class _CommunityFeedScreenState extends State<CommunityFeedScreen> {
  final postCtrl = TextEditingController();
  bool composerOpen = false, posting = false, loading = true;
  String? errorMsg;
  List<Map<String, dynamic>> rows = [];

  @override
  void initState() {
    super.initState();
    _loadPosts();
  }

  @override
  void dispose() {
    postCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadPosts() async {
    if (!Supabase.instance.isInitialized) {
      if (mounted) setState(() { loading = false; errorMsg = 'App configuration incomplete.'; });
      return;
    }
    setState(() { loading = true; errorMsg = null; });
    try {
      final fetched = await Supabase.instance.client.from('posts').select().order('created_at', ascending: false).limit(50);
      final list = List<Map<String, dynamic>>.from(fetched);
      final ids = list.map((row) => row['author_id']).whereType<String>().toSet().toList();
      if (ids.isNotEmpty) {
        final profiles = await Supabase.instance.client.rpc('get_post_author_profiles', params: {'p_author_ids': ids});
        final photos = <String, String>{};
        final names = <String, String>{};
        for (final profile in profiles) {
          final pid = profile['id']?.toString() ?? '';
          if (pid.isEmpty) continue;
          names[pid] = (profile['display_name'] ?? 'Fellowship member').toString();
          if (profile['avatar_url'] != null) {
            photos[pid] = optimizedCloudinary(profile['avatar_url'].toString(), 128);
          }
        }
        for (final row in list) {
          final aid = row['author_id']?.toString() ?? '';
          row['author_avatar_url'] = photos[aid];
          row['author_display_name'] = names[aid] ?? 'Fellowship member';
        }
      }
      if (mounted) setState(() { rows = list; loading = false; });
    } catch (_) {
      if (mounted) setState(() { loading = false; errorMsg = 'Could not load community feed.'; });
    }
  }

  Future<void> _publishPost() async {
    final text = postCtrl.text.trim();
    final user = Supabase.instance.client.auth.currentUser;
    if (text.isEmpty || user == null) return;
    setState(() => posting = true);
    try {
      await Supabase.instance.client.from('posts').insert({
        'author_id': user.id,
        'body': {'markdown': text},
        'media_urls': [],
        'whatsapp_discussion_url': fellowshipLink,
      });
      postCtrl.clear();
      if (mounted) {
        setState(() { composerOpen = false; posting = false; });
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Post published to FCN community.')));
      }
      await _loadPosts();
    } catch (_) {
      if (mounted) {
        setState(() => posting = false);
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Could not publish post right now.')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Community')),
      body: RefreshIndicator(
        onRefresh: _loadPosts,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              color: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(composerOpen ? 20 : 999)),
              child: AnimatedSize(
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeOut,
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: 14, vertical: composerOpen ? 14 : 8),
                  child: !composerOpen
                      ? InkWell(
                          borderRadius: BorderRadius.circular(999),
                          onTap: () => setState(() => composerOpen = true),
                          child: Row(
                            children: [
                              const CircleAvatar(radius: 18, backgroundColor: fcnMint, child: Icon(Icons.edit_outlined, size: 18, color: fcnGreen)),
                              const SizedBox(width: 10),
                              const Expanded(
                                child: Text('Share a thought or update…', style: TextStyle(color: fcnMuted, fontSize: 14, fontWeight: FontWeight.w500)),
                              ),
                              IconButton(
                                tooltip: 'Write post',
                                onPressed: () => setState(() => composerOpen = true),
                                icon: const Icon(Icons.add_comment_outlined, color: fcnGreen),
                              ),
                            ],
                          ),
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            TextField(
                              controller: postCtrl,
                              autofocus: true,
                              maxLines: 4,
                              minLines: 2,
                              decoration: const InputDecoration(
                                hintText: 'Share encouragement, testimony, or update…',
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                TextButton(
                                  onPressed: posting ? null : () => setState(() => composerOpen = false),
                                  child: const Text('Cancel'),
                                ),
                                const SizedBox(width: 8),
                                FilledButton(
                                  style: FilledButton.styleFrom(minimumSize: const Size(110, 42)),
                                  onPressed: posting ? null : _publishPost,
                                  child: Text(posting ? 'Posting…' : 'Publish'),
                                ),
                              ],
                            ),
                          ],
                        ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            if (loading)
              const SizedBox(height: 360, child: FcnSkeletonList(count: 4))
            else if (errorMsg != null)
              Padding(padding: const EdgeInsets.all(24), child: Text(errorMsg!, textAlign: TextAlign.center))
            else if (rows.isEmpty)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Text('Nothing has been published here yet.', textAlign: TextAlign.center, style: TextStyle(color: fcnMuted)),
              )
            else
              ...rows.map((row) {
                final authorId = (row['author_id'] ?? '').toString();
                final authorName = (row['author_display_name'] ?? 'Fellowship member').toString();
                final rawBody = row['body'] ?? '';
                final body = rawBody is Map ? (rawBody['markdown'] ?? rawBody['text'] ?? rawBody['content'] ?? '').toString() : rawBody.toString();
                void openAuthorProfile() {
                  if (authorId.isNotEmpty) {
                    Navigator.push(context, MaterialPageRoute(builder: (_) => PublicMemberProfileScreen(memberId: authorId)));
                  }
                }
                void openPostSheet() {
                  showModalBottomSheet<void>(
                    context: context,
                    builder: (ctx) => SafeArea(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            InkWell(
                              onTap: () {
                                Navigator.pop(ctx);
                                openAuthorProfile();
                              },
                              child: Row(
                                children: [
                                  CircleAvatar(
                                    radius: 20,
                                    backgroundColor: fcnMint,
                                    foregroundColor: fcnGreen,
                                    backgroundImage: (row['author_avatar_url'] ?? '').toString().startsWith('http') ? NetworkImage(row['author_avatar_url'].toString()) : null,
                                    child: (row['author_avatar_url'] ?? '').toString().startsWith('http') ? null : const Icon(Icons.person_outline),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(child: Text(authorName, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: fcnInk))),
                                ],
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(body, style: const TextStyle(height: 1.6)),
                            const SizedBox(height: 16),
                            Wrap(
                              spacing: 10,
                              runSpacing: 8,
                              children: [
                                if (authorId.isNotEmpty)
                                  OutlinedButton.icon(
                                    onPressed: () {
                                      Navigator.pop(ctx);
                                      openAuthorProfile();
                                    },
                                    icon: const Icon(Icons.person_outline),
                                    label: const Text('View profile'),
                                  ),
                                FilledButton.icon(
                                  onPressed: () async {
                                    final uri = Uri.parse(fellowshipLink);
                                    if (await canLaunchUrl(uri)) await launchUrl(uri, mode: LaunchMode.externalApplication);
                                  },
                                  icon: const Icon(Icons.chat),
                                  label: const Text('Open WhatsApp community'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }

                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    color: Colors.white,
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          InkWell(
                            onTap: openAuthorProfile,
                            child: Row(
                              children: [
                                CircleAvatar(
                                  radius: 20,
                                  backgroundColor: fcnMint,
                                  foregroundColor: fcnGreen,
                                  backgroundImage: (row['author_avatar_url'] ?? '').toString().startsWith('http') ? NetworkImage(row['author_avatar_url'].toString()) : null,
                                  child: (row['author_avatar_url'] ?? '').toString().startsWith('http') ? null : const Icon(Icons.person_outline),
                                ),
                                const SizedBox(width: 10),
                                Expanded(child: Text(authorName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: fcnInk))),
                                const Icon(Icons.chevron_right, color: fcnMuted, size: 20),
                              ],
                            ),
                          ),
                          if (body.isNotEmpty) ...[
                            const SizedBox(height: 10),
                            InkWell(
                              onTap: openPostSheet,
                              child: Text(body, maxLines: 5, overflow: TextOverflow.ellipsis, style: const TextStyle(height: 1.5, color: fcnInk)),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }
}

class AdminMemberManagementScreen extends StatefulWidget {
  const AdminMemberManagementScreen({super.key});
  @override State<AdminMemberManagementScreen> createState() => _AdminMemberManagementScreenState();
}
class _AdminMemberManagementScreenState extends State<AdminMemberManagementScreen> {
  static const excoOffices = [
    'President',
    'Vice President',
    'General Secretary',
    'Assistant General Secretary',
    'Financial Secretary',
    'Treasurer',
    'Public Relations Officer',
    'Prayer Coordinator',
    'Evangelism Coordinator',
    'Academics Coordinator',
    'Holistic Voices Coordinator',
    'Other Unit Coordinator / Officer',
  ];
  List<Map<String,dynamic>> members=[];
  String filter='',roleFilter='all',myRole='student',notice='Verifying administrator access…',busy='';
  bool allowed=false,loading=true;
  Future<void> load() async {
    if(!Supabase.instance.isInitialized){setState(()=>notice='Supabase is not configured.');return;}
    final client=Supabase.instance.client;
    final user=client.auth.currentUser;
    if(user==null){if(mounted)setState(()=>notice='Please sign in again.');return;}
    final me=await client.from('profiles').select('role').eq('id',user.id).maybeSingle();
    if(!mounted)return;
    final r = me?['role']?.toString() ?? 'student';
    if(!['executive','admin','super_admin'].contains(r)){setState(()=>notice='This screen is restricted to authorised administrators.');return;}
    setState(() { allowed=true; myRole=r; });
    List<dynamic> result;
    try {
      result = await client.from('profiles').select('id,display_name,registration_number,phone,current_level,role,exco_office,exco_approved,exco_permissions').order('registration_number');
    } catch (_) {
      result = await client.from('profiles').select('id,display_name,registration_number,phone,current_level,role').order('registration_number');
    }
    if(!mounted)return;
    setState(()=>members=List<Map<String,dynamic>>.from(result));
    setState(()=>notice='');
  }
  @override void initState(){super.initState();load().whenComplete(()=>ifMounted());}
  void ifMounted(){if(mounted)setState(()=>loading=false);}
  bool get isCentralAdmin => ['admin','super_admin'].contains(myRole);
  bool isExcoMember(Map<String,dynamic> m) {
    final role = (m['role'] ?? '').toString();
    return role == 'executive' || role == 'admin' || role == 'super_admin' || ((m['exco_office'] ?? '').toString().isNotEmpty && m['exco_approved'] == true);
  }
  Future<void> promote(Map<String,dynamic> member,String value)async{
    setState(()=>busy=member['id'].toString());
    try {
      await Supabase.instance.client.from('profiles').update({'current_level':value}).eq('id',member['id']);
      if(!mounted)return;
      setState(()=>notice='Level updated for ${member['display_name']}.');
      await load();
    } catch (e) {
      if(mounted)setState(()=>notice='Could not update member level. Check administrator permissions and connection.');
    } finally {
      if(mounted)setState(()=>busy='');
    }
  }
  Future<void> _openExcoAssignSheet(Map<String,dynamic> member) async {
    var selectedRole = ['student','executive','admin'].contains(member['role']?.toString()) ? member['role'].toString() : 'student';
    var selectedOffice = excoOffices.contains(member['exco_office']?.toString()) ? member['exco_office'].toString() : excoOffices.first;
    var approved = member['exco_approved'] == true;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(20, 20, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('EXCO Assignment · ${member['display_name'] ?? 'Member'}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: fcnInk)),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  value: selectedRole,
                  decoration: const InputDecoration(labelText: 'Account role'),
                  items: const [
                    DropdownMenuItem(value: 'student', child: Text('Regular Student')),
                    DropdownMenuItem(value: 'executive', child: Text('EXCO Member')),
                    DropdownMenuItem(value: 'admin', child: Text('Central Administrator')),
                  ],
                  onChanged: (v) {
                    if (v == null) return;
                    setSheetState(() {
                      selectedRole = v;
                      approved = v != 'student';
                    });
                  },
                ),
                if (selectedRole != 'student') ...[
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: selectedOffice,
                    decoration: const InputDecoration(labelText: 'EXCO Office / Unit'),
                    items: excoOffices.map((o) => DropdownMenuItem(value: o, child: Text(o))).toList(),
                    onChanged: (v) {
                      if (v != null) setSheetState(() => selectedOffice = v);
                    },
                  ),
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Approved for EXCO Portal'),
                    value: approved,
                    onChanged: (v) => setSheetState(() => approved = v),
                  ),
                ],
                const SizedBox(height: 14),
                FilledButton(
                  onPressed: () async {
                    Navigator.pop(ctx);
                    await _saveExcoAssignment(
                      member,
                      role: selectedRole,
                      office: selectedRole == 'student' ? null : selectedOffice,
                      approved: selectedRole != 'student' && approved,
                    );
                  },
                  child: const Text('Save EXCO Assignment'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
  Future<void> _saveExcoAssignment(Map<String,dynamic> member,{required String role,required String? office,required bool approved}) async {
    setState(()=>busy=member['id'].toString());
    try {
      final client = Supabase.instance.client;
      var saved = false;
      try {
        final res = await client.functions.invoke('fcn-exco-auth', body: {
          'action': 'update_exco_access',
          'member_id': member['id'],
          'role': role,
          'exco_office': office,
          'exco_approved': approved,
        });
        if (res.status >= 200 && res.status < 300 && res.data is Map && res.data['success'] == true) {
          saved = true;
        }
      } catch (_) {}
      if (!saved) {
        await client.from('profiles').update({
          'role': role,
          'exco_office': office,
          'exco_approved': approved,
        }).eq('id', member['id']);
      }
      if (!mounted) return;
      setState(() => notice = role == 'student' ? '${member['display_name']} set to Regular Member.' : '${member['display_name']} assigned to $office.');
      await load();
    } catch (_) {
      if (mounted) setState(() => notice = 'Could not update EXCO assignment.');
    } finally {
      if (mounted) setState(() => busy = '');
    }
  }
  @override Widget build(BuildContext context){
    final visible=members.where((m) {
      final textOk = ('${m['display_name']} ${m['registration_number']} ${m['exco_office'] ?? ''}').toLowerCase().contains(filter.toLowerCase());
      if (!textOk) return false;
      if (roleFilter == 'exco') return isExcoMember(m);
      if (roleFilter == 'regular') return !isExcoMember(m);
      return true;
    }).toList();
    return Scaffold(appBar:AppBar(title:const Text('Member administration')),body:loading?const FcnSkeletonList(count: 5):!allowed?Center(child:Padding(padding:const EdgeInsets.all(24),child:Text(notice,textAlign:TextAlign.center))):ListView(padding:const EdgeInsets.all(16),children:[
      Text('Manage members & EXCO status',style:Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight:FontWeight.w800)),
      const SizedBox(height:6),const Text('Promote nursing levels and assign which fellowship members serve on the Executive Council.',style:TextStyle(color:fcnMuted,height:1.5)),
      const SizedBox(height:12),
      Wrap(spacing:8,runSpacing:8,children:[
        ChoiceChip(label:Text('All (${members.length})'),selected:roleFilter=='all',onSelected:(_)=>setState(()=>roleFilter='all')),
        ChoiceChip(label:Text('EXCO (${members.where(isExcoMember).length})'),selected:roleFilter=='exco',onSelected:(_)=>setState(()=>roleFilter='exco')),
        ChoiceChip(label:Text('Regular (${members.where((m)=>!isExcoMember(m)).length})'),selected:roleFilter=='regular',onSelected:(_)=>setState(()=>roleFilter='regular')),
      ]),
      const SizedBox(height:12),TextField(onChanged:(v)=>setState(()=>filter=v),decoration:const InputDecoration(prefixIcon:Icon(Icons.search),labelText:'Search name or registration number')),
      const SizedBox(height:12),...visible.map((m)=>Card(color:Colors.white,child:Padding(padding:const EdgeInsets.all(14),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Row(children:[
          Expanded(child:Text((m['display_name']??'Member').toString(),style:const TextStyle(fontWeight:FontWeight.w800,fontSize:15))),
          Container(padding:const EdgeInsets.symmetric(horizontal:10,vertical:4),decoration:BoxDecoration(color:isExcoMember(m)?fcnMint:const Color(0xFFF3F6F4),borderRadius:BorderRadius.circular(999)),child:Text(isExcoMember(m)?((m['exco_office']??'EXCO').toString()):'Regular Member',style:TextStyle(fontSize:11,fontWeight:FontWeight.w700,color:isExcoMember(m)?fcnGreenDark:fcnMuted))),
        ]),
        const SizedBox(height:3),Text((m['registration_number']??'').toString(),style:const TextStyle(color:fcnMuted)),
        const SizedBox(height:10),Row(children:[const Text('Current level',style:TextStyle(fontWeight:FontWeight.w700)),const Spacer(),DropdownButton<String>(value:['100','200','300','400','500'].contains(m['current_level']?.toString())?m['current_level'].toString():'100',items:['100','200','300','400','500'].map((v)=>DropdownMenuItem(value:v,child:Text('$v Level'))).toList(),onChanged:busy==m['id']?null:(v){if(v!=null)promote(m,v);})]),
        if(isCentralAdmin)...[
          const SizedBox(height:6),
          Align(alignment:Alignment.centerRight,child:OutlinedButton.icon(onPressed:busy==m['id']?null:()=>_openExcoAssignSheet(m),icon:const Icon(Icons.verified_user_outlined,size:16),label:Text(isExcoMember(m)?'Manage EXCO':'Assign EXCO'))),
        ],
        if(busy==m['id'])const LinearProgressIndicator(color:fcnGreen),
      ])))),
      if(notice.isNotEmpty)...[const SizedBox(height:12),Text(notice,style:const TextStyle(color:fcnMuted))],
    ]));
  }
}

class AboutFcnScreen extends StatelessWidget {
  const AboutFcnScreen({super.key});
  @override
  Widget build(BuildContext context) {
    const units = [
      ('Evangelism Unit', 'Hospital outreaches, campus evangelism, and discipleship'),
      ('Prayer Unit', 'Weekly intercession, fasting chains, and exam prayer support'),
      ('Holistic Voices Unit', 'Worship, choral ministry, and retreat ministrations'),
      ('Academics Unit', '100–500L tutorials, study guides, and CBT preparation'),
    ];
    return Scaffold(
      appBar: AppBar(title: const Text('About FCN Unimaid')),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: fcnGreen, borderRadius: BorderRadius.circular(22)),
            child: const Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Fellowship of Christian Nurses', style: TextStyle(color: Color(0xFFB9D9C2), fontSize: 12, fontWeight: FontWeight.w700, letterSpacing: 0.15)),
                SizedBox(height: 8),
                Text('University of Maiduguri Chapter', style: TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w900)),
                SizedBox(height: 10),
                Text(
                  'To raise Christ-centred nursing professionals at the University of Maiduguri who combine spiritual integrity, clinical competence, and compassionate service.',
                  style: TextStyle(color: Color(0xFFE0EEE4), height: 1.5),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Card(
            color: Colors.white,
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Mission & History', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: fcnGreenDark)),
                  SizedBox(height: 8),
                  Text(
                    'FCN UNIMAID nurtures nursing students across 100–500 Level and alumni in the Word of God, prayer, academic excellence, ethical practice, and permanent institutional stewardship.',
                    style: TextStyle(color: fcnMuted, height: 1.55),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const Text('Units & Departments', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: fcnInk)),
          const SizedBox(height: 8),
          ...units.map((u) => Card(
                color: Colors.white,
                child: ListTile(
                  leading: const Icon(Icons.layers_outlined, color: fcnGreen),
                  title: Text(u.$1, style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text(u.$2),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const UnitsDirectoryScreen())),
                ),
              )),
        ],
      ),
    );
  }
}

class UnitsDirectoryScreen extends StatelessWidget {
  const UnitsDirectoryScreen({super.key});
  static String _unitImageFor(String slug) {
    switch (slug) {
      case 'evangelism':
        return 'assets/images/unit-evangelism.jpg';
      case 'prayer':
        return 'assets/images/unit-prayer.jpg';
      case 'holistic-voices':
        return 'assets/images/unit-holistic-voices.jpg';
      case 'academics':
        return 'assets/images/unit-academics.jpg';
      default:
        return 'assets/images/hero-fellowship.jpg';
    }
  }
  @override
  Widget build(BuildContext context) {
    final fallbackUnits = [
      {'slug': 'evangelism', 'name': 'Evangelism Unit', 'description': 'Hospital & campus evangelism, rural missions, and follow-up discipleship.', 'meeting_schedule': 'Wednesdays · 4:00 PM'},
      {'slug': 'prayer', 'name': 'Prayer Unit', 'description': 'Weekly prayer meetings, intercession chains, and spiritual support.', 'meeting_schedule': 'Fridays · 5:00 PM'},
      {'slug': 'holistic-voices', 'name': 'Holistic Voices Unit', 'description': 'Worship, choral ministry, and special ministrations.', 'meeting_schedule': 'Saturdays · 4:00 PM'},
      {'slug': 'academics', 'name': 'Academics Unit', 'description': '100–500 Level tutorials, study resources, and CBT guidance.', 'meeting_schedule': 'Tuesdays · 4:30 PM'},
    ];
    return Scaffold(
      appBar: AppBar(title: const Text('Units & Departments')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: Supabase.instance.isInitialized
            ? Supabase.instance.client.from('fcn_units').select('slug,name,description,coordinator_name,meeting_schedule').eq('status', 'active').order('sort_order')
            : Future.value([]),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting && Supabase.instance.isInitialized) {
            return const FcnSkeletonCards(count: 4);
          }
          final rows = (snapshot.hasData && (snapshot.data?.isNotEmpty ?? false)) ? snapshot.data! : fallbackUnits;
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: rows.length,
            separatorBuilder: (_, __) => const SizedBox(height: 12),
            itemBuilder: (context, i) {
              final u = rows[i];
              final slug = (u['slug'] ?? '').toString();
              final asset = _unitImageFor(slug);
              return Container(
                height: 196,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(22),
                  gradient: const LinearGradient(colors: [fcnGreen, fcnGreenDark], begin: Alignment.topLeft, end: Alignment.bottomRight),
                  boxShadow: const [BoxShadow(color: Color(0x1E063E23), blurRadius: 18, offset: Offset(0, 8))],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(22),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image.asset(asset, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const SizedBox.shrink()),
                      Container(
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [Color(0x66062E19), Color(0xEB04180D)],
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            Text(
                              (u['meeting_schedule'] ?? 'Weekly schedule').toString(),
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFFA7F3C8)),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              (u['name'] ?? 'Fellowship Unit').toString(),
                              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              (u['description'] ?? '').toString(),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: Color(0xFFE4F5EA), height: 1.45, fontSize: 13),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Coordinator: ${u['coordinator_name'] ?? 'Unit Coordinator'}',
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFFCCF7DA)),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

class AlumniPlatformScreen extends StatelessWidget {
  const AlumniPlatformScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('FCN Alumni Platform')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: Supabase.instance.isInitialized
            ? Supabase.instance.client.rpc('get_alumni_directory', params: {'p_query': null}).then((v) => List<Map<String, dynamic>>.from(v as List))
            : Future.value([]),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const FcnSkeletonList(count: 4);
          }
          final rows = snapshot.data ?? [];
          if (rows.isEmpty) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Graduated FCN members can update their profile to Alumni status to appear here and stay connected across generations.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: fcnMuted, height: 1.5),
                ),
              ),
            );
          }
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: rows.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final a = rows[i];
              final aid = (a['id'] ?? '').toString();
              return Card(
                color: Colors.white,
                child: ListTile(
                  leading: const CircleAvatar(backgroundColor: fcnMint, child: Icon(Icons.school_outlined, color: fcnGreen)),
                  title: Text((a['display_name'] ?? 'Alumnus').toString(), style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text('${a['graduation_session'] ?? 'Alumni'} · ${a['workplace_or_specialty'] ?? 'Nursing Practice'}'),
                  onTap: aid.isNotEmpty
                      ? () => Navigator.push(context, MaterialPageRoute(builder: (_) => PublicMemberProfileScreen(memberId: aid)))
                      : null,
                ),
              );
            },
          );
        },
      ),
    );
  }
}

class DigitalArchivesScreen extends StatelessWidget {
  const DigitalArchivesScreen({super.key});
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Digital Archives')),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: Supabase.instance.isInitialized
            ? Supabase.instance.client.from('academic_sessions').select('session_label,theme,president_name,is_current').order('session_label', ascending: false)
            : Future.value([]),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting && Supabase.instance.isInitialized) {
            return const FcnSkeletonList(count: 3);
          }
          final rows = (snapshot.hasData && (snapshot.data?.isNotEmpty ?? false))
              ? snapshot.data!
              : [
                  {'session_label': '2026/2027', 'theme': 'Faith, Knowledge & Service Across Generations', 'is_current': true},
                  {'session_label': '2025/2026', 'theme': 'Stewards of Compassion & Excellence', 'is_current': false},
                  {'session_label': '2024/2025', 'theme': 'Rooted in Christ, Serving Humanity', 'is_current': false},
                ];
          return ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: rows.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final s = rows[i];
              return Card(
                color: Colors.white,
                child: ListTile(
                  leading: const Icon(Icons.folder_outlined, color: fcnGreen, size: 30),
                  title: Text('${s['session_label']} Academic Session', style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text('${s['theme'] ?? 'Permanent FCN Archive'}\nFolders: First Semester · Second Semester'),
                  isThreeLine: true,
                  trailing: s['is_current'] == true ? const Chip(label: Text('Current')) : null,
                ),
              );
            },
          );
        },
      ),
    );
  }
}

class ExcoPortalLoginScreen extends StatefulWidget {
  const ExcoPortalLoginScreen({super.key});
  @override
  State<ExcoPortalLoginScreen> createState() => _ExcoPortalLoginScreenState();
}

class _ExcoPortalLoginScreenState extends State<ExcoPortalLoginScreen> {
  final username = TextEditingController(), password = TextEditingController();
  bool busy = false, hide = true;
  String error = '';
  @override
  void dispose() {
    username.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    final id = username.text.trim();
    if (id.isEmpty || password.text.isEmpty) {
      setState(() => error = 'Enter your registered full name and individual password.');
      return;
    }
    if (validRegistration(id)) {
      setState(() => error = 'EXCO login requires your registered full name or executive username, not your student ID number.');
      return;
    }
    if (!Supabase.instance.isInitialized) {
      setState(() => error = 'App configuration is incomplete.');
      return;
    }
    setState(() {
      busy = true;
      error = '';
    });
    try {
      final res = await Supabase.instance.client.functions.invoke('fcn-exco-auth', body: {
        'action': 'login',
        'mode': 'exco',
        'identifier': id,
        'password': password.text,
      });
      final data = res.data;
      if (res.status >= 200 && res.status < 300 && data is Map && data['success'] == true && data['session'] is Map) {
        final refresh = data['session']['refresh_token']?.toString() ?? '';
        await Supabase.instance.client.auth.setSession(refresh);
        if (mounted) Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const ExcoPortalScreen()));
      } else {
        setState(() => error = data is Map ? (data['error'] ?? 'EXCO authorization denied.').toString() : 'EXCO sign in failed.');
      }
    } catch (_) {
      setState(() => error = 'Could not verify executive credentials. Check connection and try again.');
    }
    if (mounted) setState(() => busy = false);
  }

  @override
  Widget build(BuildContext context) {
    return AuthScaffold(
      title: 'EXCO Administration Portal',
      subtitle: 'Restricted to authorized executives · Log in with your registered name (NOT student ID)',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: username,
            decoration: const InputDecoration(
              labelText: 'Registered full name or EXCO username',
              hintText: 'Your registered full name or EXCO username',
              prefixIcon: Icon(Icons.person_outline),
            ),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: password,
            obscureText: hide,
            decoration: InputDecoration(
              labelText: 'Executive password',
              prefixIcon: const Icon(Icons.lock_outline),
              suffixIcon: IconButton(
                onPressed: () => setState(() => hide = !hide),
                icon: Icon(hide ? Icons.visibility_outlined : Icons.visibility_off_outlined),
              ),
            ),
          ),
          if (error.isNotEmpty) ErrorBanner(error),
          const SizedBox(height: 18),
          FilledButton(onPressed: busy ? null : submit, child: Text(busy ? 'Verifying…' : 'Enter EXCO Portal')),
        ],
      ),
    );
  }
}

class ExcoPortalScreen extends StatefulWidget {
  const ExcoPortalScreen({super.key});
  @override
  State<ExcoPortalScreen> createState() => _ExcoPortalScreenState();
}

class _ExcoPortalScreenState extends State<ExcoPortalScreen> {
  final titleCtrl = TextEditingController(), summaryCtrl = TextEditingController();
  String session = '2026/2027', semester = 'First Semester', office = 'President', reportType = 'executive_report';
  bool loading = true, authorized = false, submitting = false;
  String notice = '';
  List<Map<String, dynamic>> reports = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    titleCtrl.dispose();
    summaryCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (!Supabase.instance.isInitialized) {
      if (mounted) setState(() { loading = false; notice = 'Supabase is not configured in this build.'; });
      return;
    }
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) {
      if (mounted) setState(() { loading = false; notice = 'EXCO sign in required.'; });
      return;
    }
    try {
      final prof = await Supabase.instance.client.from('profiles').select('role,exco_office,exco_approved').eq('id', user.id).maybeSingle();
      final role = prof?['role']?.toString() ?? 'student';
      final ok = ['admin', 'super_admin'].contains(role) || (role == 'executive' && prof?['exco_approved'] != false);
      if (!ok) {
        if (mounted) setState(() { loading = false; notice = 'Only approved executives can access EXCO reports.'; });
        return;
      }
      final rep = await Supabase.instance.client.from('exco_reports').select('id,title,academic_session,semester,office_or_unit,report_type,approval_status,submitted_by_name').order('submitted_at', ascending: false).limit(50);
      if (mounted) {
        setState(() {
          authorized = true;
          loading = false;
          reports = List<Map<String, dynamic>>.from(rep);
        });
      }
    } catch (_) {
      if (mounted) setState(() { authorized = true; loading = false; notice = 'Deploy latest database migration to enable EXCO reports.'; });
    }
  }

  Future<void> _submitReport() async {
    if (!Supabase.instance.isInitialized || titleCtrl.text.trim().isEmpty) return;
    final user = Supabase.instance.client.auth.currentUser;
    if (user == null) return;
    setState(() => submitting = true);
    try {
      final prof = await Supabase.instance.client.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
      await Supabase.instance.client.from('exco_reports').insert({
        'title': titleCtrl.text.trim(),
        'academic_session': session,
        'semester': semester,
        'office_or_unit': office,
        'report_type': reportType,
        'summary': summaryCtrl.text.trim().isEmpty ? null : summaryCtrl.text.trim(),
        'submitted_by': user.id,
        'submitted_by_name': (prof?['display_name'] ?? 'Executive').toString(),
      });
      titleCtrl.clear();
      summaryCtrl.clear();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Report archived successfully.')));
      }
      await _load();
    } catch (e) {
      if (mounted) setState(() => notice = 'Could not submit report: $e');
    }
    if (mounted) setState(() => submitting = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('EXCO Administration Portal')),
      body: loading
          ? const FcnSkeletonList(count: 5)
          : !authorized
              ? Center(child: Padding(padding: const EdgeInsets.all(24), child: Text(notice, textAlign: TextAlign.center)))
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      color: Colors.white,
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text('Submit Executive / Unit Report', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: fcnGreenDark)),
                            const SizedBox(height: 12),
                            TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'Report title')),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              value: session,
                              decoration: const InputDecoration(labelText: 'Academic session'),
                              items: ['2026/2027', '2025/2026', '2024/2025'].map((v) => DropdownMenuItem(value: v, child: Text(v))).toList(),
                              onChanged: (v) => setState(() => session = v ?? '2026/2027'),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              value: semester,
                              decoration: const InputDecoration(labelText: 'Semester'),
                              items: ['First Semester', 'Second Semester', 'Full Session'].map((v) => DropdownMenuItem(value: v, child: Text(v))).toList(),
                              onChanged: (v) => setState(() => semester = v ?? 'First Semester'),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              value: office,
                              decoration: const InputDecoration(labelText: 'Office / Unit'),
                              items: ['President', 'Vice President', 'General Secretary', 'Assistant General Secretary', 'Financial Secretary', 'Treasurer', 'Public Relations Officer', 'Prayer Coordinator', 'Evangelism Coordinator', 'Academics Coordinator', 'Holistic Voices Coordinator']
                                  .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                                  .toList(),
                              onChanged: (v) => setState(() => office = v ?? 'President'),
                            ),
                            const SizedBox(height: 10),
                            DropdownButtonFormField<String>(
                              value: reportType,
                              decoration: const InputDecoration(labelText: 'Report type'),
                              items: const [
                                DropdownMenuItem(value: 'executive_report', child: Text('Executive report')),
                                DropdownMenuItem(value: 'unit_report', child: Text('Unit report')),
                                DropdownMenuItem(value: 'financial_report', child: Text('Financial report')),
                                DropdownMenuItem(value: 'meeting_minutes', child: Text('Meeting minutes')),
                                DropdownMenuItem(value: 'official_document', child: Text('Official document')),
                                DropdownMenuItem(value: 'handover_record', child: Text('Handover record')),
                              ],
                              onChanged: (v) => setState(() => reportType = v ?? 'executive_report'),
                            ),
                            const SizedBox(height: 10),
                            TextField(controller: summaryCtrl, maxLines: 3, decoration: const InputDecoration(labelText: 'Executive summary')),
                            const SizedBox(height: 14),
                            FilledButton(onPressed: submitting ? null : _submitReport, child: Text(submitting ? 'Archiving…' : 'Submit & Archive Report')),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const Text('Archived Reports', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    if (notice.isNotEmpty) Text(notice, style: const TextStyle(color: fcnMuted)),
                    ...reports.map((r) => Card(
                          color: Colors.white,
                          child: ListTile(
                            leading: const Icon(Icons.description_outlined, color: fcnGreen),
                            title: Text((r['title'] ?? 'Report').toString(), style: const TextStyle(fontWeight: FontWeight.w800)),
                            subtitle: Text('${r['academic_session']} · ${r['semester']} · ${r['office_or_unit']}\nBy ${r['submitted_by_name']} (${r['approval_status']})'),
                            isThreeLine: true,
                          ),
                        )),
                  ],
                ),
    );
  }
}

