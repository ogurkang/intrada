export type YoneticiDuyuru = {
  id: string
  baslik: string
  maddeler: string[]
}

/** Yeni bir geliştirme canlıya alınırken buraya yeni bir kayıt eklenir. Yönetici her kaydı bir kez görür. */
export const yoneticiDuyurulari: YoneticiDuyuru[] = [
  {
    id: '2026-12-10-ick-sms-onayli-gonderim',
    baslik: '10 Aralık 2026 — İç Kontrol: SMS onayla gönderilir',
    maddeler: [
      'İKEP hatırlatma SMS’i artık kendiliğinden gitmez. İç Kontrol Yönetimi › Gönderilecek SMS ekranında gönderim günü gelen satırlar seçilir, «Seçilenleri gönder» ile onaylanınca gider. Aynı kişiye birden çok eylem için tek SMS gider.',
      'Şimdilik test modu açıktır: SMS’ler gerçek kişilere değil test numarasına gider ve mesajın başında kimin yerine gittiği yazar. Test gönderimi «gönderildi» sayılmaz.',
    ],
  },
  {
    id: '2026-12-10-ick-gonderilecek-sms',
    baslik: '10 Aralık 2026 — İç Kontrol: Gönderilecek SMS Tablosu',
    maddeler: [
      'İç Kontrol Yönetimi › Gönderilecek SMS menüsü eklendi. Tamamlanma tarihine 10 gün kala hangi eylem için kime, hangi gün SMS gideceği burada önizlenir; bu ekrandan SMS gönderilmez. Telefon numaraları kısmen gizli gösterilir.',
      'İKEP hatırlatma SMS’i artık ADPZRIBLD başlığıyla gider. Başlık İletişim Yönetimi › Tanımlar’da tanımlı değilse SMS gönderilmez.',
    ],
  },
  {
    id: '2026-12-10-org-sema-pdf-sema-gorunumu',
    baslik: '10 Aralık 2026 — Organizasyon şeması PDF’i şema görünümünde',
    maddeler: [
      'Tanımlar → Organizasyon detayından indirilen PDF artık A4 dikey, tek sayfalık şema: Belediye Meclisi – Belediye Başkanı – Belediye Encümeni, başkana bağlı birimler, Başkan Yardımcıları ve altlarında müdürlükler.',
      'Müdürlük satırlarındaki «Bağlı BY» yazısı ekrandan kaldırıldı; bağlılık ağaç yapısından zaten görünür.',
    ],
  },
  {
    id: '2026-12-10-org-sema-by-surum-onarim',
    baslik: '10 Aralık 2026 — Organizasyon şeması sürümlerinde Başkan Yardımcısı onarımı',
    maddeler: [
      'Organizasyon Şeması - 2026/2, 2026/3 ve 2026/4 sürümlerinde boş kalan Başkan Yardımcısı kayıtları 2026/1’deki kişilerle dolduruldu.',
      'Geriye dönük sürüm oluşturulurken Başkan Yardımcısı atamaları artık yeni sürüme taşınır.',
    ],
  },
  {
    id: '2026-12-10-org-sema-by-pdf-derece-askerlik',
    baslik: '10 Aralık 2026 — Organizasyon BY adı, şema PDF, derece askerlik',
    maddeler: [
      'Tanımlar → Organizasyon detayında Başkan Yardımcısı satırında artık tüm yardımcılar değil, o satıra atanmış kişinin adı görünür; bağlı müdürlüklerde «Bağlı BY» satırı vardır.',
      'Organizasyon detayında şablon uyumlu kırmızı «PDF İndir» ile organizasyon şeması PDF alınır.',
      'Bildirim → Kadro Derecesine Sayılan Süre (68/B): Değerlendirme Bilgileri’nde askerlik süresi, işlenmiş Hitap tarihlerinden de gösterilir (mezuniyet kırpması kaldırıldı).',
    ],
  },
  {
    id: '2026-12-08-kimlik-karti-talep',
    baslik: '8 Aralık 2026 — Kimlik Kartı Talep Bildirimi',
    maddeler: [
      'Bildirim → Kimlik Kartı Talep Bildirimi: personel kimlik kartı kayıp / yenileme dilekçesi; Word çıktısı (Times New Roman 12pt).',
      'Admin kişi seçerek, kullanıcı kendi sicili için form oluşturur; sicil/unvan/müdürlük kadrodan, TCKN kişisel bilgilerden gelir.',
      'Makam satırı Basın Yayın ve Halkla İlişkiler Müdürlüğü’nedir; tarih işlem tarihidir.',
      'Sağlık taramasında kullanıcı rolünde Form Oluştur düğmesi açıldı.',
    ],
  },
  {
    id: '2026-12-08-saglik-kunye-sayfa-zorunlu',
    baslik: '8 Aralık 2026 — Künye tek kayıt, Word sayfa no, zorunlu alan popup',
    maddeler: [
      'Tanımlar → Künye: listede tek kayıt; tüm aktif müdürlükler formda hazır; yalnızca eksik SGK sicil numaraları girilir.',
      'Sağlık taraması Word çıktısında alt ortada sayfa numarası (1/3, 2/3…).',
      'Form kaydında eksik zorunlu alanlar popup listesiyle gösterilir.',
    ],
  },
  {
    id: '2026-12-08-saglik-taramasi-kunye',
    baslik: '8 Aralık 2026 — Sağlık Taraması Kontrol Formu ve Künye',
    maddeler: [
      'Bildirim → Sağlık Taraması Kontrol Formu: işe giriş / periyodik muayene formu; Word çıktısı; işlem geçmişi (saat ikonu).',
      'Tanımlar → Künye: işyeri unvan/adres/iletişim ve SGK–müdürlük eşlemesi; formda işyeri alanları buradan dolar.',
      'Yeni/Düzenle: İşyerinin ve Çalışanın salt okunur bölümleri açılır-kapanır; önceki iş yerleri zorunlu değildir.',
      'Detay ekranı yatay tam genişlikte beş bölüm: İş Yeri, Personel/Kimlik, Özgeçmiş/Soy Geçmişi, Tıbbi Anamnez, Muayene Beyanı.',
    ],
  },
  {
    id: '2026-12-03-yok-ogrenim-katalog',
    baslik: '3 Aralık 2026 — YÖK öğrenim kataloğu ve Öğrenim Bildirimi',
    maddeler: [
      'Tanımlar → YÖK Kataloğu: Atlas üniversite / akademik birim / program listesi ve senkron özeti.',
      'Öğrenim Bildirimi → Yeni Kayıt ve Düzenle (yeni sekme): öğrenim türüne göre YÖK kademeli seçim; Lisans’ta MYO gelmez; Yüksek Lisans/Doktora’da üniversite + enstitü/program serbest; listede yok serbest metin.',
      'Gösterim ve Excel’lerde Okul / Akademik Birim / Bölüm « / » ile birleşik yazılır.',
      'Raporlar: Öğrenim İşaret Tutarlılığı ve YÖK Öğrenim Eşleme (metinden fuzzy öneri, yüksek/orta toplu bağlama).',
    ],
  },
  {
    id: '2026-12-03-terfi-tarihce-sutunlar',
    baslik: '3 Aralık 2026 — Terfi tarihçe sütunları',
    maddeler: [
      'Terfi Ettirilenler - Tarihçe tablosu, Önizleme ile aynı sütun başlıklarını kullanır; yalnızca terfi sonrası (gerçekleşen) değerler gösterilir.',
      'Başlıkta Tümünü seç vardır; İşlem sütununda satır bazlı Geri Al düğmesi bulunur.',
    ],
  },
  {
    id: '2026-12-03-terfi-iyi-hal-onizleme',
    baslik: '3 Aralık 2026 — Terfi önizleme iyi hal düzeltmesi',
    maddeler: [
      'Terfi Ettir önizlemesinde yalnızca bir sonraki yılın iyi hal tarihine denk gelen personel (ör. sicil 197, 439) artık bu dönem listesine düşmez; iyi hal ilerlemesi yalnızca dönem penceresindeki tarihler için uygulanır.',
      'İyi Hal terfi tarihi sütununda eski tarih → sonrası bir alt satırda gösterilir.',
    ],
  },
  {
    id: '2026-12-03-adabel-toplu-ui-askerlik-kalem',
    baslik: '3 Aralık 2026 — ADABEL Toplu Güncelleme ve askerlik düzenle',
    maddeler: [
      'ADABEL Toplu Güncelleme: Kayıt Listesi / Toplu Güncelle sekmeleri; satırda kalem ile düzenleme; lacivert «< ADABEL Personeli» ve altında Başlık Ekle; Sıra No 1’den başlar.',
      'Askerlik süreleri listesinde Düzenle düğmesi kalem ikonuna çevrildi.',
    ],
  },
  {
    id: '2026-12-03-adabel-anasayfa-detay',
    baslik: '3 Aralık 2026 — ADABEL ana sayfa ve personel detayı',
    maddeler: [
      'ADABEL rolü ana sayfada artık yönetici panosu yerine 7 widget’lı ADABEL genel bakışını görür (şimdilik aktif / pasif personel sayıları).',
      'ADABEL Personeli detay linki (/link/…) ADABEL yöneticisine açılır; düzenleme yapılabilir.',
    ],
  },
  {
    id: '2026-12-02-adabel-toplu-guncelle',
    baslik: '2 Aralık 2026 — ADABEL Toplu Güncelleme',
    maddeler: [
      'ADABEL Süreç Yönetimi → İşlemler altında Toplu Güncelleme eklendi.',
      'Aktif personelde Sıra No / Ad Soyad salt okunur; varsayılan Hakediş Müdürlüğü ve Görevi satır veya toplu kaydedilir, kaydedilen kişi listeden düşer.',
      'Başlık Ekle ile yeni personel formundaki diğer alanlar (Ad Soyad hariç) kolon olarak eklenebilir.',
    ],
  },
  {
    id: '2026-12-02-personel-yeni-sicil-rakam',
    baslik: '2 Aralık 2026 — Yeni personel sicil no yalnızca rakam',
    maddeler: [
      'Yeni Personel ekranında Sicil No alanına yalnızca rakam girilebilir.',
    ],
  },
  {
    id: '2026-12-02-tr-baslik-yazim-yazarken',
    baslik: '2 Aralık 2026 — Başlık yazımı yazarken de uygulanır',
    maddeler: [
      'Caps Lock açıkken bile ilgili personel / öğrenim / aile metin alanlarında her kelimenin ilk harfi büyük, diğerleri küçük girilir (yazarken anlık).',
    ],
  },
  {
    id: '2026-12-02-tr-baslik-yazim',
    baslik: '2 Aralık 2026 — Personel metinlerinde başlık yazımı',
    maddeler: [
      'Adı Soyadı, Doğum Yeri, Anne/Baba Adı, Yakını, Açık adres, Görev yeri, Okul adı, Bölüm, Mesleği ile eş ve çocuk ad alanlarında her kelime Türkçe büyük harfle başlar (küçük/büyük giriş otomatik düzeltilir).',
      'Mevcut kayıtlardaki ilgili alanlar aynı kurala göre güncellendi.',
    ],
  },
  {
    id: '2026-12-02-askerlik-memur-kadro-kidem',
    baslik: '2 Aralık 2026 — Askerlik / Kadro derece liste filtreleri',
    maddeler: [
      'Askerlik Süreleri yalnızca memurları listeler; Sıra sütunu eklendi.',
      'Kadro Derecesine Sayılan Süre’de mevcut kurallara ek olarak kıdem yılı 9 ve altı filtrelenir; listede Kıdem Yılı gösterilir.',
    ],
  },
  {
    id: '2026-12-01-askerlik-toplu-kismi-kaydet',
    baslik: '1 Aralık 2026 — Askerlik Süreleri kısmi toplu kayıt',
    maddeler: [
      'Toplu Güncelle’de yalnızca tamamladığınız satırlar kaydedilir; diğer satırlardaki girişler silinmez.',
      'Kaydedilen personel listeden düşer; liste bitince menü kaybolur.',
    ],
  },
  {
    id: '2026-12-01-askerlik-tarih-standart',
    baslik: '1 Aralık 2026 — Askerlik tarihleri standart type=date',
    maddeler: [
      'Askerlik BT/TT alanları (Askerlik Süreleri, yeni personel, kişisel düzenleme) Doğum Tarihi ile aynı uncontrolled type="date" yapısına alındı; özel IsoDateInput kaldırıldı.',
    ],
  },
  {
    id: '2026-12-01-askerlik-tarih-imlec',
    baslik: '1 Aralık 2026 — Askerlik Süreleri tarih imleç düzeltmesi',
    maddeler: [
      'Askerlik Süreleri BT/TT alanları kişisel düzenleme ile aynı input sınıflarına alındı.',
      'Tarih yazarken «2» sonrası imleç kaybolması giderildi (satır bileşeni her render’da yeniden kurulmuyordu).',
    ],
  },
  {
    id: '2026-12-01-askerlik-sureleri-tarih-dogum',
    baslik: '1 Aralık 2026 — Askerlik Süreleri tarih girişi',
    maddeler: [
      'Askerlik Süreleri BT/TT alanları, Yeni Personel’deki Doğum Tarihi ile aynı type="date" yapısına alındı.',
    ],
  },
  {
    id: '2026-12-01-askerlik-bedelli-tarih',
    baslik: '1 Aralık 2026 — Askerlik Bedelli ve tarih girişi',
    maddeler: [
      'Askerlik durumuna «Bedelli» eklendi (Askerlik Süreleri, yeni personel ve kişisel bilgiler düzenleme).',
      'Askerlik BT/TT tarih alanlarında yıl yazarken kesilme sorunu giderildi.',
    ],
  },
  {
    id: '2026-12-01-gorev-ekle-ic-kaydirma',
    baslik: '1 Aralık 2026 — Görev Ekle iç kaydırma kaldırıldı',
    maddeler: [
      'ADABEL Görev Ekle ekranındaki iç kaydırma çubuğu kaldırıldı; yalnızca sayfa kaydırıcısı kullanılır.',
    ],
  },
  {
    id: '2026-12-01-form-layout-maliyet-tanim-buton',
    baslik: '1 Aralık 2026 — Form düzeni ve maliyet tanım düğmeleri',
    maddeler: [
      'ADABEL Personeli ekleme ve Görev Ekle ekranları sayfa genişliğine yayıldı (çok sütunlu düzen).',
      'Personel Maliyeti tanımlarında «Tanımlar» geri dönüşü çerçeveli «< Tanımlar» oldu; Kalem Ekle / Grup Ekle Kaydet’in sağına alındı.',
    ],
  },
  {
    id: '2026-12-01-gorev-ekle-kadro-derece-ayri',
    baslik: '1 Aralık 2026 — Görev Ekle, kadro derece süresi ve Askerlik TCKN',
    maddeler: [
      'ADABEL Görev Tanımları, Yerleşke Adresi gibi liste + «Görev Ekle» satırlı toplu ekleme sayfasına döndü.',
      'Askerlik Süreleri listesinde Ad Soyad’dan sonra TC Kimlik No sütunu var.',
      'Kadro Derecesine Sayılan Süre artık hizmet süresinden ayrı alan; geçici menü tüm memurları listeler. Görevlendirmede «Hizmet süresi» adı geri geldi; personel detayındaki «Görevlendirme Bildirimi» düğmesi kaldırıldı.',
      'Supabase’de 20261201180000_kadro_derece_suresi_ayri_alan.sql çalıştırılmalıdır.',
    ],
  },
  {
    id: '2026-12-01-adabel-gorev-toplu-ekle',
    baslik: '1 Aralık 2026 — ADABEL Görev Tanımları toplu ekleme',
    maddeler: [
      'Görev Tanımları ekranı yenilendi: tam genişlikte toplu ekleme alanı (her satıra bir görev); modal «Yeni Ekle» kaldırıldı.',
      'Eski görev tanımları temizlenir; listeyi toplu ekleme ile yeniden doldurun. Migration: 20261201170000_adabel_gorev_tanim_temizle.sql',
    ],
  },
  {
    id: '2026-12-01-adabel-gorev-tanim-hakedis',
    baslik: '1 Aralık 2026 — ADABEL Görev Tanımları ve Hakediş Müdürlüğü',
    maddeler: [
      'ADABEL Süreç Yönetimi → Tanımlar altına «Görev Tanımları» eklendi; ADABEL personelinde «Görevi» artık bu listeden seçilir (ekle / düzenle / liste formu).',
      'Personel detay ve düzenleme ekranına «Hakediş Müdürlüğü» eklendi; seçenekler Görev yeri ile aynı müdürlük/şirket listesidir.',
      'Supabase’de 20261201160000_adabel_gorev_tanim_hakedis.sql çalıştırılmalıdır (mevcut görev metinleri tanıma aktarılır).',
    ],
  },
  {
    id: '2026-12-01-adabel-surec-yonetimi',
    baslik: '1 Aralık 2026 — ADABEL Süreç Yönetimi',
    maddeler: [
      'Sol menüye «ADABEL Süreç Yönetimi» eklendi: İşlemler (ADABEL Personeli, Personel Maliyeti), Raporlar ve Tanımlar (Kalemler, Görev Grupları, Yasal Oranlar). Mevcut URL’ler aynı kaldı.',
      'Personel Yönetimi altındaki «ADABEL Personeli» duruyor; iki yerden aynı kayda gidilebilir, kişi detayındaki log kaydı korunur.',
      'Yetkilendirme’de «ADABEL» rolü (adabel_yonetici) seçilebilir; bu rol yalnızca ADABEL süreç ekranlarını görür. Kullanıcı rolünde «ADABEL» menü kutusu da açılabilir.',
      'Canlıya almadan önce Supabase’de migration 20261201140000_adabel_yonetici_rol.sql çalıştırılmalıdır.',
    ],
  },
  {
    id: '2026-12-01-sms-aktif-telefon-adabel',
    baslik: '1 Aralık 2026 — SMS İşlemleri personel listesi',
    maddeler: [
      'İletişim Yönetimi → SMS İşlemleri’nde aktif ve geçerli telefonu olan belediye personeli ile ADABEL Personeli birlikte listelenir.',
    ],
  },
  {
    id: '2026-12-01-askerlik-kadro-gorevlendirme',
    baslik: '1 Aralık 2026 — Askerlik / Kadro Derecesi süreleri ve Görevlendirme Bildirimi',
    maddeler: [
      'Çalışanlar altına geçici «Askerlik Süreleri» ve «Kadro Derecesine Sayılan Süre» menüleri eklendi; kaydedilen personel listeden düşer, liste bitince menü kaybolur.',
      'Kişisel Bilgiler’de Askerlik artık BT/TT ve süre ile gösterilir; Görevlendirme → Hizmet Bilgileri’nde süre «Kadro Derecesine Sayılan Süre (68/B)» adıyla yer alır.',
      'Görevlendirme bilgileri personel kartından değil, Bildirim Yönetimi → Görevlendirme Bildirimi üzerinden güncellenir.',
    ],
  },
  {
    id: '2026-12-01-ph-excel-ogrenim-askerlik',
    baslik: '1 Aralık 2026 — Personel Hareketleri Excel düzeni',
    maddeler: [
      'Personel Hareketleri Excel’inde hareket tipi işaretleri/etiketleri, öğrenim ve askerlik satırları (BT:/TT:, metin kaydır) hem mevcut kayıt Görüntüle → Excel hem Değiştir akışında aynı şekilde doldurulur.',
      'Öğrenim Bildirimi’nde mezuniyet tarihi kıdem tarihi gibi tarih seçici ile girilir.',
    ],
  },
  {
    id: '2026-11-30-ph-atanma-adabel-gorev',
    baslik: '30 Kasım 2026 — Personel Hareketleri ve ADABEL Görev Bilgileri',
    maddeler: [
      'Personel Hareketleri’ne «Atanma» tipi eklendi; İlk Atanma ile aynı kazanç/eski durum kurallarına bağlıdır. Excel checkbox, asalet, öğrenim, askerlik süresi, SDS, açıklama, imza tarihleri ve alt imza satırları güncellendi.',
      'ADABEL Personeli kartına Görev Bilgileri (görev türü, tarihler, durum, konum) eklendi.',
    ],
  },
  {
    id: '2026-11-30-pp-eko-program-mudurluk',
    baslik: '30 Kasım 2026 — Eko program maliyeti ve Program Geneli Eko',
    maddeler: [
      '«Ekonomik Sınıflandırma Program Maliyeti» eklendi: dikeyde ekonomik 1. düzey, yatayda tüm program adları; yalnızca t yılı.',
      'Program Geneli Ekonomik Sınıflandırma’da program altına müdürlük satırı eklendi; gösterge kodu Kod sütununda yer alır.',
    ],
  },
  {
    id: '2026-11-30-pp-program-geneli-eko',
    baslik: '30 Kasım 2026 — Program Geneli Ekonomik Sınıflandırma',
    maddeler: [
      'Performans Programı → Raporlar altına «Program Geneli Ekonomik Sınıflandırma Tablosu» eklendi.',
      'Dikeyde Program → Gösterge → Ödenek kodu/adı; yatayda ekonomik sınıflandırma 1. düzey (01–09) tutarları; Excel indirme mevcuttur.',
    ],
  },
  {
    id: '2026-11-30-pp-faaliyet-toplam-idare-adi',
    baslik: '30 Kasım 2026 — Faaliyet maliyet toplamı ve İdare Adı',
    maddeler: [
      'Faaliyetler Düzeyinde İdare PP Maliyeti tablosunun altına program toplamları satırı eklendi (Excel’de de aynı).',
      'İdare Performans Bilgisi → Faaliyet Maliyetleri’nde İdare Adı artık o faaliyete bağlı müdürlüktür; PH birleşiminde diğer birimler listelenmez.',
    ],
  },
  {
    id: '2026-11-30-pp-mudurluk-belediye-geneli',
    baslik: '30 Kasım 2026 — Müdürlük PP Belediye Geneli ve BÜTÇE',
    maddeler: [
      'Müdürlüklerin Performans Programı Tablosu’nda BÜTÇE satırı ilgili göstergenin ödenek teklifini gösterir; Kurum İçi göstergelerde «Kurum İçi» yazılır.',
      'Gösterge ödeneklerinin 4. düzey kodu Kodu başlığı altında, hesap adı Açıklama’da yer alır (Excel aynı düzen).',
      'Müdürlük listesine «Belediye Geneli» eklendi: Stratejik Amaç 1’den başlar; amaç içinde program kodu küçükten büyüğe, diğer basamaklar aynı kurala uyar.',
    ],
  },
  {
    id: '2026-11-30-pp-mudurluk-gosterge-butce',
    baslik: '30 Kasım 2026 — Müdürlük PP gösterge BÜTÇE düzeltmesi',
    maddeler: [
      'Müdürlüklerin Performans Programı Tablosu’nda BÜTÇE satırı artık faaliyet toplamı değil, ilgili göstergeye girilen ödenek teklifi toplamını gösterir.',
      'Kurum İçi işaretli göstergelerde tutar yerine «Kurum İçi» yazılır.',
      'BÜTÇE satırından önce gösterge ödeneklerinin 4. düzey kodu ve adı listelenir; Excel’e «4. Düzey Kodu» ve «4. Düzey Adı» sütunları eklendi.',
    ],
  },
  {
    id: '2026-11-30-pp-program-geneli-maliyet',
    baslik: '30 Kasım 2026 — Program Geneli Maliyet Raporu',
    maddeler: [
      'Performans Programı → Raporlar altına «Program Geneli Maliyet Raporu» eklendi.',
      'Tablo sütunları: Sıra No, Kodu, Program Adı ve yıl / yıl+1 / yıl+2 BÜTÇE İÇİ; Excel indirme mevcuttur.',
    ],
  },
  {
    id: '2026-11-27-4c-ek-ilave-odeme',
    baslik: '27 Kasım 2026 — 4/C maaş ek ödeme ve ilave ödeme',
    maddeler: [
      '4/C İkramiye ve Maaş hesabına 5454 sayılı Kanun md. 1 ek ödeme (vergi iadesi yerine; genelde %4, düşük aylıkta %5) eklendi.',
      '7456 sayılı Kanun / 5434 ek md. 86 ilave ödeme (%6,34; matrah = bağlanmış aylık + ek ödeme) eklendi; toplam ödenecek aylık bu iki kalemle birlikte gösterilir. İkramiye matrahına girmezler.',
    ],
  },
  {
    id: '2026-11-27-pp-odenek-popup-toplam',
    baslik: '27 Kasım 2026 — PP ödenek görüntüleme ve kayıt özeti',
    maddeler: [
      'Gösterge ödenek tekliflerini göz ile açınca popup kaydırma çubuğu olmadan veriye uygun boyutta açılır.',
      'Gösterge ödenek tablosunda sütun toplamı «Ekonomik kod / Hesap adı / yıl sütunları» başlığının hemen üstündedir; kayıttan sonra eklenen/düzenlenen ödenek satırları «Eklenmiş veya Düzenlenmiş Ödenek Teklifleri» özetinde gösterilir, Tamam ile pencere kapanır.',
    ],
  },
  {
    id: '2026-11-27-pp-pf-sira-odenek-kurum',
    baslik: '27 Kasım 2026 — PP faaliyet kodu, ödenek ve Kurum İçi',
    maddeler: [
      'Performans faaliyeti kod sırası artık alt program + performans hedefi koduna göredir; müdürlük başına yeniden 1’den başlamaz (ör. 2.5.1 altında ortak sıra).',
      'Gösterge ödenek teklifi yalnızca o göstergeye aittir; kardeş göstergelerde görünmez. Faaliyet satırındaki maliyet, göstergelerin (Kurum İçi olmayan) ödenek toplamıdır.',
      'Gösterge / ödenek ekranında Kaydet hem üstte hem altta. Kurum İçi yalnızca bulunduğu göstergenin ödenek teklifi içindir.',
    ],
  },
  {
    id: '2026-11-27-pp-251-makine-9007',
    baslik: '27 Kasım 2026 — PP 2.5.1 Makine İkmal 9007’ye taşındı',
    maddeler: [
      'Makine İkmal Bakım ve Onarım Müdürlüğü ile bağlı 2.5.1 performans hedefi (altındaki performans faaliyetleri, göstergeler ve ödeneklerle) 9006 Genel Destek Hizmetleri’nden 9007 Diğer Destek Hizmetleri altına taşındı.',
      'Canlı veri güncellendi; tekrar için 20261127130000_pp_251_makine_9006_9007.sql dosyası idempotenttir.',
    ],
  },
  {
    id: '2026-11-27-pp-hedef-mudurluk-tekrar',
    baslik: '27 Kasım 2026 — PP alt program hedefi tekrar bağlama',
    maddeler: [
      'Performans programında alt program hedefi eklerken «Bu performans hedefi bu müdürlükle zaten bağlı» engeli kalktı; aynı performans hedefi farklı faaliyetlerde seçilebilir (faaliyet / gösterge / maliyet için).',
      'Aynı faaliyet altında aynı hedef + müdürlük ikilisi yine tek kayıttır.',
      'Supabase’te 20261127120000_pp_hedef_mudurluk_faaliyet.sql dosyasını bir kez çalıştırın.',
    ],
  },
  {
    id: '2026-11-26-kadro-meclis-karar-no',
    baslik: '26 Kasım 2026 — Kadro meclis karar no düzeltmesi',
    maddeler: [
      'Kadro hareketlerinde Excel kaynaklı meclis karar no hatası giderildi: «Sat Aug 01 2026 00:00:00 GMT+0300…» gibi değerler «1/8» formatına çevrildi (56 kayıt).',
      'Yeni kayıt / güncellemede aynı tarih string’i tekrar yazılırsa otomatik düzeltilir.',
    ],
  },
  {
    id: '2026-11-26-4c-ikramiye-maas',
    baslik: '26 Kasım 2026 — 4/C ikramiye ve maaş hesaplama',
    maddeler: [
      'Hesaplama Yönetimi’ne «4/C İkramiye ve Maaş» eklendi: SGK tarzı tahmini emekli ikramiyesi ve 5434 usulü maaş (derece/kademe/ek gösterge/katsayı dönemi).',
      '5510 seçilince maaş satırı bilgi amaçlı 5434 usulüdür; gerçek 5510 aylığı PEK ile hesaplanır. İkramiye her iki kanunda 5434 emsalidir. Mevcut «Emeklilik Tazminatı» (375 KHK) ayrıdır.',
      'Supabase’te 20261126120000_emekli_ikramiye_maas.sql dosyasını bir kez çalıştırın.',
    ],
  },
  {
    id: '2026-11-26-eposta-ek-turkce',
    baslik: '26 Kasım 2026 — E-posta eklerinde Türkçe dosya adı',
    maddeler: [
      'E-posta eklerinde Türkçe karakterli veya boşluklu dosya adları (ör. «Ek Görev … Örnek.docx») artık Invalid key hatası vermez.',
      'Depolama yolu ASCII’ye çevrilir; alıcıya giden ek adı orijinal Türkçe dosya adıyla kalır.',
    ],
  },
  {
    id: '2026-11-25-pkb-bby-oht-grup6',
    baslik: '25 Kasım 2026 — BBY ÖHT ifadesi grup 6 + 20',
    maddeler: [
      'Personel Kazanç Bilgileri’nde Belediye Başkan Yardımcısı ÖHT açıklaması düzeltildi: 2006/10344 II sayılı cetvel A grup 6 (%200) + 8. Dönem Toplu Sözleşme md. 55/2 (+20) → %220 (eski yanlış: grup 8 + 40 / %195).',
      'TH kariyer mühendis/mimar/şehir plancısı BBY’de ÖHT tabanı artık max(unvan, %220); asil müdür kariyer tabanı (%195 = grup 8 + 40) aynı kaldı. ÖHT dayanağı metinde I değil II sayılı cetvel olarak yazılır.',
    ],
  },
  {
    id: '2026-11-25-pp-sil-2522-2027',
    baslik: '25 Kasım 2026 — 2027 PP 2.5.2.2 kaydı silindi',
    maddeler: [
      '2027 performans programında İnsan Kaynakları ve Eğitim Müdürlüğü / PH 2.5.2 altındaki 2.5.2.2 kodlu performans faaliyeti (ve bağlı göstergeleri) silindi.',
      'Canlı veri güncellendi; tekrar için 20261125140000_pp_sil_2522_2027.sql dosyası idempotenttir.',
    ],
  },
  {
    id: '2026-11-25-pp-kurum-ici-gosterge',
    baslik: '25 Kasım 2026 — Kurum İçi yalnızca ilgili göstergede',
    maddeler: [
      'Performans programında «Kurum İçi» düğmesi artık tüm faaliyeti değil, yalnızca açık olan göstergeyi işaretler; kardeş göstergelerin ödenekleri etkilenmez.',
      'Raporlarda faaliyet satırı «Kurum İçi» görünür yalnızca o faaliyetin tüm göstergeleri kurum içi ise; kısmi işaretlemede kalan göstergelerin ödenekleri toplama girer.',
      'Supabase’te 20261125120000_pp_gosterge_kurum_ici.sql dosyasını bir kez çalıştırın (gösterge.kurum_ici; eski faaliyet bayrağı göstergelere aktarılır).',
    ],
  },
  {
    id: '2026-11-25-pkb-aile-coklu-vekil',
    baslik: '25 Kasım 2026 — PKB aile kaldırıldı, çoklu vekil katsayısı tekleştirildi',
    maddeler: [
      'Personel Kazanç Bilgileri ekranından (ve PDF’ten) Aile Bilgileri bölümü geçici olarak kaldırıldı.',
      'Birden fazla müdürlüğe vekâlet edenlerde kazanç farkı yalnızca en yüksek farkı veren vekil satırına yazılır; diğer vekil satırları 0’dır. PKB katsayı tablosunda tek vekil satırı görünür.',
    ],
  },
  {
    id: '2026-11-25-vekil-mudur-ogrenim-sart',
    baslik: '25 Kasım 2026 — Vekil müdür farkı ve öğrenim şartı',
    maddeler: [
      'Vekil müdürlükte ek ödeme / ÖHT / yan ödeme / SDS farkı yalnızca müdür atanma öğrenim şartını (en az lisans) sağlayanlara yazılır; önlisans ve altı için fark 0’dır (657 md. 86).',
      'Kural Terfi Ettir, Personel Hareketi kıyas, sapma / tanımla uyuşan ve Personel Kazanç Bilgileri (mevzuat + katsayı) ekranlarında geçerlidir; PKB açılışında terfi satırları güncellenir.',
    ],
  },
  {
    id: '2026-11-24-pkb-mevzuat-sayfa',
    baslik: '24 Kasım 2026 — PKB PDF mevzuat sayfa düzeni',
    maddeler: [
      'Personel Kazanç Bilgileri PDF’te Mevzuat Hükümleri bloğu mevcut sayfaya sığmazsa bütünü sonraki sayfada başlar; başlık yalnızca bir kez yazılır.',
    ],
  },
  {
    id: '2026-11-24-pkb-pdf-vekil-terfi',
    baslik: '24 Kasım 2026 — Personel Kazanç Bilgileri PDF ve vekil terfi',
    maddeler: [
      'Tek «PDF indir» düğmesi kaldı (eski PDF 2 düzeni); Türkçe karakterli dosya adında oluşan hata giderildi.',
      'Terfi Bilgileri’nde vekil satırında KHA, EKEA, Kıdem ve İyi Hal alanları kaldırıldı (ekran ve PDF).',
    ],
  },
  {
    id: '2026-11-24-pp-gosterge-hedef-sira-sp',
    baslik: '24 Kasım 2026 — Gösterge ödenek, hedef açıklaması, PF sıra ve SP sıralama',
    maddeler: [
      'Gösterge listesinde ödenek teklifi sütunları yeniden renklidir; göz ikonu ile göstergeye bağlı ödenekler popup’ta görülür.',
      'Alt program hedefi eklerken «Gerekçe ve Açıklamalar»dan sonra «Alt Program Hedefi Açıklaması» alanı vardır; İdare Performans Bilgisi (ekran ve Excel) ile faaliyet maliyetlerinde hedef altında görünür.',
      'Performans faaliyeti sıra numarası artık her performans programında (yıl) baştan başlar; önceki yılların 2.5.2.1 kaydı yeni yılda 2.5.2.2 üretmez.',
      'Program–Alt Program SP tablosu Performans Hedefi koduna göre; Müdürlüklerin Program–Alt Program SP tablosu STRATEJİK AMAÇ numarasına göre sıralanır.',
      'Supabase’te 20261124200000_pp_hedef_aciklama.sql dosyasını bir kez çalıştırın (hedef_aciklama sütunu). Ödenek gösterge bağını için 20261124180000 henüz uygulanmadıysa onu da çalıştırın.',
    ],
  },
  {
    id: '2026-11-24-pp-odenek-gosterge',
    baslik: '24 Kasım 2026 — Ödenek teklifi göstergeye bağlandı',
    maddeler: [
      'Ödenek teklifi artık performans faaliyeti yerine her gösterge için girilir; gösterge formunda hedefler üstte, ödenek tablosu altta.',
      'Faaliyet listesindeki ödenek düğmesi göstergeler ekranına gider; Gösterge Ekle / Düzenle ile teklif yazılır. Faaliyet maliyeti göstergelerin toplamıdır.',
      'Supabase’te 20261124180000_pp_odenek_gosterge.sql dosyasını bir kez çalıştırın (mevcut ödenekler ilk göstergeye taşınır).',
    ],
  },
  {
    id: '2026-11-24-pp-pf-251-makine-ikmal',
    baslik: '24 Kasım 2026 — PP 2.5.1.6–10 Makine İkmal’e taşındı',
    maddeler: [
      'Performans hedefi 2.5.1 altındaki 2.5.1.6 … 2.5.1.10 kodlu performans faaliyetleri (gösterge ve ödenekleriyle) Makine İkmal Bakım ve Onarım Müdürlüğü’ne taşındı.',
      'Aynı alt programdaki Destek / Makine hedef bağlarının stratejik plan alt hedef eşlemesi de düzeltildi.',
      'Canlı veri güncellendi; tekrar için 20261124140000_pp_pf_251_makine_ikmal.sql dosyası idempotenttir.',
    ],
  },
  {
    id: '2026-11-24-personel-kazanc-pkb',
    baslik: '24 Kasım 2026 — Personel Kazanç Bilgileri (aile / katsayı / PDF 2)',
    maddeler: [
      'Öğrenim Bilgileri’nden sonra aile tablosu gelir: Medeni Durum, Eş Durumu, 6 yaşından küçük/büyük çocuk sayısı (Aile Bildirimi’nden).',
      'Asil kadroda sıra no, görev unvanı ve görev müdürlüğü; vekil kadroda sıra no, kadro unvanı ve kadro müdürlüğü kaldırıldı.',
      'Terfi’de Asil satırında Kadro Derecesi, Görev Aylığı, KHA, EKEA, Kıdem ve İyi Hal yan yana; Ek Gösterge / Ek Ödeme / ÖHT / Yan Ödeme / SDS «Kazanç Katsayıları» altında Asil–Vekil–Toplam olarak gösterilir.',
      '«PDF 2 indir» yeni düzeni indirir; tek personelde dosya adı «Ad Soyad-PKB.pdf» olur.',
    ],
  },
  {
    id: '2026-11-24-personel-yas',
    baslik: '24 Kasım 2026 — Personel Yaş bilgisi',
    maddeler: [
      'Personel detayında Kişisel Bilgiler’de Doğum Tarihi’nden sonra Yaş (yıl / ay / gün) dinamik hesaplanır.',
      'Rapor Sihirbazı’nda «Yaş» veri başlığı seçilebilir; her gün güncel değeri gösterir.',
    ],
  },
  {
    id: '2026-11-24-org-sema-islem-tarihi',
    baslik: '24 Kasım 2026 — Organizasyon şeması sürümleri (işlem tarihi)',
    maddeler: [
      'Ağustos 2026 sonrası müdür personel hareketlerinde (işlem / kayıt zamanı) her değişim için «Organizasyon Şeması - 2026/sıra» kaydı oluşur; yürürlük tarihi kullanılmaz.',
      'Eski sürümler pasif kalır; müdürler o anki snapshot ile görünür (canlı kadro otomatik ezmez).',
      'Mevcut loglardan geriye dönük /1–/4 sürümleri oluşturuldu; bundan sonra yeni müdür hareketi yeni sıra üretir.',
    ],
  },
  {
    id: '2026-11-24-unvan-mudur-org-surum',
    baslik: '24 Kasım 2026 — Unvan / müdürlük ve organizasyon şema sürümü',
    maddeler: [
      'Unvan tanımlarında «Müdür mü?» ve «Kadro Durumu» (Diğer / İdari / Zorunlu) alanları vardır; sütun başlıklarında hover açıklama bulunur.',
      'Müdürlüklerde «Zorunlu mu?» ve eşleşen müdür unvanından gelen «Kadro Durumu» sütunu yer alır.',
      'Ağustos 2026 sonrası müdür kadro değişiminde (işlem tarihi) organizasyon şeması «Organizasyon Şeması - YYYY/sıra» olarak kopyalanır.',
      'Supabase’te sırayla 20261124100000, 20261124101000 ve 20261124110000 migration dosyalarını bir kez çalıştırın (henüz uygulanmadıysa).',
    ],
  },
  {
    id: '2026-11-23-pp-raporlar-tamamlama',
    baslik: '23 Kasım 2026 — Performans programı raporları tamamlandı',
    maddeler: [
      'İdare Performans Bilgisi’nde Performans Hedefi türü PH koduna göre birleşir; müdürlükler ve tablolar tek satırda toplanır.',
      'Müdürlüklerin Faaliyet Maliyetleri: Sıra No / Müdürlük / Performans Bütçesi, sıralama, TOPLAM satırı ve Excel (binlik ayraçlı).',
      'Harcama Birim Yetkilileri: kadrodaki «müdürü» unvanlı asil/vekil hazır gelir; Kaydet mühürler, Güncelle kadroyu yeniler; alfabetik sıralama ve Excel.',
      'Program-Alt Program SP ve Müdürlüklerin Program-Alt Program SP tabloları (STRATEJİK AMAÇ X- öneki, görüntüleme ve Excel) hazırdır.',
      'Harcama yetkilileri için Supabase’te 20261123190000_pp_harcama_yetkilileri.sql bir kez çalıştırılmalıdır.',
    ],
  },
  {
    id: '2026-11-23-pp-t6-mudurluk-toplam-hedef',
    baslik: '23 Kasım 2026 — Müdürlük t6 tek müdürlük satırı ve toplamlar',
    maddeler: [
      'Aynı program/alt program/faaliyet altında müdürlük bir kez yazılır; stratejik hedefler (ör. 5.3 sonra 5.4) alt alta devam eder.',
      'Gösterge satırında seçili yıl hedefi (t hedef) yer alır; ödenekler üst başlıklarda toplanır. Excel tutarları 1.234,56 biçimindedir.',
    ],
  },
  {
    id: '2026-11-23-pp-t6-mudurluk-filtre-renk',
    baslik: '23 Kasım 2026 — Müdürlük t6 filtre, renk ve Excel',
    maddeler: [
      'Müdürlüklerin Performans Programı’nda Yıl + Müdürlük (Seçiniz) filtresi vardır; sekmeler kaldırıldı.',
      'Stratejik Amaç/Hedef ile Program/Alt Program/Performans Hedefi uyumlu renklerle ayrılır; Excel indirme Türkçe dosya adında hata vermez.',
    ],
  },
  {
    id: '2026-11-23-pp-t6-mudurluk-program-fix',
    baslik: '23 Kasım 2026 — Müdürlük t6 tablosu veri düzeltmesi',
    maddeler: [
      'Müdürlüklerin Performans Programı Tablosu’nda sınıflandırma faaliyeti yanlış tablodan okunduğu için ekran boş kalıyordu; düzeltildi.',
      't6 hiyerarşisi: Stratejik Amaç → Program → Alt Program → Faaliyet → Stratejik Hedef → Müdürlük → Performans Hedefi → Performans Faaliyeti → Gösterge / BÜTÇE.',
    ],
  },
  {
    id: '2026-11-23-pp-t6-mudurluk-program',
    baslik: '23 Kasım 2026 — Müdürlük performans programı (t6)',
    maddeler: [
      'Müdürlüklerin Performans Programı Tablosu t6 şablonuna göre yenilendi: Stratejik Amaç → Program → Alt Program → Faaliyet → Stratejik Hedef → Müdürlük → Performans Hedefi → Performans Faaliyeti → Gösterge / BÜTÇE.',
      'Müdürlük sekmeleri ve Excel indirme t6 düzenindedir; tutarlar performans faaliyeti ödeneklerinden (t bütçe) gelir.',
    ],
  },
  {
    id: '2026-11-23-pp-idare-listeleme-turu',
    baslik: '23 Kasım 2026 — İdare listeleme türü (hedef / müdürlük)',
    maddeler: [
      'İdare Performans Bilgisi’nde Listeleme Türü: Seçiniz / Performans Hedefi / Müdürlük. Hedef seçilince Liste’de tüm hedefler çıkar; tıklanınca aynı hedefe bağlı müdürlükler birleşik tabloda görünür.',
      'İdare/Birim Adı ve Verinin Kaynağı/Sorumlu Birim’de müdürlükler «A, B» biçiminde yazılır; faaliyet ve göstergeler tek tabloda toplanır.',
      'Müdürlük türünde Liste’den müdürlük seçilir; o müdürlüğün hedefleri listelenir, göz/Excel ile açılır.',
      'Faaliyetler Düzeyinde İdare PP Maliyeti’nde ALT PROGRAM satırı daha açık yeşille vurgulanır.',
    ],
  },
  {
    id: '2026-11-23-pp-gosterge-kod-sira',
    baslik: '23 Kasım 2026 — Gösterge birim kod sıralaması',
    maddeler: [
      'Gösterge İzleme Sorumlu Birimleri’nde alt program kodu gösterilmez; yalnızca alt program adı yazılır.',
      'Gösterge (ve faaliyet birim) satırları noktalı koda göre sayısal sıralanır: 1.1.1.1.1 → 1.1.1.1.2 → 1.1.2.1.1.',
    ],
  },
  {
    id: '2026-11-20-pp-idare-kurum-ici',
    baslik: '20 Kasım 2026 — İdare çoklu müdürlük, Kurum İçi ve Excel tutarları',
    maddeler: [
      'İdare Performans Bilgisi’nde aynı alt program hedefi birden fazla müdürlükle bağlıysa tek tabloda kod sırasıyla listelenir; Verinin Kaynağı/Sorumlu Birim’de tüm müdürlükler yer alır.',
      'Ödenek teklifi ekranında turuncu Kurum İçi düğmesi vardır; işaretlenince maliyet satırlarında tutar yerine «Kurum İçi» yazılır.',
      'Faaliyet maliyetlerinde «Bütçe Dışı» satırı «Bütçe İçi Toplam» oldu ve Toplam ile aynı tutarları gösterir. t4’te hedef kodları eklenir; boş tutarlar 0,00 (nokta binlik / virgül küsür) yazılır.',
    ],
  },
  {
    id: '2026-11-20-pp-birim-span',
    baslik: '20 Kasım 2026 — PP birim tablolarında hücre birleştirme',
    maddeler: [
      'Faaliyetlerden Sorumlu Harcama Birimleri’nde program, performans hedefi ve sorumlu birim sütunları satır birleştirmeli gösterilir.',
      'Gösterge İzleme Sorumlu Birimleri’nde program, alt program ve ilgili müdürlük sütunları aynı şekilde birleştirilir.',
      'Sınıflandırma faaliyeti veya müdürlük seçimi olmayan yetim kayıtlar (İşlemler’de görünmeyenler) bu raporlara alınmaz.',
    ],
  },
  {
    id: '2026-11-20-pp-t3-t4-t5',
    baslik: '20 Kasım 2026 — PP ekonomik maliyet ve birim tabloları',
    maddeler: [
      'Ekonomik Sınıflandırma Düzeyinde PP Maliyeti: hizmet programları (yönetim-destek hariç), yönetim ve destek programı ve genel toplam; yıl / yıl+1 / yıl+2.',
      'Faaliyetlerden Sorumlu Harcama Birimleri: her program ayrı tablo (boş satır + başlık); ekran renkleri idare tablosuyla aynı.',
      'Gösterge İzleme Sorumlu Birimleri: programlar tek tabloda alt alta. Excel tutarları nokta binlik / virgül küsür (2 basamak).',
    ],
  },
  {
    id: '2026-11-20-kadro-sinif-excel',
    baslik: '20 Kasım 2026 — Kadro sınıfı Excel eşlemesi',
    maddeler: [
      'Kadro hareketleri listesi ve Excel indirmede sınıf, unvan adına değil kayıtlı unvan kimliğine göre okunur.',
      'Aynı unvan adı birden fazla sınıfta (ör. TH/SH Kimyager) olsa da ekrandaki ve Excel’deki sınıf kayıtla aynıdır.',
    ],
  },
  {
    id: '2026-11-20-pp-gerekce-maliyet-pdf',
    baslik: '20 Kasım 2026 — İdare gerekçe, maliyet renkleri ve kazanç PDF',
    maddeler: [
      'İdare Performans Bilgisi’nde gerekçe ve açıklamalar hedef kaydından okunur; boşsa “Gerekçe ve Açıklama girişi yok.” yazılır.',
      'Faaliyet Maliyetleri Tablosu ekran ve Excel’de ana tabloyla aynı mavi–yeşil–gri renklere sahiptir; ödenek teklifi olmayan faaliyetler listelenmez.',
      'Personel Kazanç Bilgileri PDF’inde mevzuat hükümleri sonraki sayfaya taşınca bölüm başlığı yeni sayfada yeniden yazılır.',
    ],
  },
  {
    id: '2026-11-20-kazanc-43b-vekalet-eg',
    baslik: '20 Kasım 2026 — 43/b vekalet müdür EG zorlaması',
    maddeler: [
      'Tanımdan sapan personelde 657 md. 43/b: harekette müdür unvanı olup kayıtlı ek gösterge (eski veya yeni) müdür cetvelinin altındaysa EG 3600’e yükseltilmez.',
      'Mesut Özdemir, Yusuf Gümüş gibi asıl unvan + vekil müdür örnekleri uyuşan listesine düşer; boş EG’li gerçek müdür kariyeri cetvelden okunmaya devam eder.',
    ],
  },
  {
    id: '2026-11-20-pp-rapor-renk-yil',
    baslik: '20 Kasım 2026 — PP raporları yıl+2 ve tablo renkleri',
    maddeler: [
      'Faaliyetler Düzeyinde maliyet tablosunda seçili yıl, yıl+1 ve yıl+2 BÜTÇE İÇİ sütunları vardır (ekran ve Excel).',
      'Raporlarda varsayılan yıl bir sonraki takvim yılıdır.',
      'İdare Performans Bilgisi hedef tablosunda bölüm/etiket satırları mavi–yeşil–gri grup renkleriyle gösterilir.',
    ],
  },
  {
    id: '2026-11-20-faaliyet-duzeyi-maliyet',
    baslik: '20 Kasım 2026 — Faaliyetler Düzeyinde İdare PP Maliyeti',
    maddeler: [
      'Raporlar → Faaliyetler Düzeyinde İdare Performans Programı Maliyeti Tablosu açıldı.',
      'Program, alt program ve faaliyet başlıkları yıl / yıl+1 BÜTÇE İÇİ toplamlarıyla listelenir; faaliyet tutarları yukarı toplanır.',
      'Varsayılan yıl bir sonraki takvim yılıdır; göz ile ekran, indir ile şablon biçimli Excel alınır.',
    ],
  },
  {
    id: '2026-11-19-idare-maliyet-bicim',
    baslik: '19 Kasım 2026 — Faaliyet maliyet biçimi',
    maddeler: [
      'Faaliyet Maliyetleri Tablosu ekranda üstteki tablolarla aynı görünümdedir; sağ kaydırma çubuğu kaldırıldı.',
      'Excel’de birleştirme, kenarlık ve satır yükseklikleri örnek forma uygundur; tutarlar nokta binlik / virgül küsür gösterir.',
    ],
  },
  {
    id: '2026-11-19-idare-faaliyet-maliyeti',
    baslik: '19 Kasım 2026 — İdare raporunda faaliyet maliyet tabloları',
    maddeler: [
      'İdare Performans Bilgisi hedef ekranında her performans faaliyeti için Faaliyet Maliyetleri Tablosu eklenir.',
      'Ödenek teklifleri ekonomik sınıflandırmanın 1. düzeyinde toplanır; Excel indirmede de aynı tablolar yer alır.',
    ],
  },
  {
    id: '2026-11-19-idare-pf-gosterge-loader',
    baslik: '19 Kasım 2026 — İdare raporu göstergeler ve yükleme',
    maddeler: [
      'İdare Performans Bilgisi’nde yıl veya müdürlük değişince dosya arayan animasyon görünür.',
      'Hedef tablosunda o hedefe eklenen performans faaliyetlerinin göstergeleri kodlarıyla sırayla yer alır; Excel’de de aynıdır.',
      'Performans Faaliyetleri’nde düzenle, ödenek teklifi ve ödenek görüntüle yeni sekmede açılır; kaydet sekmeyi kapatır.',
    ],
  },
  {
    id: '2026-11-19-idare-performans-liste',
    baslik: '19 Kasım 2026 — İdare Performans Bilgisi liste ve hedef tabloları',
    maddeler: [
      'İdare Performans Bilgisi’nde yıl ve müdürlük seçilir; o müdürlüğe bağlı her performans hedefi ayrı satırda listelenir.',
      'Göz ile tabloya bakılır, indir ile Excel alınır; tablo ekranında da Excel İndir vardır.',
      'Her alt program hedefi ayrı tablodur; hedef kodları (ör. 1.1.1 / 1.2.1) doğru üretilir.',
    ],
  },
  {
    id: '2026-11-19-idare-performans-bilgisi',
    baslik: '19 Kasım 2026 — İdare Performans Bilgisi Tablosu',
    maddeler: [
      'Performans Programı → Raporlar → İdare Performans Bilgisi Tablosu açıldı.',
      'Tablo, alt program hedefi eklerken seçilen müdürlüğe göredir; aynı hedef birden fazla müdürlükle bağlıysa her müdürlük için ayrı tablo/sekme oluşur.',
      'Program, alt program ve hedef alanları doldurulur; performans faaliyeti ve göstergeler sonraki adımda bağlanacak.',
    ],
  },
  {
    id: '2026-11-19-pp-raporlar-hub',
    baslik: '19 Kasım 2026 — Performans Programı Raporlar',
    maddeler: [
      'Performans Programı → Raporlar altında on tablo başlığı sırayla listelenir; menüden de açılır.',
      'Müdürlüklerin Performans Programı Tablosu hazırdır; diğer tabloların veri bağlantısı sonraki adımlarda tamamlanacak.',
    ],
  },
  {
    id: '2026-11-18-memur-maas-kisi-taban-artis',
    baslik: '18 Kasım 2026 — Memur Maaş artış tabanı kişi × tutar',
    maddeler: [
      'CY+1…CY+3 tutarları «Kişi × tutar» salt okunur sütunundan türetilir; artış oranı bu tutar üzerinden uygulanır.',
      'TOPLAM sekmesi de aynı mantıkla unvanların kişi × tutar tabanlı yıllarını toplar.',
    ],
  },
  {
    id: '2026-11-18-memur-maas-kisi-toplam',
    baslik: '18 Kasım 2026 — Memur Maaş kişi × tutar ve TOPLAM',
    maddeler: [
      'Cari yıldan sonra salt okunur «Kişi × tutar» sütunu: müdürlükteki unvan personel sayısı × girilen tutar.',
      'Unvan sekmelerinin sonunda TOPLAM; tüm unvanların ödenek bazında toplamları salt okunur listelenir.',
    ],
  },
  {
    id: '2026-11-18-memur-maas-sutun-oran',
    baslik: '18 Kasım 2026 — Memur Maaş artış oranı başlıkta',
    maddeler: [
      'Artış oranı düğmesi yıl ifadesinin üstünde (sütun başlığında); satırlarda yalnızca tutar girilir.',
      'Başlıktaki oran tüm ödenek satırlarına uygulanır; tutarlar dinamik güncellenir.',
    ],
  },
  {
    id: '2026-11-17-memur-maas-oran-duzen',
    baslik: '17 Kasım 2026 — Memur Maaş tutar girişi',
    maddeler: [
      'Cari yılda yalnızca tutar girilir; artış oranı düğmesi yoktur.',
      'CY+1…CY+3’te artış oranı yıl tutarının üstündedir; oran değişince tutar dinamik güncellenir.',
      'Tutar alanları ödenek teklifi ekranındaki gibi (nokta binlik, virgül küsür) düzenlendi.',
    ],
  },
  {
    id: '2026-11-17-organizasyon-mudur-eslesme',
    baslik: '17 Kasım 2026 — Organizasyon müdür eşleşmesi',
    maddeler: [
      'Organizasyon şemasında müdürlük altındaki müdür, unvanında «müdürü» geçen ve müdürlük adıyla eşleşen asil/vekil personeldir.',
      'Aynı kişi başka müdürlükte tekrar listelenmez; birden fazla müdür unvanı varsa her unvan kendi müdürlüğünde görünür.',
    ],
  },
  {
    id: '2026-11-17-kadro-bosalt-kaydet',
    baslik: '17 Kasım 2026 — İlişkilendirilen kadroyu boşalt',
    maddeler: [
      'Personel hareketi Değiştir ekranında «İlişkilendirilen kadroyu boşalt» YENİ alanlarının tamamını temizler.',
      'Bu yolla kaydetmede kazanç kıyası ve terfi hesabı yapılmaz; personelin kadro/unvan ilişkisi koparılır.',
      'Normal kadro seçimi ve kaydet akışı önceki gibi hesap ve kontrollerle devam eder.',
    ],
  },
  {
    id: '2026-11-17-butce-kodu-sil',
    baslik: '17 Kasım 2026 — Bütçe kodu silme',
    maddeler: [
      'Performans Programı bütçe kodu tanımlarında her satıra sil düğmesi eklendi.',
      'Ödenek kullanılmamışsa silinir; kullanılmışsa nerede geçtiği gösterilir ve silinmez.',
    ],
  },
  {
    id: '2026-11-17-memur-maas-hesaplama',
    baslik: '17 Kasım 2026 — Memur Maaş Hesaplama',
    maddeler: [
      'Hesaplama Yönetimi’ne Memur Maaş Hesaplama eklendi.',
      'PP tanımlarındaki 1. düzeyi 01 ve 02 olan 4. düzey ödenekler listelenir; müdürlük ve unvan sekmeleriyle cari yıl tutarı girilir.',
      'CY+1, CY+2 ve CY+3’te yüzde artışı hem elle hem artı-eksi ile değiştirilir; tutar zincirleme güncellenir.',
    ],
  },
  {
    id: '2026-11-16-kazanc-43b-ek-gosterge',
    baslik: '16 Kasım 2026 — Ek gösterge 657 md. 43/b',
    maddeler: [
      '1–4. dereceli kadroda ek gösterge, önceki kariyer (ör. müdür) veya GİH (g) tabanından düşük sayılmaz.',
      'Tanımdan sapan personel ve personel kazanç kuralı bu tabanı dikkate alır (ör. müdürden uzmana geçenlerde 3600).',
    ],
  },
  {
    id: '2026-11-12-personel-kazanc-ogrenim',
    baslik: '12 Kasım 2026 — Personel Kazanç Bilgileri öğrenim',
    maddeler: [
      'Personel Kazanç Bilgileri’nde tüm öğrenim kayıtları listelenir; yalnızca varsayılan kayıtla sınırlı değildir.',
      'Öğrenim türü, mesleği, varsayılan, kadrosu ile ilgili ve teknik öğrenim alanları ekranda ve PDF’de yer alır.',
    ],
  },
  {
    id: '2026-11-12-personel-kazanc-tarih',
    baslik: '12 Kasım 2026 — Personel Kazanç Bilgileri tarih formatı',
    maddeler: [
      'Personel Kazanç Bilgileri ekranında ve PDF’de tarihler gg.aa.yyyy biçiminde gösterilir.',
    ],
  },
  {
    id: '2026-11-12-personel-kazanc-bilgileri',
    baslik: '12 Kasım 2026 — Personel Kazanç Bilgileri',
    maddeler: [
      'Personel Yönetimi menüsüne Kadro Hareketleri’nden sonra Personel Kazanç Bilgileri eklendi.',
      'Unvanında «müdürü» geçen asil/vekil personel ile memur Belediye Başkan Yardımcılarının kadro, terfi ve mevzuat bilgileri bir arada.',
      'Ad soyad araması, unvan filtresi ve kişi başına sayfa PDF indirme vardır.',
    ],
  },
  {
    id: '2026-11-12-yzc-guncelleme-rls',
    baslik: '12 Kasım 2026 — Yarı zamanlı güncelleme düzeltmesi',
    maddeler: [
      'Talep düzenlemeleri artık detay sayfası ve PDF’e yansır.',
      'Önceki kayıtta güncelleme izni eksikti; log oluşup veri yazılmıyordu.',
    ],
  },
  {
    id: '2026-11-12-yzc-sil-detay',
    baslik: '12 Kasım 2026 — Yarı zamanlı silme ve detay',
    maddeler: [
      'Liste işlemlerinde yalnızca yöneticiler sil düğmesini görür.',
      'Detay sayfası tam genişlikte; geri dönüş lacivert düğmedir.',
      'Düzenlemede Talep Detayı düğmesi «<» ile yazılır.',
    ],
  },
  {
    id: '2026-11-12-yzc-form-genis',
    baslik: '12 Kasım 2026 — Yarı zamanlı form düzeni',
    maddeler: [
      'Yeni ve düzenleme ekranları tam genişlikte; sağdaki boş alan dolduruldu.',
      'Üstte lacivert «Yarı Zamanlı Çalışanlar» düğmesi listeye döner.',
      'Düzenlemede T.C., unvan ve görev birimi yan yana gösterilir.',
    ],
  },
  {
    id: '2026-11-11-yzc-onizleme-kaldir',
    baslik: '11 Kasım 2026 — Yarı zamanlı form sadeleştirme',
    maddeler: [
      'Yeni talep ve düzenleme ekranındaki dilekçe önizleme paneli kaldırıldı.',
      'Form yalnızca personel, tarihler ve haftalık çalışma programını gösterir; belge PDF’den alınır.',
    ],
  },
  {
    id: '2026-11-11-yzc-sinir-saat-aciklama',
    baslik: '11 Kasım 2026 — Yarı zamanlı saat seçimi',
    maddeler: [
      'Mesai saatlerinde 12:30 ve 17:30 sınır noktaları seçilebilir; süre ikinci noktadan itibaren hesaplanır.',
      'Günde en fazla 8 saat, haftada 20 saat kuralı aynıdır.',
      'PDF ekindeki açıklama yazıları iki punto büyütüldü.',
    ],
  },
  {
    id: '2026-11-11-pp-ph-sira-yzc-imza',
    baslik: '11 Kasım 2026 — Performans faaliyeti sırası ve belge imzası',
    maddeler: [
      'Performans faaliyeti kodu, bağlı performans hedefinin genel sırasına göre verilir; müdürlük farkı yeni 1’den başlatmaz.',
      'Yarı zamanlı PDF ekinde imza için isimlerin üstünde boş alan vardır.',
      'Performans programı sayfalarındaki sağ alt yükleme animasyonu kaldırıldı.',
    ],
  },
  {
    id: '2026-11-11-yzc-pdf-imza',
    baslik: '11 Kasım 2026 — Yarı zamanlı çalışma belgesi',
    maddeler: [
      'PDF’de dilekçe ve ek ayrı sayfalardadır; ek yatay A4’te, kenarlardan 2,5 cm içeridedir.',
      'Haftalık çalışma programı tablosu yazdırılabilir alana yayılır.',
      'Ekin altında solda personel (TC, ad soyad, unvan), sağda görev müdürlüğünün müdürü yer alır.',
    ],
  },
  {
    id: '2026-11-11-pp-sp-kod-aktif',
    baslik: '11 Kasım 2026 — Faaliyet kodu ve performans hedefi durumu',
    maddeler: [
      'Performans programı faaliyetlerinde Kodu alanı eklendi; kayıtlı faaliyetler Düzenle ile kod ve ad güncellenebilir.',
      'Stratejik plan performans hedeflerinde Aktif/Pasif seçimi vardır; sıra numarası otomatik verilir.',
      'Pasif performans hedefleri, Alt Program Hedefi Ekle listesinde görünmez.',
    ],
  },
  {
    id: '2026-11-11-ayy-devir-ozet',
    baslik: '11 Kasım 2026 — Aylık yemek kapalı dönem devri',
    maddeler: [
      'Yeni dönem açılınca önceki açık dönem kendiliğinden kapanır; devreden günler bir kez kaydedilir.',
      'Kapalı dönem yeniden açılamaz; Aç/Kapat düğmeleri bilgilendirme uyarısı verir.',
      'Sonraki dönem «Önceki Dönemden» bilgisini bu kayıttan okur; kapalı dönem her seferinde yeniden hesaplanmaz.',
    ],
  },
  {
    id: '2026-11-10-layout-onbellek',
    baslik: '10 Kasım 2026 — Sayfa geçişlerinde daha az sorgu',
    maddeler: [
      'Menüde gezinirken kimlik, yetki ve yan menü bilgileri kısa süre hatırlanır; her tıkta yeniden çekilmez.',
      'Giriş ve yetki kontrolü durur; ekranlar ve menü görünümü aynı kalır.',
      'Amaç: Supabase yükünü azaltmak, yavaşlama ve kesinti riskini düşürmek.',
    ],
  },
  {
    id: '2026-11-10-ayy-yari-zamanli-yg-eff',
    baslik: '10 Kasım 2026 — Aylık yemek yarı zamanlı kapasite',
    maddeler: [
      'Yarı zamanlıda Ekim 2026 döneminden itibaren yemekli gün hakkı yarım alınır (örtüşen günün yarısı, yukarı yuvarlanır).',
      'Kapasiteyi aşan izin sonraki döneme «Önceki Dönemden» olarak taşınır (ör. 15 gün → 11 + 4; sonraki ay 4 + 10 → 3).',
      'Ekim dönemi 15 Eylül’de başladığı için kural bu dönem başından geçerlidir.',
    ],
  },
  {
    id: '2026-11-10-rapor-sihirbaz-izin-sinif',
    baslik: '10 Kasım 2026 — Rapor sihirbazı izin ve sınıf',
    maddeler: [
      'Rapor sihirbazında Kadro bölümüne Sınıf eklendi; unvan tanımlarından gelir.',
      'İzin başlığı altında Hak ve Kullanılan İzin seçenekleri vardır.',
      'Personele göre kullanılan izin listesine Sınıf sütunu eklendi.',
    ],
  },
  {
    id: '2026-11-09-ayy-terfi-excel',
    baslik: '9 Kasım 2026 — AYY doğrulama ve terfi Excel',
    maddeler: [
      'Aylık yemek döneminde arada kalan izin yoksa «Kesinti işlemlerine başlayabilirsiniz» onayı çıkar.',
      'Terfi döneminde Excel, Terfi Ettir sonrası açılır; bekleyen veya geri alınan personel varken indirme uyarısı gelir.',
    ],
  },
  {
    id: '2026-11-09-pp-hedef-mudurluk',
    baslik: '9 Kasım 2026 — Aynı hedef, farklı müdürlük',
    maddeler: [
      'Alt program hedefinde aynı performans hedefi birden fazla kez seçilebilir.',
      'Uyarı yalnızca o hedefe daha önce bağlanmış müdürlük yeniden seçilirse çıkar.',
    ],
  },
  {
    id: '2026-11-06-pp-sira-log',
    baslik: '6 Kasım 2026 — Sıra, geçmiş ve müdürlük',
    maddeler: [
      'Performans programı listelerinde sıra numarası kendiliğinden 1, 2, 3 diye ilerler.',
      'Her satırdaki saat, ekleme, güncelleme ve silme kaydını Türkiye saatiyle gösterir.',
      'Müdürlük seçiminde Tüm Müdürlükler vardır. Bu satırlar ilerideki müdürlük yetkisinde herkese görünür.',
      'Ödenek teklifi yeni sekmede açılır. Kaydet sekmeyi kapatır. Sayfalarda dosya dolabı animasyonu durur.',
    ],
  },
  {
    id: '2026-11-06-pp-odenek',
    baslik: '6 Kasım 2026 — Ödenek teklifi',
    maddeler: [
      'Git menüsüne Performans Faaliyetleri eklendi. Alt program hedefinde gerekçe koyu, italik ve punto ile yazılır.',
      'Performans faaliyeti ekranında yıllar program yılına göredir. Faaliyet adının altında açıklama vardır.',
      'İşlemlerdeki yeşil düğme 4. düzey ödenek teklifi girer. Göz, girilen teklifleri ödenek koduna göre gösterir.',
      'Performans maliyeti sütununda bir önceki yıl koyu griden açık griye, program yılı yeşil, sonraki yıllar turuncu ve mavidir.',
    ],
  },
  {
    id: '2026-11-06-pp-faaliyet',
    baslik: '6 Kasım 2026 — Performans faaliyeti',
    maddeler: [
      'Performans programında program, alt program, faaliyet ve alt program hedefi, altında kayıt varken silinmez.',
      'İşlemler satırındaki ok, başlık seçip Git ile o listenin sayfasını açar. Göz, yılın program listesine gider.',
      'Alt program hedefinin gözü performans faaliyetlerini listeler. Ekle yeni sekme açar. Kod, hedef koduna .1, .2 diye eklenir.',
      'Sekmede gösterge adı, ölçü birimi ve t−2 ile t+2 arasındaki değerler tek satırdadır. Açıklama ve hesaplama yöntemi altta yazılır.',
    ],
  },
  {
    id: '2026-11-05-pp-iliski',
    baslik: '5 Kasım 2026 — Performans programı ilişkisi',
    maddeler: [
      'Stratejik plan amaç, stratejik hedef ve performans hedefinde biter.',
      'Alt Program Ekle yeni sekme açar. Hedef, stratejik plandaki performans hedeflerinden SA, SH ve PH koduyla seçilir.',
      'Gerekçe, performans faaliyeti ve gösterge bu sekmede yazılır. Kaydet sekmeyi kapatır.',
    ],
  },
  {
    id: '2026-11-04-stratejik-plan-sil',
    baslik: '4 Kasım 2026 — Stratejik plan silme',
    maddeler: [
      'Stratejik planda dönem, amaç, hedef, performans hedefi, faaliyet ve gösterge silinebilir.',
      'Başlığın altında bağlı kayıt varsa silme yapılmaz. Uyarı: Silmek istediğiniz başlığa bağlı veriler bulunmaktadır.',
    ],
  },
  {
    id: '2026-11-04-pp-gosterge',
    baslik: '4 Kasım 2026 — Performans göstergesi',
    maddeler: [
      'Alt program hedefindeki faaliyete gösterge eklenebilir, düzenlenebilir ve silinebilir. Kayıt stratejik plandaki göstergedir.',
      'Yıl değeri, stratejik plan döneminde ve işlem yapılan performans programı yılı ile sonrasında girilir.',
      'Performans programı ekranlarındaki bilgi düğmesi, o sayfadaki düğmenin ne yaptığını anlatır.',
    ],
  },
  {
    id: '2026-11-03-kisi-borcu-odeme-baslangic',
    baslik: '3 Kasım 2026 — Ödeme başlama tarihi',
    maddeler: [
      'Kişi borcu formuna ödeme başlama tarihi eklendi. İlk taksit bu tarihtedir ve faizsizdir. Sonraki taksitler ödeme gününe gelir.',
      'Faiz başlangıcı alanı Faiz işlemeye başlama tarihi oldu. Faiz bu tarihten itibaren kalan anapara üzerinden işler.',
    ],
  },
  {
    id: '2026-11-03-kisi-borcu-pdf-duzen',
    baslik: '3 Kasım 2026 — Kişi borcu PDF düzeni',
    maddeler: [
      'Kişi borcu PDF’inde personel bilgisi iki sütun ve altı satırdır.',
      'Düzenleyen ve gerçekleştirme görevlisi alanı ekrandan ve PDF’ten kalktı.',
    ],
  },
  {
    id: '2026-11-03-kisi-borcu-sonraki-yil',
    baslik: '3 Kasım 2026 — Kişi borcu sonraki yıl notu',
    maddeler: [
      'Ödeme planının altında, ödemeler sonraki yıla taşarsa kanuni veya temerrüt faizinin TCMB’nin o yıl ilan edeceği reeskonta göre yeniden hesaplanacağı yazar.',
      'Aynı cümle PDF çıktısında da planın hemen altındadır.',
    ],
  },
  {
    id: '2026-11-03-kisi-borcu-taksit',
    baslik: '3 Kasım 2026 — Kişi borcu taksit ve PDF',
    maddeler: [
      'Kişi borcunda taksit tutarı yerine taksit sayısı girilir. Ana tutar bu sayıya bölünür.',
      'İlk taksitte faiz tahakkuk etmez. Tutar doğrudan anaparadan düşer. Sonraki taksitlere kalan anapara üzerinden faiz eklenir.',
      'Kayıt listesinden ve kaydın kendisinden ödeme planı PDF olarak indirilir.',
    ],
  },
  {
    id: '2026-11-03-kisi-borcu',
    baslik: '3 Kasım 2026 — Stratejik kartlar ve kişi borcu',
    maddeler: [
      'Stratejik plan, performans programı ve faaliyet raporu başlıkları, tanımlardaki gibi kartlarla açılır.',
      'Kişi borcu formunda personel, ana tutar, taksit, ödeme günü ve kanuni veya temerrüt faizi seçilir.',
      'Faiz, 3095 sayılı Kanunun 1. maddesine göre basit faizdir. 31 Temmuz 2026 sonrası oran TCMB reeskont tablosundan okunur.',
    ],
  },
  {
    id: '2026-11-03-strateji-gelistirme',
    baslik: '3 Kasım 2026 — Strateji geliştirme yetkisi',
    maddeler: [
      'Görev müdürlüğü strateji geliştirme olan personel, stratejik planda ve performans programında yönetici gibi tüm müdürlüklerin verisine girer.',
      'Diğer personel yalnızca kendi görev müdürlüğünün verisini görür ve kaydeder.',
    ],
  },
  {
    id: '2026-11-02-pp-rapor',
    baslik: '2 Kasım 2026 — Performans programı raporu',
    maddeler: [
      'Raporlar, Müdürlük Performans Bilgisi tablosunu doğrudan açar. Müdürlük sekmeleri ve yıl seçimi vardır.',
      'Excel, örnek formun satır yüksekliği, sütun genişliği ve birleştirmeleriyle iner.',
      'Alt programda gerekçe yazılır. Faaliyetin performans göstergesinde açıklama, hesaplama yöntemi ve yıl değerleri girilir.',
    ],
  },
  {
    id: '2026-11-02-dogum-gunu-sms',
    baslik: '2 Kasım 2026 — Doğum günü SMS',
    maddeler: [
      'Doğum günü bugünse ve saat 09:00’ı geçtiyse mesaj hemen gider. Saat henüz 09:00 olmamışsa bugün 09:00’a planlanır.',
      'Başka günlerdeki doğum günleri yine o gün saat 09:00’da kalır.',
    ],
  },
  {
    id: '2026-10-29-performans-programi',
    baslik: '29 Ekim 2026 — Performans programı',
    maddeler: [
      'Alt program satırındaki göz, Alt Program Hedefi ekranını açar. Bilgi sütunu bağlı alt hedef sayısını yazar.',
      'Hedef Ekle penceresinden stratejik plandaki performans hedefi seçilir. Faaliyet kodu amaç, hedef, performans hedefi ve faaliyet numarasındandır.',
      'Faaliyet Ekle, seçilen hedefe o yılın özel faaliyetini yazar. İşlemlerde kayıt geçmişi, girilen ödenekler ve maliyet düzenleme vardır.',
      'Olmayan bir adres 404 ekranı açar. Önceki sayfaya dön, geldiğiniz sayfaya götürür.',
    ],
  },
  {
    id: '2026-10-27-egitim-sendika',
    baslik: '27 Ekim 2026 — Eğitim takvimi ve sendika raporları',
    maddeler: [
      'Eğitim istatistiğinde işaretlenen katılımcılar, eğitim takvimindeki katılımcı sayısına ve Excel çıktısına da yansır.',
      'Sendika raporlarında üyeliği olmayan aktif personel Sendikasız olarak görünür. Sayı raporunun Excel toplamı personel sayısıdır.',
    ],
  },
  {
    id: '2026-10-23-burada',
    baslik: '23 Ekim 2026 — burada',
    maddeler: [
      'Sağ alttaki sohbetin adı burada oldu.',
      'Yönetici bir personelin adını yazınca kayıt aranır. Birden fazla kişi varsa hangisi olduğu sorulur; sonra kalan izin, kullanılan izin, kan grubu veya müdürlük istenir.',
      'Kan grubuna göre personel sorusunda ilgili raporun menüsü anlatılır. İzin iptali ve müdürlük değişiminin yolu da yazılır.',
    ],
  },
  {
    id: '2026-10-23-rapor-sihirbazi-excel',
    baslik: '23 Ekim 2026 — Rapor Sihirbazı',
    maddeler: [
      'İstihdam türü tik ile seçilir. İşaretlenen türlerdeki personelin tamamı rapora girer.',
      'Excel sol üste yaslanır. Başlık rengi yalnızca başlık yazan hücrelerdedir.',
    ],
  },
  {
    id: '2026-10-23-rapor-sihirbazi',
    baslik: '23 Ekim 2026 — Rapor Sihirbazı',
    maddeler: [
      'Rapor Yönetiminde Genel Bakışın altında Rapor Sihirbazı var. İstihdam türü, listelenecek personelin havuzunu belirler. Veri giriş başlıkları tiklenir; Adı Soyadı de bu başlıklar arasındadır. Önizlemede Sıra No ilk sütunda kalır, diğer sütunlar sürüklenerek yer değiştirir. Excel, yazılan dosya adıyla iner. Yatay ve dikey, sayfanın basım yönüdür.',
    ],
  },
  {
    id: '2026-10-23-belediye-geneli-okul-meslek',
    baslik: '23 Ekim 2026 — Belediye geneli personel listesi',
    maddeler: [
      'Belediye Geneli Personel Listesinde Öğrenim sütunundan sonra Okul / Bölüm ve Mesleği gelir. Değerler, Öğrenim Bildirimindeki varsayılan kayıttan okunur. Excel çıktısında da aynı sütunlar vardır.',
    ],
  },
  {
    id: '2026-10-22-ick-izrapor',
    baslik: '22 Ekim 2026 — İzleme raporu',
    maddeler: [
      'İzleme raporunun Word çıktısı kurum şablonundan üretilir. Özet, dönem eylemleri ve değerlendirme tabloları dönemin kayıtlarından dolar. PDF ve Excel aynı kalır.',
      'Raporlar listesinde indirme ve dönem kapatma İşlemler sütunundadır. İndirme düğmesi Word, PDF ve Excel seçeneklerini açar.',
    ],
  },
  {
    id: '2026-10-21-ick-onizleme-hatirlatma',
    baslik: '21 Ekim 2026 — İç kontrol hatırlatma ve bakış',
    maddeler: [
      'Tamamlanma tarihine 10 gün kalan eylem için müdürlük koordinatörüne ve işlemciye SMS kendiliğinden gider. Aynı gün ikinci kez gitmez.',
      'İç kontrol koordinatörü, İç Kontrol ekranında bir personeli seçip onun eylemlerini salt okunur görür. Kayıt değişmez.',
      'Gelen mektup uyarısı, e-posta sayfası kapalıyken de sağ altta çıkar. Sistemde oturum açıkken kontrol edilir.',
    ],
  },
  {
    id: '2026-10-21-eposta-gelen-bildirim',
    baslik: '21 Ekim 2026 — Gelen mektup',
    maddeler: [
      'E-posta İşlemleri açıkken gelen kutuya yeni mektup düşünce uyarı çıkar. Gelen düğmesinde okunmamış sayısı durur. Kutu değiştirilirken liste boşalır ve Yükleniyor yazar.',
    ],
  },
  {
    id: '2026-10-20-dashboard-adabel',
    baslik: '20 Ekim 2026 — Ana sayfa',
    maddeler: [
      'Genel bakıştaki kadro doluluk kartı kalktı. Aynı yerde ayrılmamış ADABEL personel sayısı durur ve ADABEL listesine gider.',
    ],
  },
  {
    id: '2026-10-19-eposta-saat',
    baslik: '19 Ekim 2026 — E-posta saati',
    maddeler: [
      'E-posta listesindeki saat Türkiye saatine göre görünür. Eski mektuplar da ekranda gerçek saate döner; kayıtların içindeki an değişmez.',
    ],
  },
  {
    id: '2026-10-19-eposta-gonderilmis',
    baslik: '19 Ekim 2026 — Gönderilmiş kutusu ve alıcı',
    maddeler: [
      'Gönderilen mektubun kopyası Gönderilmiş klasörüne de yazılır. Daha önce giden mektuplar bu kutuda görünmez; bundan sonraki gönderimler görünür.',
      'Yeni mektup ve iletmede Kime, Bilgi veya Gizli alanına personelin adı yazılırsa mektup sistemdeki e-posta adresine gider. Yazarken eşleşen kişiler listelenir.',
    ],
  },
  {
    id: '2026-10-19-eposta-dosya-sec',
    baslik: '19 Ekim 2026 — E-posta eki',
    maddeler: [
      'E-posta yazarken Dosya seç düğmesinin çerçevesi ve zemini var; ek seçmek daha belirgin.',
    ],
  },
  {
    id: '2026-10-19-eposta-kutusu',
    baslik: '19 Ekim 2026 — E-posta kutusu',
    maddeler: [
      'İletişim Yönetimi › E-posta İşlemleri gelen, gönderilmiş ve spam kutularını açar. Yeni mektup tek kişiye veya virgülle ayrılmış birden çok kişiye gider. Yanıtla ve ilet vardır. Ek, belge yüklemesindeki gibi doğrudan depoya gider; sınır 20 MB ve gönderim kutusunda yazılır.',
      'Görünen ad Adapazarı Belediyesi İnsan Kaynakları ve Eğitim Müdürlüğüdür. Mektubun altında gönderen personelin ad soyadı, müdürlüğü ve görev unvanı durur. Vekil olarak müdür unvanı varsa imzada o unvan yer alır. Tanımlar’daki E-posta imzası bu bilgilerin altında durur. Şifre Tanımlar ekranına yazılır.',
    ],
  },
  {
    id: '2026-10-19-sms-iletimx',
    baslik: '19 Ekim 2026 — SMS gönderim adresi',
    maddeler: [
      'SMS, İletimX adresine gider. Tanımlar ekranında kullanıcı adının yanına bayi kodu girilir; gönderimde ikisi kullaniciadi-bayikodu olarak birleşir.',
      'Türkçe karakter açıksa metin buna göre gider. İletim raporu: iletildi, beklemede, zaman aşımı, iletilmedi.',
    ],
  },
  {
    id: '2026-10-16-ic-kontrol-ara-asama',
    baslik: '16 Ekim 2026 — İç Kontrol rolleri ve raporlar',
    maddeler: [
      'Rol atama ekranı kalktı. Plan açılırken koordinasyon müdürlüğü ve o müdürlüğün personelinden iç kontrol koordinatörleri seçilir. Mevcut planları düzenleyip koordinatörleri seçin.',
      'Müdürlük koordinatörü ve müdürlük işlemcisi her eylemde, sorumlu müdürlük seçilince gelen personel listesinden seçilir. Eyleme yalnızca seçilen kişiler bildirim girer; koordinatöre müdürlük koordinatörü gönderir. Seçim, plandaki aynı müdürlüğün diğer eylemlerine tek seferde uygulanabilir.',
      'Eylem listesinde ilk sütun sıra numarası, son sütun işlemlerdir. Sıra saat, kalem, göz: saat değişiklik geçmişini, kalem eylemi, göz detayı açar. Tamamlanma tarihi sütunu "Termin" yerine bu adla yazılır.',
      'Plan ekranındaki iç kontrol koordinatörleri, personel kaydındaki ad soyadla görünür.',
      'Genel bakışta gerçekleşme halkası ve bileşen ile sorumlu birim çubukları var. Plana git, Eylem Planları ve eylem ekranındaki İKEP dönem ana sayfası düğme oldu.',
      'Kişiler sicil veya kullanıcı adıyla değil, personel kaydındaki ad soyadla görünür. Vekil olarak müdür unvanı olan kişinin unvanı o müdür unvanıdır.',
      'Plan ekranından Word indir, İKEP plan şablonunu sistemdeki eylemlerle doldurur. 2025-2026 planının dosya adı İKEP_2526.docx olur.',
      'İç kontrol koordinatörü her eyleme "Müdürlük adına bildirim gir" ile bildirim girebilir, kanıt yükleyip gönderebilir ve kendisi kesinleştirebilir. Bilginin kaynağı zorunludur; kayıt, rapor ve geçmişte "Müdürlük adına iç kontrol koordinatörü girdi" ibaresi görünür.',
      'Belediye Başkanı ve Başkan Yardımcıları aktif organizasyondan otomatik izleyicidir. Başkan yardımcısı genel bakışta bağlı müdürlüklerini vurgulu görür.',
      'Menü: Genel Bakış, Eylem Planları, Raporlar, Tanımlar. İş Kutum ve İnceleme plan detayında sekmedir.',
      'İzleme sıklığı plan başına yılda 1, 2 veya 4 dönemdir ve dönemler kendiliğinden oluşur. Koordinatör, süresi biten dönemi kapatır. Geciken eylem tamamlanana dek sonraki dönemlerde görünür; sürekli eylem her dönemde görünür ve orana katılmaz.',
      'Yeni plan yürürlüğe girince önceki planın tamamlanmamış eylemleri "Önceki eylem planından" notuyla aktarılır. 2025 dönemleri aktarılan gerçekleşmelerle tamamlandı olarak kapanır.',
    ],
  },
  {
    id: '2026-10-16-ic-kontrol-plan-liste',
    baslik: '16 Ekim 2026 — Eylem planları listesi',
    maddeler: [
      'İç Kontrol Yönetimi › Eylem Planları listesinde sıra numarası var. İşlemler sütununda kalem plan bilgilerini düzenler, saat oluşturma ve düzenleme geçmişini gösterir, göz plan detayını açar.',
    ],
  },
  {
    id: '2026-10-16-anket-tek-tarayici',
    baslik: '16 Ekim 2026 — Anket, aynı tarayıcı',
    maddeler: [
      'Anketler listesinde işlemler sütununa T işareti geldi. Düz T, aynı tarayıcıdan birden fazla cevaba izin verir. Üzeri çarpılı T, aynı tarayıcıdan ikinci cevabı keser.',
      'Mevcut anketler çarpılı T ile durur. İşarete basınca kural değişir.',
    ],
  },
  {
    id: '2026-10-16-ic-kontrol-faz1',
    baslik: '16 Ekim 2026 — İç Kontrol Yönetimi',
    maddeler: [
      'Sol menüde İç Kontrol Yönetimi açıldı. Kamu iç kontrol standartlarına uyum eylem planı, eylemler, birim bildirimleri, kanıt belgeleri ve altı aylık izleme raporu buradadır.',
      'Rolü yönetici verir: İç Kontrol Yönetimi › Tanımlar › Rol Atama. Koordinatör, birim yöneticisi, birim iç kontrol ve risk koordinatörü, izleyici. Kullanıcıya ayrıca Yetkilendirme ekranında İç Kontrol Yönetimi menüsü açılır.',
      'Birim bildirimi girer ve gönderir; koordinatör kesinleştirir veya gerekçeyle iade eder. Kendi bildirimine kimse karar veremez. Kesinleşen bildirim ve belge silinmez; her değişiklik geçmişe yazılır.',
      'İzleme dönemi kilitlenince eylemlerin durumu dondurulur. Rapor Word, PDF ve Excel olarak iner; gerçekleşme oranı eylem sayısına göre hesaplanır.',
    ],
  },
  {
    id: '2026-10-15-evrak-imza-iban',
    baslik: '15 Ekim 2026 — Evrak imzası ve IBAN',
    maddeler: [
      'Aylıktan kesme, emeklilik tazminatı ve ölüm yardımı PDF’lerinde düzenleyen ile gerçekleştirme görevlisi, İnsan Kaynakları ve Eğitim Müdürlüğü personelinden seçilir.',
      'Ölüm yardımı IBAN alanı biçimlenir ve hatalı numarada uyarır.',
    ],
  },
  {
    id: '2026-10-14-terfi-hesaplama-anket',
    baslik: '14 Ekim 2026 — Terfi, hesaplama ve anket',
    maddeler: [
      'Terfi hareketlerinde iyi hal terfi tarihi ayrı sütundadır. Terfi ettir ve geri al sırasında tamamlanma yüzdesi görünür.',
      'Emeklilik tazminatı ve ölüm yardımı, aylıktan kesmedeki gibi oluşturulur, önizlenir, düzenlenir, silinir ve PDF indirilir. Ölüm yardımı 657 m. 208’e göre iki kattır; varis paylarının toplamı yardım tutarına eşittir.',
      'Anket raporlarında düzenle işareti yoktur. Rapor detayında Raporlara dön düğmesi PDF indirin yanındadır.',
    ],
  },
  {
    id: '2026-10-14-anket-kucuk-grup-uyari',
    baslik: '14 Ekim 2026 — Anket başlangıç uyarısı',
    maddeler: [
      'Anket sayfasındaki «az sayıda kişi cevapladığında sonuç grafiği bir kişiyi belli edebilir» uyarısı kaldırıldı. İsimsiz kayıt uyarısı duruyor.',
    ],
  },
  {
    id: '2026-10-14-anket-kisa-ad',
    baslik: '14 Ekim 2026 — Anket kısa adı ve giriş',
    maddeler: [
      'Anketin linki, oluştururken yazılan kısa adla biter. Kısa adda Türkçe karakter ve boşluk olmaz.',
      'Kalem yalnız anket bilgilerini düzenler. Sorular göz işaretindedir. Yayındaki anket silinemez.',
      'Giriş ekranında anket kodu yoktur. Yayındaki anketin adı Ankete Git, yanında Anketi İndir durur.',
    ],
  },
  {
    id: '2026-10-12-yari-zamanli-saat',
    baslik: '12 Ekim 2026 — Yarı zamanlı saat dilimi',
    maddeler: [
      'Yarı zamanlı çalışma tablosunda 12:30 ve 17:30 kutuları kalktı. Bir günün tüm kutuları 8 saattir. 08:30 kutusu 08:30-09:00 arasını sayar.',
    ],
  },
  {
    id: '2026-10-12-sosyal-hak-50-gun',
    baslik: '12 Ekim 2026 — Sosyal hak 50 gün sınırı',
    maddeler: [
      'Sosyal hak dönem detayı açıldığında, o yıl yıllık izni 50 gün ve üzeri olan personelin sicili ve adı popup olarak gösterilir.',
    ],
  },
  {
    id: '2026-10-12-ayy-kacak-gun',
    baslik: '12 Ekim 2026 — Dönemden önce başlayan izin',
    maddeler: [
      'Dönem kapandıktan sonra kaydedilen ve yeni dönemden önce başlayan izin, kapalı dönemin kesilen iznine eklenmez. Dönemden önceki kaçan günler sonraki döneme yazılır ve yeni dönemde kesilir.',
    ],
  },
  {
    id: '2026-10-12-ayy-kesilen-izin-dokumu',
    baslik: '12 Ekim 2026 — Aylık yemek kesilen izin',
    maddeler: [
      'Aylık yemek özetinde Kesilen İzin hücresinin üzerine gelince, o günün hangi izinlerden geldiği açılır.',
    ],
  },
  {
    id: '2026-10-10-anket-aciklama-genislik',
    baslik: '10 Ekim 2026 — Anket açıklaması',
    maddeler: [
      'Anketler sayfasındaki açıklama metni, listenin genişliğine yayılır.',
    ],
  },
  {
    id: '2026-10-10-anket-aciklama-sablon',
    baslik: '10 Ekim 2026 — Anket açıklaması ve demografik şablon',
    maddeler: [
      'Anketler başlığının altında, anketin isimsiz nasıl işlediği ve raporun ne söylediği yazıyor.',
      'Anket oluştururken ve düzenlerken demografik sorular tek düğmeyle eklenir. Öğrenim ve statü seçenekleri kayıtlı tanımlardan gelir. İstenmeyen soru işaretlenip çıkarılır.',
    ],
  },
  {
    id: '2026-10-10-anket-kirilim-form',
    baslik: '10 Ekim 2026 — Anket grup yorumu ve soru formu',
    maddeler: [
      'Yaş, cinsiyet, öğrenim veya statü tek seçim sorusu varsa rapor, cevaplayan grupların sonucunu yazar. Örnek: anketi cevaplayan kadınlar, anketi cevaplayan memurların 18-25 yaş olanları.',
      'Bu dağılım kayıtlı aktif personelle yan yana konur. Yakınlık, kurumun genelinin düşüncesi olarak okunmaz.',
      'Anket linkini açan kişi soruları boş PDF olarak indirebilir.',
    ],
  },
  {
    id: '2026-10-09-anket-pasta-silme',
    baslik: '9 Ekim 2026 — Anket silme uyarısı ve pasta grafik',
    maddeler: [
      'Cevabı olan bir soru silinirken veya düzenlenirken, sonucun etkileneceği uyarısı çıkar. Hala sil veya Hala düzenle denirse işlem yapılır.',
      'Tek seçim, çoklu seçim ve evet/hayır sonuçları pasta dilimi olarak gösterilir. Puan çubuk, serbest metin liste olarak kalır.',
    ],
  },
  {
    id: '2026-10-09-anket-soru-yorum',
    baslik: '9 Ekim 2026 — Anket soru kartı ve yorum',
    maddeler: [
      'Cevap ekranında soru metni kartın içinde durur. Puan sorusunda 1 çok kötü, 5 çok iyi anlamına gelir.',
      'Rapor yorumu sorunun metnini ve cevap dağılımını birlikte okur.',
      'Anket detayında sorular işaretlenip toplu silinebilir.',
    ],
  },
  {
    id: '2026-10-09-anket-islemler',
    baslik: '9 Ekim 2026 — Anket işlemleri',
    maddeler: [
      'Anket listesindeki saat, kalem ve göz diğer modüllerdeki işlem ikonlarına çekildi. Log aynı geçmiş tablosunda açılır.',
      'İşlemler sütunundan yayın açılıp kapatılır. İki oklu düğme cevapları sıfırlar; sorular durur.',
      'Rapor çubukları ayrı renktedir. Rapor PDF olarak indirilir.',
    ],
  },
  {
    id: '2026-10-09-anket-yonetimi',
    baslik: '9 Ekim 2026 — Anket Yönetimi',
    maddeler: [
      'Anketler ve Raporlar menüsü eklendi. Anket adını ve soruları yönetici yazar.',
      'Cevap, paylaşım linki veya giriş ekranındaki anket kodu ile isimsiz alınır. Başlamadan önce küçük grup uyarısı çıkar.',
      'Yayınla düğmesi anketi açar, Yayını kaldır durdurur. Raporda her sorunun grafiği ve sonucu için bir yorum vardır.',
    ],
  },
  {
    id: '2026-10-08-sendika-istifa-tarihi',
    baslik: '8 Ekim 2026 — Sendika istifa ve yeni üyelik',
    maddeler: [
      'İstifa dilekçesinde sendika adı değiştirilemez; yalnızca açık üyelik kapanır ve tarih bugündür.',
      'Üyeliği bitmiş personelde dilekçe açılmaz. Bitiş tarihi popup ile gösterilir.',
      'Yeni sendika kaydı, açık üyeliğin istifa tarihi girilmeden oluşmaz. Bu tarih dilekçe yazmaz. Yeni üyelik o tarihten önce başlayamaz.',
    ],
  },
  {
    id: '2026-10-08-belediye-liste-eposta',
    baslik: '8 Ekim 2026 — Belediye geneli personel listesi',
    maddeler: [
      'Belediye Geneli Personel Listesinde Cep Telefonu sütunundan sonra E-Posta sütunu eklendi. Excel indirmesi de aynı sırayı kullanır.',
    ],
  },
  {
    id: '2026-10-08-sendika-egitim',
    baslik: '8 Ekim 2026 geliştirmeleri',
    maddeler: [
      'Sendika istifa dilekçesi yalnızca açık üyeliği olan personel için oluşturulur. Oluşturmadan önce evrak uyarısı çıkar; Hayır denirse dilekçe yazılmaz.',
      'Yönetici, üyeliği yeniden açacak bir dilekçeyi silerken onay verir. Personelin güncel başka bir üyeliği varsa silme yapılmaz.',
      'İstifa detayında yalnızca tarih düzenlenir. Bu tarih dilekçeyi ve o kaydın kapattığı üyelik bitişini birlikte değiştirir.',
      'Memur personele işçi sendikası, işçi personele memur sendikası üyelik ve düzenleme ekranlarında gösterilmez.',
      'Eğitim takvimi istatistik listesi görev müdürlüğüne göre sıralanır ve süzülür.',
    ],
  },
]
