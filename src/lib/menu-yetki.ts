/**
 * Sol menü grupları ile `app_profiles.menu_izinleri` JSON anahtarları.
 * Kullanıcı rolü: yalnızca `true` olan anahtarlar erişim verir (varsayılan kapalı).
 * Yönetici rolü: menü JSON’u kullanılmaz (tam erişim).
 *
 * Kullanıcı için alt yol kuralları: docs/YETKILENDIRME_SINIRLARI.md
 */

export type MenuModulKey =
  | 'personel'
  | 'adabelYonetimi'
  | 'rapor'
  | 'terfi'
  | 'izin'
  | 'bildirim'
  | 'kesintiler'
  | 'hesaplamaYonetimi'
  | 'egitim'
  | 'performansYonetimi'
  | 'iletisimYonetimi'
  | 'stratejikYonetim'
  | 'yerelBilgi'
  | 'isgYonetimi'
  | 'denetimYonetimi'
  | 'kysYonetimi'
  | 'icKontrolYonetimi'
  | 'yetkilendirme'
  | 'hayaletProfil'
  | 'tanimlar'
  | 'link'

export const MENU_MODUL_TANIMLARI: {
  key: MenuModulKey
  /** Tablo başlığı — kısa */
  labelKisa: string
  label: string
  pathPrefixes: string[]
  terfiOzel?: true
}[] = [
  { key: 'personel', labelKisa: 'Personel', label: 'Personel', pathPrefixes: ['/personel', '/firma-calisanlar', '/kadro', '/personel-hareketleri'] },
  {
    key: 'adabelYonetimi',
    labelKisa: 'ADABEL',
    label: 'ADABEL Süreç Yönetimi',
    pathPrefixes: [
      '/firma-calisanlar',
      '/adabel',
      '/hesaplama/personel-maliyeti',
      '/hesaplama/tanimlar',
      '/rapor/adabel-personel-bilgileri-liste',
    ],
  },
  { key: 'rapor', labelKisa: 'Rapor', label: 'Rapor Yönetimi', pathPrefixes: ['/rapor'] },
  { key: 'terfi', labelKisa: 'Terfi', label: 'Terfi', pathPrefixes: [], terfiOzel: true },
  { key: 'izin', labelKisa: 'İzin', label: 'İzin Yönetimi', pathPrefixes: ['/izin'] },
  { key: 'bildirim', labelKisa: 'Bildirim', label: 'Bildirim', pathPrefixes: ['/bildirim'] },
  { key: 'kesintiler', labelKisa: 'Kesinti', label: 'Kesintiler', pathPrefixes: ['/kesintiler'] },
  { key: 'hesaplamaYonetimi', labelKisa: 'Hesaplama', label: 'Hesaplama Yönetimi', pathPrefixes: ['/hesaplama'] },
  { key: 'egitim', labelKisa: 'Eğitim', label: 'Eğitim', pathPrefixes: ['/egitim'] },
  { key: 'performansYonetimi', labelKisa: 'Performans', label: 'Performans Yönetimi', pathPrefixes: ['/performans'] },
  { key: 'iletisimYonetimi', labelKisa: 'İletişim', label: 'İletişim Yönetimi', pathPrefixes: ['/iletisim-yonetimi'] },
  { key: 'stratejikYonetim', labelKisa: 'Stratejik', label: 'Stratejik Yönetim', pathPrefixes: ['/stratejik-yonetim'] },
  { key: 'yerelBilgi', labelKisa: 'Yerel Bilgi', label: 'Yerel Bilgi Yönetimi', pathPrefixes: ['/yerel-bilgi'] },
  { key: 'isgYonetimi', labelKisa: 'İSG', label: 'İSG Yönetimi', pathPrefixes: ['/isg'] },
  { key: 'denetimYonetimi', labelKisa: 'Denetim', label: 'Denetim Yönetimi', pathPrefixes: ['/denetim'] },
  { key: 'kysYonetimi', labelKisa: 'KYS', label: 'KYS Yönetimi', pathPrefixes: ['/kys'] },
  { key: 'icKontrolYonetimi', labelKisa: 'İç Kontrol', label: 'İç Kontrol Yönetimi', pathPrefixes: ['/ic-kontrol'] },
  { key: 'yetkilendirme', labelKisa: 'Yetki', label: 'Yetkilendirme', pathPrefixes: ['/yetkilendirme'] },
  { key: 'hayaletProfil', labelKisa: 'Hayalet', label: 'Hayalet Profil', pathPrefixes: ['/yetkilendirme/hayalet-profil'] },
  { key: 'tanimlar', labelKisa: 'Tanım', label: 'Tanımlar', pathPrefixes: ['/tanimlar'] },
  { key: 'link', labelKisa: 'Link', label: 'Paylaşım linkleri', pathPrefixes: ['/link'] },
]

/** Yetkilendirme ekranı tablosunda gösterilen sütunlar (link yok) */
export const MENU_YETKILENDIRME_MODULLERI = MENU_MODUL_TANIMLARI.filter(m => m.key !== 'link')

/** Yetkilendirme tablosu: Terfi personel yönetiminde; bu ekranda sütun yok (kayıtta `terfi` korunur). */
export const MENU_YETKILENDIRME_TABLO_MODULLERI = MENU_YETKILENDIRME_MODULLERI.filter(m => m.key !== 'terfi')

export const MENU_FORM_MODULLERI = MENU_MODUL_TANIMLARI

/** Sadece açıkça `true` ise erişim */
export function menuModulAcik(
  key: MenuModulKey,
  menuIzinleri: Record<string, boolean | undefined>,
): boolean {
  return menuIzinleri[key] === true
}

function pathModulEsles(pathname: string, terfiMenuHref: string): MenuModulKey | null {
  if (pathname === '/' || pathname === '') return null
  for (const m of MENU_MODUL_TANIMLARI) {
    if (m.terfiOzel) {
      const t = terfiMenuHref || '/terfi'
      if (pathname === t || pathname.startsWith(t + '/')) return 'terfi'
      continue
    }
    for (const p of m.pathPrefixes) {
      if (pathname === p || pathname.startsWith(p + '/')) return m.key
    }
  }
  return null
}

/**
 * Yönetici (PermissionGate’de ayrı) hariç — **kullanıcı** rolü için URL erişimi.
 * Modül kutusu kapalıysa ilgili yollar zaten kapalıdır.
 */
export function kullaniciPathAllowed(
  pathname: string,
  sicilNo: string,
  menuIzinleri: Record<string, boolean | undefined> = {},
  terfiMenuHref: string = '/terfi',
): boolean {
  const path = (pathname.split('?')[0] || pathname).replace(/\/$/, '') || '/'
  if (path === '/' || path === '') return true

  /** Ana sayfa KPI — git geliştirme listesi (modül izni gerekmez) */
  if (path === '/mihenk-taslari') return true

  // İlk kurulum: modül seçimi olmadan da tamamlanabilmeli (PermissionGate ile çakışmasın)
  if (path === '/hesap/ilk-kurulum' || path.startsWith('/hesap/ilk-kurulum/')) return true

  // Giriş yapmış herkes (kullanıcı / yönetici) kendi şifresini güncelleyebilir
  if (path === '/hesap/sifre' || path.startsWith('/hesap/sifre/')) return true

  const sn = sicilNo.trim()
  const t = (terfiMenuHref || '/terfi').trim()

  // —— ADABEL Süreç Yönetimi (mevcut URL’ler; personel/hesaplama/rapor’dan önce)
  if (adabelIcerikPathMi(path)) {
    if (menuModulAcik('adabelYonetimi', menuIzinleri)) return true
    /** Hesaplama modülü açıkken maliyet / tanımlar eski gibi erişilir */
    if (
      menuModulAcik('hesaplamaYonetimi', menuIzinleri) &&
      (path === '/hesaplama/personel-maliyeti' ||
        path.startsWith('/hesaplama/personel-maliyeti/') ||
        path === '/hesaplama/tanimlar' ||
        path.startsWith('/hesaplama/tanimlar/'))
    ) {
      return true
    }
    return false
  }

  // —— Personel: kendi kartı her kullanıcıda açık (modül kutusu kapalı olsa da)
  if (path === `/personel/${sn}`) {
    return true
  }
  const mUuid = /^\/personel\/([^/]+)(?:\/(.*))?$/.exec(path)
  if (mUuid?.[1] && /^[0-9a-f-]{36}$/i.test(mUuid[1])) {
    if (mUuid[2]?.includes('duzenle')) return false
    return menuModulAcik('personel', menuIzinleri)
  }
  if (
    path.startsWith('/personel') ||
    path.startsWith('/firma-calisanlar') ||
    path.startsWith('/kadro') ||
    path.startsWith('/personel-hareketleri')
  ) {
    return false
  }
  /** Kullanıcı rolü: Terfi, eğitim ve yetkilendirme ekranları kapalı (yönetici işlemleri). */
  if (path === t || path.startsWith(`${t}/`)) {
    return false
  }
  if (path.startsWith('/egitim')) {
    return false
  }
  // Performans: modül izni gerekli
  if (path.startsWith('/performans')) {
    return menuModulAcik('performansYonetimi', menuIzinleri)
  }
  if (path.startsWith('/yetkilendirme')) {
    if (path === '/yetkilendirme/hayalet-profil') {
      return menuModulAcik('hayaletProfil', menuIzinleri)
    }
    return false
  }

  // İzin: tamamen kapalı
  if (path.startsWith('/izin')) return false

  // Bildirim: aile + mal (alt yollar); genel bakış ve öğrenim kapalı
  if (path.startsWith('/bildirim')) {
    if (!menuModulAcik('bildirim', menuIzinleri)) return false
    if (path === '/bildirim' || path.startsWith('/bildirim/ogrenim')) return false
    if (
      path.startsWith('/bildirim/aile') ||
      path.startsWith('/bildirim/mal') ||
      path.startsWith('/bildirim/pasaport') ||
      path.startsWith('/bildirim/hizmet-birlestirme') ||
      path.startsWith('/bildirim/mehil-izni') ||
      path.startsWith('/bildirim/aylik-izin') ||
      path.startsWith('/bildirim/okula-uyum-izni') ||
      path.startsWith('/bildirim/yari-zamanli-calisma') ||
      path.startsWith('/bildirim/harcirah-talep') ||
      path.startsWith('/bildirim/calisma-belgesi') ||
      path.startsWith('/bildirim/bes-iptal') ||
      path.startsWith('/bildirim/sendika-istifa')
    ) {
      return true
    }
    return false
  }

  if (path.startsWith('/hesaplama')) {
    return menuModulAcik('hesaplamaYonetimi', menuIzinleri)
  }

  // Kesintiler: yevmiye, arazi ve aylıktan kesme bordrosu
  if (path.startsWith('/kesintiler')) {
    if (!menuModulAcik('kesintiler', menuIzinleri)) return false
    if (
      path.startsWith('/kesintiler/yevmiye') ||
      path.startsWith('/kesintiler/arazi') ||
      path.startsWith('/kesintiler/ayliktan-kesme')
    ) {
      return true
    }
    return false
  }

  /** Kullanıcı rolü: tanımlar ekranları kapalı */
  if (path.startsWith('/tanimlar')) {
    return false
  }

  if (path.startsWith('/link')) return false

  if (path.startsWith('/anket-yonetimi')) return false

  if (path.startsWith('/yerel-bilgi')) {
    return menuModulAcik('yerelBilgi', menuIzinleri)
  }

  if (path.startsWith('/isg')) {
    return menuModulAcik('isgYonetimi', menuIzinleri)
  }

  if (path.startsWith('/iletisim-yonetimi')) {
    return menuModulAcik('iletisimYonetimi', menuIzinleri)
  }

  if (path.startsWith('/stratejik-yonetim')) {
    return menuModulAcik('stratejikYonetim', menuIzinleri)
  }

  if (path.startsWith('/denetim')) {
    return menuModulAcik('denetimYonetimi', menuIzinleri)
  }

  if (path.startsWith('/kys')) {
    return menuModulAcik('kysYonetimi', menuIzinleri)
  }

  if (path === '/ic-kontrol' || path.startsWith('/ic-kontrol/')) {
    return menuModulAcik('icKontrolYonetimi', menuIzinleri)
  }

  return false
}

/** ADABEL Süreç Yönetimi’nin kullandığı mevcut URL’ler */
export function adabelIcerikPathMi(path: string): boolean {
  return (
    path === '/firma-calisanlar' ||
    path.startsWith('/firma-calisanlar/') ||
    path === '/adabel' ||
    path.startsWith('/adabel/') ||
    path === '/hesaplama/personel-maliyeti' ||
    path.startsWith('/hesaplama/personel-maliyeti/') ||
    path === '/hesaplama/tanimlar' ||
    path.startsWith('/hesaplama/tanimlar/') ||
    path === '/rapor/adabel-personel-bilgileri-liste' ||
    path.startsWith('/rapor/adabel-personel-bilgileri-liste/')
  )
}

/** Dış denetçi yalnızca Denetim ve kendi şifre ekranını kullanabilir. */
export function disDenetciPathAllowed(pathname: string): boolean {
  const path = (pathname.split('?')[0] || pathname).replace(/\/$/, '') || '/'
  return (
    path === '/denetim' ||
    path.startsWith('/denetim/') ||
    path === '/hesap/sifre' ||
    path.startsWith('/hesap/sifre/')
  )
}

/** ADABEL yöneticisi yalnızca ADABEL süreç ekranları, canonical `/link/...` detay ve şifre. */
export function adabelYoneticiPathAllowed(pathname: string): boolean {
  const path = (pathname.split('?')[0] || pathname).replace(/\/$/, '') || '/'
  if (path === '/' || path === '') return true
  if (path === '/mihenk-taslari') return true
  if (path === '/hesap/ilk-kurulum' || path.startsWith('/hesap/ilk-kurulum/')) return true
  if (path === '/hesap/sifre' || path.startsWith('/hesap/sifre/')) return true
  /** ADABEL personeli detayı canonical `/link/{public_id}` üzerinden açılır. */
  if (path === '/link' || path.startsWith('/link/')) return true
  return adabelIcerikPathMi(path)
}

export type SidebarAccessMode = 'full' | 'admin' | 'kullanici' | 'dis_denetci' | 'adabel_yonetici'

export function sidebarGrupGoster(
  grupEtiket: string,
  accessMode: SidebarAccessMode,
  menuIzinleri: Record<string, boolean | undefined>,
): boolean {
  if (accessMode === 'full' || accessMode === 'admin') return true
  if (accessMode === 'dis_denetci') return grupEtiket === 'Denetim Yönetimi'
  if (accessMode === 'adabel_yonetici') return grupEtiket === 'ADABEL Süreç Yönetimi'
  /** Kullanıcıda «Personel Kartım» her zaman menüde (tek link veya tam grup). */
  if (accessMode === 'kullanici' && grupEtiket === 'Personel Yönetimi') return true
  /** Kullanıcı: eğitim / tanımlar sol menüde yok; yetkilendirme yalnızca hayalet profil yetkisi varsa */
  if (
    accessMode === 'kullanici' &&
    (grupEtiket === 'Eğitim Yönetimi' || grupEtiket === 'Tanımlar Yönetimi' || grupEtiket === 'Anket Yönetimi')
  ) {
    return false
  }
  if (accessMode === 'kullanici' && grupEtiket === 'Yetkilendirme Yönetimi') {
    return menuModulAcik('hayaletProfil', menuIzinleri)
  }

  const map: Record<string, MenuModulKey> = {
    'Personel Yönetimi': 'personel',
    'ADABEL Süreç Yönetimi': 'adabelYonetimi',
    'Rapor Yönetimi': 'rapor',
    'İzin Yönetimi': 'izin',
    'Bildirim Yönetimi': 'bildirim',
    'Kesintiler Yönetimi': 'kesintiler',
    'Hesaplama Yönetimi': 'hesaplamaYonetimi',
    'Eğitim Yönetimi': 'egitim',
    'Performans Yönetimi': 'performansYonetimi',
    'İletişim Yönetimi': 'iletisimYonetimi',
    'Stratejik Yönetim': 'stratejikYonetim',
    'Yerel Bilgi Yönetimi': 'yerelBilgi',
    'İSG Yönetimi': 'isgYonetimi',
    'Denetim Yönetimi': 'denetimYonetimi',
    'KYS Yönetimi': 'kysYonetimi',
    'İç Kontrol Yönetimi': 'icKontrolYonetimi',
    'Yetkilendirme Yönetimi': 'yetkilendirme',
    'Tanımlar Yönetimi': 'tanimlar',
  }
  const key = map[grupEtiket]
  if (!key) return true
  return menuModulAcik(key, menuIzinleri)
}

export function sidebarTerfiGoster(
  accessMode: SidebarAccessMode,
  menuIzinleri: Record<string, boolean | undefined>,
): boolean {
  if (accessMode === 'dis_denetci' || accessMode === 'adabel_yonetici') return false
  if (accessMode === 'full' || accessMode === 'admin') return true
  /** Kullanıcı rolü: Terfi menüde gösterilmez */
  if (accessMode === 'kullanici') return false
  return menuModulAcik('terfi', menuIzinleri)
}
