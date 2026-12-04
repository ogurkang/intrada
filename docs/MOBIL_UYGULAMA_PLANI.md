# Intrada Mobil Uygulama Planı (Capacitor)

Durum: **Android ve iOS kabuk projeleri `mobil/` klasöründe hazır** (ikon, açılış ekranı, çevrimdışı sayfa, iOS için `codemagic.yaml`). Derleme ve yükleme adımları: `mobil/README.md`. Kararlar netleştikçe bu belge güncellenir.

## Kararlar

| Konu | Karar |
|------|-------|
| Teknoloji | Capacitor (Android + iOS kabuğu) |
| Kullanıcılar | Intrada’da kayıtlı herkes (personel, amir, İK) |
| iOS derleme | Bulut derleme servisi (Mac yok) |
| Mağaza hesabı | Açık — aşağıdaki “Hesap kimin adına?” bölümüne bakın |

## Mimari

Intrada sunucu tarafına bağımlı (server action, Supabase SSR oturumu, `/api/...` PDF/Excel). Next.js statik dışa aktarım (`output: 'export'`) bu yüzden kullanılamaz.

Uygulama, canlı adresi açan bir kabuktur:

- `capacitor.config.ts` içinde `server.url = https://intrada.adapazari.bel.tr`
- Web güncellemeleri Vercel’e çıktığı an mobilde de geçerli; mağaza sürümü yalnızca kabuk değişince gerekir.
- Kabuğa eklenen yerel özellikler:
  - Push bildirim (izin onayı, duyuru, görev) — Firebase Cloud Messaging + APNs
  - Biyometrik giriş (parmak izi / Face ID) — oturum anahtarı cihazın güvenli deposunda
  - PDF/Excel indirme ve paylaşma (WebView’de `download` çalışmadığı için yerel dosya eklentisi)
  - Çevrimdışı ekranı (bağlantı yokken boş sayfa yerine anlamlı uyarı)
  - Harici bağlantıların (e-Devlet, YÖK vb.) sistem tarayıcısında açılması

## Aşamalar

### 1. Mobil uyum (web tarafı)

Kabuktan önce yapılmalı; aksi halde uygulama masaüstü ekranının küçültülmüşü olur.

- Sidebar: telefonda çekmece menü
- Listeler: yatay kaydırma yerine kart görünümü veya öncelikli sütunlar
- Formlar: tek sütun, büyük dokunma alanları
- Öncelik sırası: giriş, ana sayfa, izin talebi/onayı, bildirimler, personel kartı, bordro/belge görüntüleme
- `manifest` + ikonlar (PWA olarak da kurulabilir hale gelir; ücretsiz ara çözüm)

### 2. Android kabuğu

- `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`
- Uygulama kimliği (öneri): `tr.bel.adapazari.intrada`
- İkon, açılış ekranı, durum çubuğu rengi
- İmzalı APK/AAB; önce 5–10 kişilik deneme grubuna doğrudan APK dağıtımı

### 3. Yerel özellikler

- Push: Supabase’te cihaz token tablosu + bildirim gönderen sunucu fonksiyonu
- Biyometrik giriş
- Dosya indirme/paylaşma
- Supabase oturumunun WebView çerezlerinde kalıcılığı ve yeniden açılışta oturumun korunması test edilir

### 4. Yayın

- Google Play: kapalı test → üretim
- iOS: bulut derleme (Codemagic veya Ionic Appflow) → TestFlight → App Store
- KVKK aydınlatma metni ve gizlilik politikası adresi (mağazalar zorunlu tutar; `docs/KVKK_KULLANICI_BILGILENDIRME.md` temel alınabilir)

## Hesap kimin adına?

Kişisel hesapla açmak teknik olarak mümkün, ama bu uygulama için önerilmez:

- **Apple:** Hassas kişisel veri işleyen uygulamaların (Intrada’da TCKN, maaş, sağlık raporu vb. var) bir tüzel kişilik tarafından gönderilmesini istiyor (App Store Review Guideline 5.1.1). Kişisel hesapla reddedilme riski yüksek.
- **Google Play:** Yeni kişisel hesaplarda üretime çıkmadan önce en az 12 test kullanıcısıyla 14 gün kapalı test zorunlu. Geliştirici adı olarak mağazada kişinin adı görünür.
- **Devir:** Uygulamayı sonradan kurum hesabına taşımak iki mağazada da mümkün ama ek iş ve bekleme demek.
- **Sorumluluk:** Kurum verisi işleyen uygulamanın yayıncısı kişi olursa KVKK açısından veri sorumlusu ayrımı karışır.

**Öneri:** Hesaplar belediye adına açılsın.

- Google Play kurumsal hesap: bir kerelik ~25 $, D-U-N-S numarası istenir.
- Apple Developer (Organization): yıllık 99 $, D-U-N-S numarası istenir (ücretsiz alınır; birkaç gün–birkaç hafta sürebilir).

### Mağazasız alternatif

Uygulama yalnızca belediye çalışanlarına yönelik olduğu için herkese açık mağazada yayınlamak şart değil:

- **Android:** APK’nın doğrudan dağıtımı veya Managed Google Play (özel uygulama).
- **iOS:** Apple Business Manager üzerinden “Custom App” (yalnızca kurumun cihazlarına/kullanıcılarına). Bu da kurum hesabı ister.

Bu yol Apple’ın “yalnızca web sitesini saran uygulama” reddi riskini de azaltır.

## Açık sorular

1. Hesaplar belediye adına mı açılacak? D-U-N-S numarası var mı?
2. Herkese açık mağaza mı, yalnız çalışanlara özel dağıtım mı?
3. Push bildirimle ilk hangi olaylar gönderilsin? (izin onayı, duyuru, görev, bordro)
4. Bulut derleme servisi: Codemagic (ücretsiz katman var) mı, Ionic Appflow mu?
