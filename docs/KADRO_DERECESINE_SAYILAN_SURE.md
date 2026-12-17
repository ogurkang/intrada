# Kadro Derecesine Sayılan Süre (657 m.68/B)

Bu belge Intrada’daki **Kadro Derecesine Sayılan Süre** ekranının (`/bildirim/derece-yukseltme`) kurallarını ve şartlarını tek yerde tutar. Talepler çakışırsa veya geliştirme sırasında belirsizlik olursa önce buraya bakılır; kod ile belge ayrılırsa belge güncellenir.

## Amaç

657 sayılı Kanun m.68/B kapsamında kamu / özel hizmet dönemlerinden, mezuniyet sonrası sayılan süreyi hesaplamak; öğrenim durumuna göre 1–2. veya 3–4. derece kadro şartının sağlanıp sağlanmadığını göstermek.

## Ekranlar

| Ekran | Yol |
|-------|-----|
| Liste | `/bildirim/derece-yukseltme` |
| Yeni | `/bildirim/derece-yukseltme/yeni` |
| Düzenle | `/bildirim/derece-yukseltme/[id]/duzenle` |
| Görüntüle + PDF | `/bildirim/derece-yukseltme/[id]` |

Yeni / düzenle: form üstte tam genişlik; **önizleme altta tam genişlik**. Süre metinleri `Y yıl A ay G gün (N gün)` biçimindedir (360 gün yılı toplamı).

## Takvim ve süre (360 gün yılı)

- Yıl = **360** gün, ay = **30** gün.
- İki tarih arası ham süre: ordinal farkı (`tarihFarki360Gun`); ayın 31’i ordinale 30 olarak girer.
- İşten çıkış boşsa referans tarih **bugün** (Europe/Istanbul).
- Askerlik: `[başlama, terhis)` — terhis günü dahil değil; kamu gibi 4/4.

## Hizmet satırı alanları

| Alan | Açıklama |
|------|----------|
| Hizmet türü | `kamu` (4/4) veya `ozel` (3/4, 6 yıl / 2160 gün tavanı) |
| İşe giriş / işten çıkış | Dönem tarihleri |
| Süre (360) | Tarihler arası hesaplanan süre (salt okunur) |
| PGS | Aynı süre; varsayılan salt okunur |
| Elle giriş | İşaretlenince PGS yıl/ay/gün düzenlenir; **hesapta PGS kullanılır** |
| Açıklama | Kamu: tavan yok; özel: 6 yıl sınırına tabi |

Elle girişte PGS yıl/ay/gün düzenlenir; yazılan süre yine mezuniyet sonrası üst sınırı aşamaz (mezuniyet öncesi sayılmaz).

## Çakışma

Aynı takvim gününde kamu ve özel çakışırsa **kamu önceliklidir**. Özel süre birleştirilir, 3/4 uygulanır, sonra 2160 gün tavanı kesilir.

## Öğrenim

### İlk yükseköğrenim

Mezuniyet tarihine göre en erken yükseköğrenim kaydı (önlisans / lisans / yüksek lisans / doktora). Hesapta mezuniyet öncesi hizmet kırpılır (elle giriş dahil).

### Mevcut öğrenim sırası (merdiven)

İlk yükseköğrenim düzeyinden başlayarak:

- İlk **önlisans** → Önlisans → Lisans → Yüksek Lisans → Doktora  
- İlk **lisans** → Lisans → Yüksek Lisans → Doktora  
- İlk **yüksek lisans** → Yüksek Lisans → Doktora  
- İlk **doktora** → Doktora  

Yalnız kayıtlı basamaklar gösterilir (boş öğrenim başlığı yazılmaz). PDF’de numaralı ve satır satır listelenir.

Elle girişte PGS toplam gün olarak düzenlenir; yazılan gün 360 gün yılıyla yıl/ay/gün’e çevrilir.

### Hedef kadro satır bandı

En yüksek öğrenim düzeyine göre:

| Öğrenim | Gösterilen satırlar | Gizlenen |
|---------|---------------------|----------|
| Lisans ve üzeri | «4 yıl ve üzeri yükseköğrenim» (1–2 ve 3–4) | «4 yıldan az…» |
| Yalnız önlisans | «4 yıldan az yükseköğrenim» (1–2 ve 3–4) | «4 yıl ve üzeri…» |
| Yükseköğrenim yok | Dört satırın hepsi | — |

### Gereken hizmet süresi (360 gün × yıl)

| Hedef | 4 yıl+ öğrenim | 4 yıldan az öğrenim |
|-------|----------------|---------------------|
| 1. ve 2. derece | 10 yıl | 12 yıl |
| 3. ve 4. derece | 8 yıl | 10 yıl |

### Lisans+ ve 8–10 yıl arası

Toplam hesaplanan süre **≥ 8 yıl 0 ay 0 gün** ve **&lt; 10 yıl** ise (4 yıl+ bandında):

- **3. ve 4. derece:** şart sağlanıyor  
- **1. ve 2. derece:** şart sağlanmıyor; **Eksik Hizmet Süresi** ve açıklamada eksik süre yazılır  

Bu davranış `gerekenHizmetGun` + öğrenim bandı süzgeçinden doğal olarak çıkar.

## Değerlendirme özeti kalemleri

1. Kamu (çakışmasız) — 4/4  
2. Özel (ham)  
3. Özel (3/4 sonrası, tavanlı)  
4. Askerlik (hesaba dahil)  
5. Toplam hesaplanan süre  

## Veri modeli

- `derece_yukseltme_hesap` — üst kayıt (`hedef_kadro`, not)  
- `derece_yukseltme_hizmet` — dönemler; `elle_giris`, `pgs_gun`  
- Kayıt sonrası `calisan.kadro_derece_suresi_*` ve `kadro_derece_suresi_giris_tamam` güncellenir  

Migration: `supabase/migrations/20261203180000_derece_yukseltme_hesap.sql`,  
`supabase/migrations/20261204160000_derece_yukseltme_pgs_elle.sql`

## Kod girişleri

- Hesap: `src/lib/derece-yukseltme-68b.ts`  
- Tablo metinleri: `src/lib/derece-yukseltme-gorunum.ts`  
- Form: `src/components/bildirim/DereceYukseltmeFormClient.tsx`  
- PDF: `src/lib/derece-yukseltme-pdf.ts`

## Değişiklik disiplini

1. Kural değişince önce bu belge, sonra kod.  
2. Eski ekranlarla bire bir uyum isteniyorsa referans ekran notu eklenir.  
3. Canlıya almadan önce PGS migration’ının Supabase’te uygulandığı doğrulanır.
