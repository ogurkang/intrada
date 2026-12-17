/** 657 sayılı Kanun m.68/B hizmet süresi hesabı (360 gün yılı, özel 3/4 + 6 yıl tavanı). */

export const OZEL_ORAN = 3 / 4
export const OZEL_TAVAN_GUN = 6 * 360 // 2160
export const YIL_GUN = 360
export const AY_GUN = 30

export type HizmetTuru = 'kamu' | 'ozel'
export type HedefKadro = 'ek_gostergeli_1' | 'derece_1_2' | 'derece_3_4'

export type HizmetDonemiGirdi = {
  sira_no: number
  hizmet_turu: HizmetTuru
  ise_giris_tarihi: string
  isten_cikis_tarihi: string | null
  aciklama?: string | null
  /** true ise tarih farkı yerine pgs_gun kullanılır. */
  elle_giris?: boolean
  /** 360 gün yılı toplam gün (PGS). */
  pgs_gun?: number | null
}

export type OgrenimKayit = {
  ogrenim_turu: string | null
  mezuniyet_tarihi: string | null
  mezuniyet_yili: number | null
  okul_adi?: string | null
  bolum?: string | null
}

export type YuksekOgrenimBilgi = {
  tur: string
  mezuniyetIso: string
  mezuniyetGoster: string
  okulBolum: string
  dortYilVeUzeri: boolean
  seviyeOncelik: number
  seviyeEtiket: string
}

export type OgrenimMerdivenBasamak = {
  etiket: string
  oncelik: number
  kayit: YuksekOgrenimBilgi | null
}

export type SatirHesap = {
  sira_no: number
  hizmet_turu: HizmetTuru
  ise_giris_tarihi: string
  isten_cikis_tarihi: string | null
  iseGirisGoster: string
  istenCikisGoster: string
  sureGun: number
  degerlendirmeOrani: string
  degerlendirilecekGun: number
  aciklama: string
  mezuniyetOncesiKirpildi: boolean
}

export type SartSonuc = {
  hedefEtiket: string
  gerekenGun: number
  gerekenEtiket: string
  saglaniyor: boolean
  mesaj: string
  eksikEtiket: string | null
}

export type HesapSonuc = {
  satirlar: SatirHesap[]
  kamuGun: number
  ozelHamGun: number
  ozelOranliGun: number
  ozelTavanKesildi: boolean
  askerlikGun: number
  toplamGun: number
  toplamYil: number
  toplamAy: number
  toplamGunKalan: number
  toplamEtiket: string
  yuksekOgrenim: YuksekOgrenimBilgi | null
  sart: SartSonuc
}

function parseIso(s: string | null | undefined): { y: number; m: number; d: number } | null {
  const t = String(s ?? '').trim().slice(0, 10)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (!m) return null
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) }
}

export function isoToGgAaYyyy(s: string | null | undefined): string {
  const p = parseIso(s)
  if (!p) return '—'
  return `${String(p.d).padStart(2, '0')}.${String(p.m).padStart(2, '0')}.${p.y}`
}

export function bugunIsoTr(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** Takvim gününü 360 gün yılı ordinale çevirir (ay günü en fazla 30). */
export function tarihToOrdinal360(iso: string): number | null {
  const p = parseIso(iso)
  if (!p) return null
  return p.y * YIL_GUN + (p.m - 1) * AY_GUN + Math.min(Math.max(p.d, 1), 30)
}

/** İki tarih arası süre (360 gün yılı); bitiş ≥ başlangıç. */
export function tarihFarki360Gun(baslangic: string, bitis: string): number {
  const a = tarihToOrdinal360(baslangic)
  const b = tarihToOrdinal360(bitis)
  if (a == null || b == null) return 0
  return Math.max(0, b - a)
}

export function gunToYag(toplamGun: number): { yil: number; ay: number; gun: number; toplamGun: number } {
  const t = Math.max(0, Math.floor(toplamGun + 1e-9))
  const yil = Math.floor(t / YIL_GUN)
  const kalan = t % YIL_GUN
  const ay = Math.floor(kalan / AY_GUN)
  const gun = kalan % AY_GUN
  return { yil, ay, gun, toplamGun: t }
}

export function yagEtiket(yil: number, ay: number, gun: number, toplamGun?: number): string {
  const t = toplamGun ?? yil * YIL_GUN + ay * AY_GUN + gun
  return `${yil} yıl ${ay} ay ${gun} gün (toplam ${t} gün)`
}

function isoCmp(a: string, b: string): number {
  return a.slice(0, 10).localeCompare(b.slice(0, 10))
}

/** Sıra önemli: önce daha özel kalıplar (önlisans / yüksek lisans), sonra lisans. */
const YUKSEK_OGRENIM_ANAHTARLAR: {
  re: RegExp
  dortYil: boolean
  oncelik: number
  etiket: string
}[] = [
  { re: /doktora|phd/i, dortYil: true, oncelik: 4, etiket: 'Doktora' },
  { re: /y[uü]ksek\s*lisans|master|tezli|tezsiz/i, dortYil: true, oncelik: 3, etiket: 'Yüksek Lisans' },
  { re: /[oö]n\s*lisans|önlisans/i, dortYil: false, oncelik: 1, etiket: 'Önlisans' },
  { re: /lisans(?!\s*üstü)/i, dortYil: true, oncelik: 2, etiket: 'Lisans' },
]

const MERDIVEN_ETIKET: Record<number, string> = {
  1: 'Önlisans',
  2: 'Lisans',
  3: 'Yüksek Lisans',
  4: 'Doktora',
}

export function ogrenimYuksekMi(tur: string | null | undefined): boolean {
  const t = String(tur ?? '').trim()
  if (!t) return false
  return YUKSEK_OGRENIM_ANAHTARLAR.some(x => x.re.test(t))
}

function ogrenimEslesme(tur: string) {
  for (const x of YUKSEK_OGRENIM_ANAHTARLAR) {
    if (x.re.test(tur)) return x
  }
  return null
}

function mezuniyetIsoFrom(o: OgrenimKayit): string | null {
  const raw = String(o.mezuniyet_tarihi ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  if (o.mezuniyet_yili && o.mezuniyet_yili > 1900) return `${o.mezuniyet_yili}-01-01`
  return null
}

function yuksekOgrenimBilgiFrom(o: OgrenimKayit): YuksekOgrenimBilgi | null {
  const tur = String(o.ogrenim_turu ?? '').trim()
  const es = ogrenimEslesme(tur)
  if (!es) return null
  const mez = mezuniyetIsoFrom(o)
  if (!mez) return null
  return {
    tur,
    mezuniyetIso: mez,
    mezuniyetGoster: isoToGgAaYyyy(mez),
    okulBolum: [o.okul_adi, o.bolum].filter(Boolean).join(' / ') || '—',
    dortYilVeUzeri: es.dortYil,
    seviyeOncelik: es.oncelik,
    seviyeEtiket: es.etiket,
  }
}

/** İlk yükseköğrenim (mezuniyet tarihine göre en erken). */
export function ilkYuksekOgrenim(kayitlar: OgrenimKayit[]): YuksekOgrenimBilgi | null {
  const adaylar: YuksekOgrenimBilgi[] = []
  for (const o of kayitlar) {
    const b = yuksekOgrenimBilgiFrom(o)
    if (b) adaylar.push(b)
  }
  if (!adaylar.length) return null
  adaylar.sort((a, b) => isoCmp(a.mezuniyetIso, b.mezuniyetIso))
  return adaylar[0]!
}

/** En yüksek öğrenim düzeyine göre 4 yıl+ mi (şart hesabı). */
export function enYuksekDortYilMi(kayitlar: OgrenimKayit[]): boolean {
  let maxOncelik = 0
  let dort = false
  for (const o of kayitlar) {
    const tur = String(o.ogrenim_turu ?? '').trim()
    const es = ogrenimEslesme(tur)
    if (es && es.oncelik > maxOncelik) {
      maxOncelik = es.oncelik
      dort = es.dortYil
    }
  }
  return maxOncelik === 0 ? false : dort
}

/** Lisans ve üzeri (4 yıl+ yükseköğrenim) mi? */
export function lisansVeUstuMu(kayitlar: OgrenimKayit[]): boolean {
  return enYuksekDortYilMi(kayitlar)
}

/** Hedef kadro satırlarında hangi öğrenim bandı gösterilsin. */
export type HedefOgrenimBand = 'dort_yil_az' | 'dort_yil_uzeri' | 'hepsi'

export function hedefOgrenimBandi(kayitlar: OgrenimKayit[]): HedefOgrenimBand {
  let maxOncelik = 0
  for (const o of kayitlar) {
    const es = ogrenimEslesme(String(o.ogrenim_turu ?? '').trim())
    if (es && es.oncelik > maxOncelik) maxOncelik = es.oncelik
  }
  if (maxOncelik >= 2) return 'dort_yil_uzeri'
  if (maxOncelik === 1) return 'dort_yil_az'
  return 'hepsi'
}

/**
 * İlk yükseköğrenime göre merdiven:
 * önlisans → Lisans → YL → Doktora; lisans → YL → Doktora; …
 */
export function mevcutOgrenimMerdiveni(kayitlar: OgrenimKayit[]): OgrenimMerdivenBasamak[] {
  const ilk = ilkYuksekOgrenim(kayitlar)
  if (!ilk) return []
  const baslangic = Math.max(1, Math.min(4, ilk.seviyeOncelik || 1))
  const bySeviye = new Map<number, YuksekOgrenimBilgi>()
  for (const o of kayitlar) {
    const b = yuksekOgrenimBilgiFrom(o)
    if (!b || b.seviyeOncelik < baslangic) continue
    const onceki = bySeviye.get(b.seviyeOncelik)
    if (!onceki || isoCmp(b.mezuniyetIso, onceki.mezuniyetIso) < 0) {
      bySeviye.set(b.seviyeOncelik, b)
    }
  }
  const basamaklar: OgrenimMerdivenBasamak[] = []
  for (let oncelik = baslangic; oncelik <= 4; oncelik++) {
    const kayit = bySeviye.get(oncelik)
    if (!kayit) continue
    basamaklar.push({
      etiket: MERDIVEN_ETIKET[oncelik] ?? String(oncelik),
      oncelik,
      kayit,
    })
  }
  return basamaklar
}

export function yagToGun(yil: number, ay: number, gun: number): number {
  return Math.max(0, Math.floor(yil) * YIL_GUN + Math.floor(ay) * AY_GUN + Math.floor(gun))
}

export function hedefKadroEtiket(h: HedefKadro): string {
  switch (h) {
    case 'ek_gostergeli_1':
      return '1. derece'
    case 'derece_1_2':
      return '1. ve 2. derece'
    case 'derece_3_4':
      return '3. ve 4. derece'
  }
}

export function gerekenHizmetGun(hedef: HedefKadro, dortYilVeUzeri: boolean): number {
  const baz =
    hedef === 'ek_gostergeli_1' ? 12 : hedef === 'derece_1_2' ? 10 : 8
  const yil = dortYilVeUzeri ? baz : baz + 2
  return yil * YIL_GUN
}

export function hizmetTuruAciklama(tur: HizmetTuru): string {
  return tur === 'ozel' ? '6 yıl sınırına tabi' : '6 yıl sınırına tabi değil'
}

export function degerlendirmeOraniMetni(tur: HizmetTuru): string {
  return tur === 'ozel' ? '3/4' : '4/4'
}

type Segment = { startOrd: number; endOrd: number; tur: HizmetTuru }

/**
 * Çakışan dönemlerde kamu önceliklidir; özel 3/4 oranı birleşik özel güne,
 * ardından toplam özel tavanı (2160) uygulanır.
 */
export function hesapla68B(opts: {
  donemler: HizmetDonemiGirdi[]
  ogrenimler: OgrenimKayit[]
  hedefKadro: HedefKadro
  askerlikBaslama?: string | null
  askerlikTerhis?: string | null
  referansTarihi?: string
}): HesapSonuc {
  const ref = (opts.referansTarihi ?? bugunIsoTr()).slice(0, 10)
  const yuksek = ilkYuksekOgrenim(opts.ogrenimler)
  const mezun = yuksek?.mezuniyetIso ?? null
  const dortYil = enYuksekDortYilMi(opts.ogrenimler) || Boolean(yuksek?.dortYilVeUzeri)

  const satirlarHam = [...opts.donemler].sort((a, b) => a.sira_no - b.sira_no)
  const satirMeta: SatirHesap[] = []
  const segments: Segment[] = []

  for (const d of satirlarHam) {
    const giris = d.ise_giris_tarihi.slice(0, 10)
    let cikis = (d.isten_cikis_tarihi || ref).slice(0, 10)
    if (isoCmp(cikis, giris) < 0) cikis = giris

    const elle = Boolean(d.elle_giris)
    const pgs =
      d.pgs_gun != null && Number.isFinite(Number(d.pgs_gun))
        ? Math.max(0, Math.floor(Number(d.pgs_gun)))
        : null

    let efektifGiris = giris
    let kirpildi = false
    // Elle girişte de mezuniyet öncesi süre sayılmaz (1A).
    if (mezun && isoCmp(efektifGiris, mezun) < 0) {
      efektifGiris = mezun
      kirpildi = true
    }

    const mezunSonrasiMax =
      isoCmp(efektifGiris, cikis) > 0 ? 0 : tarihFarki360Gun(efektifGiris, cikis)

    let hamSure: number
    if (elle && pgs != null) {
      // Yazılan PGS, mezuniyet sonrası üst sınırı aşamaz.
      hamSure = Math.min(pgs, mezunSonrasiMax)
    } else {
      hamSure = mezunSonrasiMax
    }
    const oran = d.hizmet_turu === 'ozel' ? OZEL_ORAN : 1

    satirMeta.push({
      sira_no: d.sira_no,
      hizmet_turu: d.hizmet_turu,
      ise_giris_tarihi: giris,
      isten_cikis_tarihi: d.isten_cikis_tarihi,
      iseGirisGoster: isoToGgAaYyyy(giris),
      istenCikisGoster: d.isten_cikis_tarihi ? isoToGgAaYyyy(cikis) : `${isoToGgAaYyyy(ref)} (devam)`,
      sureGun: hamSure,
      degerlendirmeOrani: degerlendirmeOraniMetni(d.hizmet_turu),
      degerlendirilecekGun: hamSure * oran,
      aciklama: (d.aciklama && String(d.aciklama).trim()) || hizmetTuruAciklama(d.hizmet_turu),
      mezuniyetOncesiKirpildi: Boolean(kirpildi && mezun && isoCmp(giris, mezun) < 0),
    })

    if (hamSure <= 0) continue
    if (elle && pgs != null) {
      const so = tarihToOrdinal360(efektifGiris)
      if (so != null) {
        segments.push({ startOrd: so, endOrd: so + hamSure - 1, tur: d.hizmet_turu })
      }
    } else {
      const so = tarihToOrdinal360(efektifGiris)
      const eo = tarihToOrdinal360(cikis)
      if (so != null && eo != null && eo >= so) {
        segments.push({ startOrd: so, endOrd: eo, tur: d.hizmet_turu })
      }
    }
  }

  let askerlikGun = 0
  const ab = String(opts.askerlikBaslama ?? '').slice(0, 10)
  const at = String(opts.askerlikTerhis ?? '').slice(0, 10)
  // Askerlik mezuniyete kırpılmaz (hizmet dönemlerinden bağımsız sayılır).
  // Terhis günü süreye dahil değil; [başlama, terhis) yarım açık aralık.
  if (/^\d{4}-\d{2}-\d{2}$/.test(ab) && /^\d{4}-\d{2}-\d{2}$/.test(at) && isoCmp(ab, at) < 0) {
    askerlikGun = tarihFarki360Gun(ab, at)
    const so = tarihToOrdinal360(ab)
    const eoEx = tarihToOrdinal360(at)
    if (so != null && eoEx != null && eoEx > so && askerlikGun > 0) {
      segments.push({ startOrd: so, endOrd: eoEx - 1, tur: 'kamu' })
    }
  }

  const points = new Set<number>()
  for (const s of segments) {
    points.add(s.startOrd)
    points.add(s.endOrd + 1)
  }
  const sorted = [...points].sort((a, b) => a - b)

  let kamuGun = 0
  let ozelHamGun = 0
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i]!
    const bEx = sorted[i + 1]!
    const gun = bEx - a
    if (gun <= 0) continue
    let hasKamu = false
    let hasOzel = false
    for (const s of segments) {
      if (s.startOrd < bEx && s.endOrd + 1 > a) {
        if (s.tur === 'kamu') hasKamu = true
        else hasOzel = true
      }
    }
    if (hasKamu) kamuGun += gun
    else if (hasOzel) ozelHamGun += gun
  }

  const ozelOranliHam = ozelHamGun * OZEL_ORAN
  const ozelTavanKesildi = ozelOranliHam > OZEL_TAVAN_GUN
  const ozelOranliGun = Math.min(ozelOranliHam, OZEL_TAVAN_GUN)
  const toplamGunKesirli = kamuGun + ozelOranliGun
  const yag = gunToYag(toplamGunKesirli)

  const gereken = gerekenHizmetGun(opts.hedefKadro, dortYil)
  const gerekenYag = gunToYag(gereken)
  const saglaniyor = toplamGunKesirli + 1e-9 >= gereken
  const eksik = Math.max(0, gereken - toplamGunKesirli)
  const eksikYag = gunToYag(eksik)

  const sart: SartSonuc = {
    hedefEtiket: hedefKadroEtiket(opts.hedefKadro),
    gerekenGun: gereken,
    gerekenEtiket: yagEtiket(gerekenYag.yil, gerekenYag.ay, gerekenYag.gun, gerekenYag.toplamGun),
    saglaniyor,
    mesaj: saglaniyor ? 'Hizmet süresi şartı sağlanıyor.' : 'Hizmet süresi şartı sağlanmıyor.',
    eksikEtiket: saglaniyor
      ? null
      : `Eksik hizmet süresi (${eksikYag.yil} yıl, ${eksikYag.ay} ay, ${eksikYag.gun} gün).`,
  }

  return {
    satirlar: satirMeta,
    kamuGun,
    ozelHamGun,
    ozelOranliGun,
    ozelTavanKesildi,
    askerlikGun,
    toplamGun: toplamGunKesirli,
    toplamYil: yag.yil,
    toplamAy: yag.ay,
    toplamGunKalan: yag.gun,
    toplamEtiket: yagEtiket(yag.yil, yag.ay, yag.gun, yag.toplamGun),
    yuksekOgrenim: yuksek,
    sart,
  }
}

/** Personel detay / calisan alanları için tam sayı bileşenler. */
export function hesapSonucToKadroAlanlari(h: HesapSonuc): {
  kadro_derece_suresi_yil: number
  kadro_derece_suresi_ay: number
  kadro_derece_suresi_gun: number
} {
  return {
    kadro_derece_suresi_yil: h.toplamYil,
    kadro_derece_suresi_ay: h.toplamAy,
    kadro_derece_suresi_gun: h.toplamGunKalan,
  }
}
