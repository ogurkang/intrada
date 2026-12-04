# Intrada Mobil (Android / iOS)

Bu klasör Intrada'nın telefon uygulaması kabuğudur. Uygulama açılınca `https://intrada.adapazari.bel.tr` adresini tam ekran gösterir; internet yoksa `www/cevrimdisi.html` görünür. Web tarafındaki her güncelleme uygulamaya kendiliğinden yansır.

| Bilgi | Değer |
|-------|-------|
| Uygulama adı | Intrada |
| Uygulama kimliği (paket adı) | `tr.bel.adapazari.intrada` |
| Sürüm | 1.0 (versionCode 1) |
| Android en düşük sürüm | Android 8.0 (API 26) |

> Uygulama kimliği mağazaya ilk yüklemeden sonra **değiştirilemez**.

## Android

### 1. Bir kerelik kurulum

1. [Android Studio](https://developer.android.com/studio) indirip kurun (Java ve Android SDK birlikte gelir).
2. İlk açılışta "Standard" kurulumu seçip bileşenlerin inmesini bekleyin.

### 2. Deneme APK'sı (telefona doğrudan kurmak için)

```powershell
cd mobil
npm run android:ac
```

Android Studio açılınca: **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
Çıkan dosya: `android/app/build/outputs/apk/debug/app-debug.apk`. Telefona gönderip kurabilirsiniz (telefonda "bilinmeyen kaynaklara izin" istenir).

### 3. Mağaza paketi (AAB)

1. Android Studio: **Build → Generate Signed App Bundle or APK → Android App Bundle**.
2. "Create new…" ile imza anahtarı (keystore) oluşturun.
   - Dosyayı **repo dışında** güvenli bir yerde saklayın ve şifresini kaydedin.
   - Bu anahtar kaybolursa uygulama güncellenemez (Play App Signing açıksa Google üzerinden sıfırlanabilir).
3. `release` seçip bitirin. Çıkan `.aab` dosyası Google Play Console'a yüklenir.

## iOS (Mac olmadan, Codemagic ile)

Ön koşul: Apple Developer hesabı (kurum adına önerilir).

1. [codemagic.io](https://codemagic.io) hesabı açıp GitHub `intrada` deposunu bağlayın.
2. App Store Connect'te bir API anahtarı oluşturun (Users and Access → Integrations → App Store Connect API).
3. Codemagic → Team settings → Integrations → App Store Connect: anahtarı **`intrada_asc`** adıyla ekleyin.
4. App Store Connect'te `tr.bel.adapazari.intrada` kimliğiyle yeni uygulama kaydı açın.
5. Codemagic'te `ios-testflight` iş akışını başlatın. Tarif reponun kökündeki `codemagic.yaml` dosyasındadır; başarılı derleme TestFlight'a düşer.

## İkon ve açılış ekranı

Kaynak: `public/branding/belediye-amblem.png`. Değiştirmek için:

```powershell
cd mobil
node scripts/splash-hazirla.mjs
npm run ikonlar
npx cap sync
```

## Sürüm yükseltme

- Android: `android/app/build.gradle` içinde `versionCode` (her yüklemede +1) ve `versionName`.
- iOS: derleme numarasını Codemagic otomatik artırır; sürüm adı Xcode projesinde `MARKETING_VERSION`.

## Henüz yapılmayanlar

- PDF/Excel indirme: uygulama içinde `download` bağlantıları çalışmaz; yerel dosya eklentisi gerekecek.
- Push bildirim ve biyometrik giriş.
- Web ekranlarının telefona uyumu (menü, listeler, formlar).

Ayrıntı: `docs/MOBIL_UYGULAMA_PLANI.md`.
