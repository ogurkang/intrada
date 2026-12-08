/** Sağlık Taraması Kontrol Formu — EK-2 işe giriş / periyodik muayene alanları. */

export const SAGLIK_TARAMASI_BASLIK = 'Sağlık Taraması Kontrol Formu'
export const SAGLIK_TARAMASI_BELGE_BASLIK = 'İŞE GİRİŞ / PERİYODİK MUAYENE FORMU'
export const SAGLIK_TARAMASI_KURUM = 'Sakarya Büyükşehir Belediyesi'
export const SAGLIK_TARAMASI_BIRIM = 'İnsan Kaynakları ve Eğitim Dairesi Başkanlığı'
export const SAGLIK_TARAMASI_SUBE = 'İş Sağlığı ve Güvenliği Şube Müdürlüğü'
export const SAGLIK_TARAMASI_ISYERI_UNVAN = 'T.C. Adapazarı Belediye Başkanlığı'

export type SaglikEvetHayir = '' | 'hayir' | 'evet'
export type SaglikAliskanlik = '' | 'hayir' | 'birakmis' | 'evet'
export type SaglikUygunluk = '' | 'uygun' | 'uygun_degil'

export const SAGLIK_YAKINMALAR = [
  { key: 'balgamli_oksuruk', etiket: 'Balgamlı öksürük' },
  { key: 'nefes_darligi', etiket: 'Nefes darlığı' },
  { key: 'gogus_agrisi', etiket: 'Göğüs ağrısı' },
  { key: 'carpinti', etiket: 'Çarpıntı' },
  { key: 'sirt_agrisi', etiket: 'Sırt ağrısı' },
  { key: 'ishal_kabizlik', etiket: 'İshal veya kabızlık' },
  { key: 'eklem_agrisi', etiket: 'Eklemlerde ağrı' },
] as const

export const SAGLIK_HASTALIKLAR = [
  { key: 'kalp', etiket: 'Kalp hastalığı' },
  { key: 'diyabet', etiket: 'Şeker hastalığı (Diyabet)' },
  { key: 'bobrek', etiket: 'Böbrek rahatsızlığı' },
  { key: 'sarilik', etiket: 'Sarılık' },
  { key: 'ulser', etiket: 'Mide veya on iki parmak ülseri' },
  { key: 'isitme', etiket: 'İşitme kaybı' },
  { key: 'gorme', etiket: 'Görme bozukluğu (Miyop/Hipermetrop/Astigmat)' },
  { key: 'sinir', etiket: 'Sinir sistemi hastalığı' },
  { key: 'deri', etiket: 'Deri hastalığı' },
  { key: 'besin', etiket: 'Besin zehirlenmesi' },
] as const

export interface SaglikOncekiIs {
  is_kolu: string
  yaptigi_is: string
  giris_cikis: string
}

export interface SaglikTaramasiForm {
  isyeri_unvan: string
  isyeri_sgk: string
  isyeri_adres: string
  isyeri_tel: string
  isyeri_faks: string
  isyeri_eposta: string
  beyan_kabul: boolean
  beyan_tarihi: string
  ad_soyad: string
  tckn: string
  dogum_yeri: string
  dogum_tarihi: string
  cinsiyet: string
  egitim: string
  medeni: string
  cocuk_sayisi: string
  ev_adresi: string
  tel: string
  meslek: string
  yaptigi_is: string
  calistigi_bolum: string
  onceki_isler: SaglikOncekiIs[]
  kan_grubu: string
  konjenital: string
  tetanoz: string
  hepatit: string
  bagisik_diger: string
  soy_anne: string
  soy_baba: string
  soy_kardes: string
  soy_cocuk: string
  yakinmalar: Record<string, SaglikEvetHayir>
  hastaliklar: Record<string, SaglikEvetHayir>
  hastane: SaglikEvetHayir
  hastane_tani: string
  ameliyat: SaglikEvetHayir
  ameliyat_neden: string
  is_kazasi: SaglikEvetHayir
  is_kazasi_ne: string
  meslek_hastaligi: SaglikEvetHayir
  meslek_hastaligi_sonuc: string
  maluliyet: SaglikEvetHayir
  maluliyet_neden: string
  tedavi: SaglikEvetHayir
  tedavi_nedir: string
  sigara: SaglikAliskanlik
  sigara_birakma: string
  sigara_icme_suresi: string
  sigara_adet: string
  sigara_yil: string
  sigara_gunluk: string
  alkol: SaglikAliskanlik
  alkol_birakma: string
  alkol_icme_suresi: string
  alkol_siklik: string
  alkol_yil: string
  alkol_siklik_evet: string
  fizik_goz: string
  fizik_kbb: string
  fizik_deri: string
  fizik_kardiyo: string
  fizik_solunum: string
  fizik_sindirim: string
  fizik_urogenital: string
  fizik_kas: string
  fizik_noro: string
  fizik_psikiyatri: string
  fizik_diger: string
  ta: string
  nabiz: string
  boy: string
  kilo: string
  vki: string
  lab_kan: string
  lab_idrar: string
  lab_radyoloji: string
  lab_odyometre: string
  lab_sft: string
  lab_psikolojik: string
  lab_diger: string
  kanaat_elverisli_is: string
  kanaat_sart: string
  vardiya: SaglikUygunluk
  yuksek: SaglikUygunluk
  rapor_tarihi: string
  hekim_ad: string
  hekim_diploma: string
  hekim_belge: string
}

function bosHarita(anahtarlar: readonly { key: string }[]): Record<string, SaglikEvetHayir> {
  return Object.fromEntries(anahtarlar.map(a => [a.key, '']))
}

export function bosOncekiIs(): SaglikOncekiIs {
  return { is_kolu: '', yaptigi_is: '', giris_cikis: '' }
}

export function bosSaglikTaramasiForm(): SaglikTaramasiForm {
  return {
    isyeri_unvan: '',
    isyeri_sgk: '',
    isyeri_adres: '',
    isyeri_tel: '',
    isyeri_faks: '',
    isyeri_eposta: '',
    beyan_kabul: false,
    beyan_tarihi: '',
    ad_soyad: '',
    tckn: '',
    dogum_yeri: '',
    dogum_tarihi: '',
    cinsiyet: '',
    egitim: '',
    medeni: '',
    cocuk_sayisi: '',
    ev_adresi: '',
    tel: '',
    meslek: '',
    yaptigi_is: '',
    calistigi_bolum: '',
    onceki_isler: [bosOncekiIs(), bosOncekiIs(), bosOncekiIs()],
    kan_grubu: '',
    konjenital: '',
    tetanoz: '',
    hepatit: '',
    bagisik_diger: '',
    soy_anne: '',
    soy_baba: '',
    soy_kardes: '',
    soy_cocuk: '',
    yakinmalar: bosHarita(SAGLIK_YAKINMALAR),
    hastaliklar: bosHarita(SAGLIK_HASTALIKLAR),
    hastane: '',
    hastane_tani: '',
    ameliyat: '',
    ameliyat_neden: '',
    is_kazasi: '',
    is_kazasi_ne: '',
    meslek_hastaligi: '',
    meslek_hastaligi_sonuc: '',
    maluliyet: '',
    maluliyet_neden: '',
    tedavi: '',
    tedavi_nedir: '',
    sigara: '',
    sigara_birakma: '',
    sigara_icme_suresi: '',
    sigara_adet: '',
    sigara_yil: '',
    sigara_gunluk: '',
    alkol: '',
    alkol_birakma: '',
    alkol_icme_suresi: '',
    alkol_siklik: '',
    alkol_yil: '',
    alkol_siklik_evet: '',
    fizik_goz: '',
    fizik_kbb: '',
    fizik_deri: '',
    fizik_kardiyo: '',
    fizik_solunum: '',
    fizik_sindirim: '',
    fizik_urogenital: '',
    fizik_kas: '',
    fizik_noro: '',
    fizik_psikiyatri: '',
    fizik_diger: '',
    ta: '',
    nabiz: '',
    boy: '',
    kilo: '',
    vki: '',
    lab_kan: '',
    lab_idrar: '',
    lab_radyoloji: '',
    lab_odyometre: '',
    lab_sft: '',
    lab_psikolojik: '',
    lab_diger: '',
    kanaat_elverisli_is: '',
    kanaat_sart: '',
    vardiya: '',
    yuksek: '',
    rapor_tarihi: '',
    hekim_ad: '',
    hekim_diploma: '',
    hekim_belge: '',
  }
}

function metin(v: unknown): string {
  return String(v ?? '').trim()
}

function evetHayir(v: unknown): SaglikEvetHayir {
  return v === 'hayir' || v === 'evet' ? v : ''
}

function aliskanlik(v: unknown): SaglikAliskanlik {
  return v === 'hayir' || v === 'birakmis' || v === 'evet' ? v : ''
}

function uygunluk(v: unknown): SaglikUygunluk {
  return v === 'uygun' || v === 'uygun_degil' ? v : ''
}

function haritaOku(
  ham: unknown,
  anahtarlar: readonly { key: string }[],
): Record<string, SaglikEvetHayir> {
  const kaynak = ham && typeof ham === 'object' ? (ham as Record<string, unknown>) : {}
  const sonuc = bosHarita(anahtarlar)
  for (const a of anahtarlar) sonuc[a.key] = evetHayir(kaynak[a.key])
  return sonuc
}

export function saglikTaramasiFormOku(ham: unknown): SaglikTaramasiForm {
  const bos = bosSaglikTaramasiForm()
  if (!ham || typeof ham !== 'object') return bos
  const k = ham as Record<string, unknown>
  const onceki = Array.isArray(k.onceki_isler)
    ? k.onceki_isler.map(satir => {
        const s = satir && typeof satir === 'object' ? (satir as Record<string, unknown>) : {}
        return {
          is_kolu: metin(s.is_kolu),
          yaptigi_is: metin(s.yaptigi_is),
          giris_cikis: metin(s.giris_cikis),
        }
      })
    : bos.onceki_isler
  return {
    ...bos,
    isyeri_unvan: metin(k.isyeri_unvan) || bos.isyeri_unvan,
    isyeri_sgk: metin(k.isyeri_sgk),
    isyeri_adres: metin(k.isyeri_adres),
    isyeri_tel: metin(k.isyeri_tel),
    isyeri_faks: metin(k.isyeri_faks),
    isyeri_eposta: metin(k.isyeri_eposta),
    beyan_kabul: k.beyan_kabul === true,
    beyan_tarihi: metin(k.beyan_tarihi),
    ad_soyad: metin(k.ad_soyad),
    tckn: metin(k.tckn),
    dogum_yeri: metin(k.dogum_yeri),
    dogum_tarihi: metin(k.dogum_tarihi),
    cinsiyet: metin(k.cinsiyet),
    egitim: metin(k.egitim),
    medeni: metin(k.medeni),
    cocuk_sayisi: metin(k.cocuk_sayisi),
    ev_adresi: metin(k.ev_adresi),
    tel: metin(k.tel),
    meslek: metin(k.meslek),
    yaptigi_is: metin(k.yaptigi_is),
    calistigi_bolum: metin(k.calistigi_bolum),
    onceki_isler: onceki.length ? onceki : bos.onceki_isler,
    kan_grubu: metin(k.kan_grubu),
    konjenital: metin(k.konjenital),
    tetanoz: metin(k.tetanoz),
    hepatit: metin(k.hepatit),
    bagisik_diger: metin(k.bagisik_diger),
    soy_anne: soyDurumNorm(k.soy_anne) || metin(k.soy_anne),
    soy_baba: soyDurumNorm(k.soy_baba) || metin(k.soy_baba),
    soy_kardes: sayiMetinNorm(k.soy_kardes) || metin(k.soy_kardes),
    soy_cocuk: sayiMetinNorm(k.soy_cocuk) || metin(k.soy_cocuk),
    yakinmalar: haritaOku(k.yakinmalar, SAGLIK_YAKINMALAR),
    hastaliklar: haritaOku(k.hastaliklar, SAGLIK_HASTALIKLAR),
    hastane: evetHayir(k.hastane),
    hastane_tani: metin(k.hastane_tani),
    ameliyat: evetHayir(k.ameliyat),
    ameliyat_neden: metin(k.ameliyat_neden),
    is_kazasi: evetHayir(k.is_kazasi),
    is_kazasi_ne: metin(k.is_kazasi_ne),
    meslek_hastaligi: evetHayir(k.meslek_hastaligi),
    meslek_hastaligi_sonuc: metin(k.meslek_hastaligi_sonuc),
    maluliyet: evetHayir(k.maluliyet),
    maluliyet_neden: metin(k.maluliyet_neden),
    tedavi: evetHayir(k.tedavi),
    tedavi_nedir: metin(k.tedavi_nedir),
    sigara: aliskanlik(k.sigara),
    sigara_birakma: metin(k.sigara_birakma),
    sigara_icme_suresi: metin(k.sigara_icme_suresi),
    sigara_adet: metin(k.sigara_adet),
    sigara_yil: metin(k.sigara_yil),
    sigara_gunluk: metin(k.sigara_gunluk),
    alkol: aliskanlik(k.alkol),
    alkol_birakma: metin(k.alkol_birakma),
    alkol_icme_suresi: metin(k.alkol_icme_suresi),
    alkol_siklik: metin(k.alkol_siklik),
    alkol_yil: metin(k.alkol_yil),
    alkol_siklik_evet: metin(k.alkol_siklik_evet),
    fizik_goz: metin(k.fizik_goz),
    fizik_kbb: metin(k.fizik_kbb),
    fizik_deri: metin(k.fizik_deri),
    fizik_kardiyo: metin(k.fizik_kardiyo),
    fizik_solunum: metin(k.fizik_solunum),
    fizik_sindirim: metin(k.fizik_sindirim),
    fizik_urogenital: metin(k.fizik_urogenital),
    fizik_kas: metin(k.fizik_kas),
    fizik_noro: metin(k.fizik_noro),
    fizik_psikiyatri: metin(k.fizik_psikiyatri),
    fizik_diger: metin(k.fizik_diger),
    ta: metin(k.ta),
    nabiz: metin(k.nabiz),
    boy: metin(k.boy),
    kilo: metin(k.kilo),
    vki: metin(k.vki),
    lab_kan: metin(k.lab_kan),
    lab_idrar: metin(k.lab_idrar),
    lab_radyoloji: metin(k.lab_radyoloji),
    lab_odyometre: metin(k.lab_odyometre),
    lab_sft: metin(k.lab_sft),
    lab_psikolojik: metin(k.lab_psikolojik),
    lab_diger: metin(k.lab_diger),
    kanaat_elverisli_is: metin(k.kanaat_elverisli_is),
    kanaat_sart: metin(k.kanaat_sart),
    vardiya: uygunluk(k.vardiya),
    yuksek: uygunluk(k.yuksek),
    rapor_tarihi: metin(k.rapor_tarihi),
    hekim_ad: metin(k.hekim_ad),
    hekim_diploma: metin(k.hekim_diploma),
    hekim_belge: metin(k.hekim_belge),
  }
}

export function saglikVkiHesapla(boy: string, kilo: string): string {
  const boyCm = Number(String(boy).replace(',', '.'))
  const kiloKg = Number(String(kilo).replace(',', '.'))
  if (!Number.isFinite(boyCm) || !Number.isFinite(kiloKg) || boyCm <= 0 || kiloKg <= 0) return ''
  const metre = boyCm / 100
  return (kiloKg / (metre * metre)).toFixed(1)
}

export function saglikTarihGoster(iso: string): string {
  const s = iso.trim()
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return s
  return `${m[3]}.${m[2]}.${m[1]}`
}

export function saglikEvetHayirYazi(v: SaglikEvetHayir): string {
  if (v === 'hayir') return 'Hayır'
  if (v === 'evet') return 'Evet'
  return '—'
}

export function bugunIsoTarih(): string {
  const d = new Date()
  const yil = d.getFullYear()
  const ay = String(d.getMonth() + 1).padStart(2, '0')
  const gun = String(d.getDate()).padStart(2, '0')
  return `${yil}-${ay}-${gun}`
}

export function soyDurumNorm(v: unknown): string {
  const s = String(v ?? '').trim().toLocaleLowerCase('tr-TR')
  if (s === 'sag' || s === 'sağ') return 'sag'
  if (s === 'vefat') return 'vefat'
  return ''
}

export function soyDurumYazi(v: string): string {
  if (v === 'sag') return 'Sağ'
  if (v === 'vefat') return 'Vefat'
  return v.trim()
}

export function sayiMetinNorm(v: unknown): string {
  const s = String(v ?? '').trim()
  if (!s) return ''
  if (!/^\d+$/.test(s)) return ''
  return String(Number(s))
}

/** Özgeçmiş, tıbbi anamnez ve muayene beyanı — tüm eksik zorunlu alanlar. */
export function saglikTaramasiZorunluEksikler(form: SaglikTaramasiForm): string[] {
  const eksikler: string[] = []
  if (!form.konjenital.trim()) eksikler.push('Özgeçmiş — Konjenital/kronik hastalık')
  if (!form.tetanoz.trim()) eksikler.push('Özgeçmiş — Tetanoz')
  if (!form.hepatit.trim()) eksikler.push('Özgeçmiş — Hepatit')
  if (!form.bagisik_diger.trim()) eksikler.push('Özgeçmiş — Bağışıklama diğer')
  if (!soyDurumNorm(form.soy_anne)) eksikler.push('Soy geçmişi — Anne')
  if (!soyDurumNorm(form.soy_baba)) eksikler.push('Soy geçmişi — Baba')
  if (sayiMetinNorm(form.soy_kardes) === '') eksikler.push('Soy geçmişi — Kardeş sayısı')
  if (sayiMetinNorm(form.soy_cocuk) === '') eksikler.push('Soy geçmişi — Çocuk sayısı')

  for (const madde of SAGLIK_YAKINMALAR) {
    if (!form.yakinmalar[madde.key]) eksikler.push(`Yakınma — ${madde.etiket}`)
  }
  for (const madde of SAGLIK_HASTALIKLAR) {
    if (!form.hastaliklar[madde.key]) eksikler.push(`Teşhis — ${madde.etiket}`)
  }

  const evetSorular: Array<[keyof SaglikTaramasiForm, keyof SaglikTaramasiForm, string]> = [
    ['hastane', 'hastane_tani', 'Hastanede yattınız mı?'],
    ['ameliyat', 'ameliyat_neden', 'Ameliyat oldunuz mu?'],
    ['is_kazasi', 'is_kazasi_ne', 'İş kazası geçirdiniz mi?'],
    ['meslek_hastaligi', 'meslek_hastaligi_sonuc', 'Meslek hastalığı sorusu'],
    ['maluliyet', 'maluliyet_neden', 'Maluliyet aldınız mı?'],
    ['tedavi', 'tedavi_nedir', 'Tedavi görüyor musunuz?'],
  ]
  for (const [alan, aciklama, etiket] of evetSorular) {
    const deger = form[alan]
    if (deger !== 'evet' && deger !== 'hayir') {
      eksikler.push(`Tıbbi anamnez — ${etiket}`)
    } else if (deger === 'evet' && !String(form[aciklama] ?? '').trim()) {
      eksikler.push(`Tıbbi anamnez — ${etiket} (açıklama)`)
    }
  }

  if (!form.sigara) eksikler.push('Tıbbi anamnez — Sigara')
  if (!form.alkol) eksikler.push('Tıbbi anamnez — Alkol')
  if (!form.beyan_kabul) eksikler.push('Muayene beyanı')
  return eksikler
}

/** Özgeçmiş, tıbbi anamnez ve muayene beyanı zorunlu alan kontrolü (ilk eksik). */
export function saglikTaramasiZorunluKontrol(form: SaglikTaramasiForm): string | null {
  return saglikTaramasiZorunluEksikler(form)[0] ?? null
}
