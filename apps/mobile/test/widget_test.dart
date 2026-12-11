import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/material.dart';
import 'package:fcn_unimaid/main.dart';

void main() {
  test('registration format accepts the agreed pattern only', () {
    expect(validRegistration('22/01/06/0008'), isTrue);
    expect(validRegistration('NN/01/06/NNNN'), isFalse);
    expect(validRegistration('22-01-06-0008'), isFalse);
    expect(validRegistration('22/02/06/0008'), isFalse);
  });

  testWidgets('welcome onboarding advances through all three steps to sign in', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const FcnApp());
    await tester.pumpAndSettle();

    expect(find.text('FCN Unimaid'), findsOneWidget);
    expect(find.text('Growing in faith.\nServing with love.'), findsOneWidget);
    expect(find.text('Skip'), findsOneWidget);
    expect(find.text('Next  →'), findsOneWidget);
    expect(find.text('New member? Create account'), findsOneWidget);

    await tester.tap(find.text('Next  →'));
    await tester.pumpAndSettle();
    expect(find.text('Learn. Practice.\nBecome excellent.'), findsOneWidget);

    await tester.tap(find.text('Next  →'));
    await tester.pumpAndSettle();
    expect(find.text('Connect. Encourage.\nServe together.'), findsOneWidget);

    await tester.tap(find.text('Get started  →'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Sign in'), findsOneWidget);
  });
}
