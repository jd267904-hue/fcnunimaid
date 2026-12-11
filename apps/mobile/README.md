# FCN Unimaid mobile app

Flutter application scaffold for Android/iOS. Shared backend: Supabase. Binary media: Cloudinary.

Run with configured public Supabase values:

```sh
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://wezlzxlzuumudhyqnrdq.supabase.co --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Do not include service-role or Cloudinary API secret values in the app.
