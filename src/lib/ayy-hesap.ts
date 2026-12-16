import { kayitKapatEsigiSonrasiMi, type AyyOncekiDonemEsik } from '@/lib/ayy-kayit-esik'

/**
 * AYY (Aylık Yemek Yeni) Hesap Motoru
 *
 * GAS AylikYemekYeni.gs kaynak alınarak TypeScript'e taşındı.
 * Temel sütunlar:
 *  OD  – Önceki dönemden devreden
 *  IZ  – Bu dönemde düşülen izin günü
 *  YG  – Yemekli gün sayısı (dönemin çalışma günü; zabıta için 30)
 *  K   – Alacağı yemek: zabıta dışı YG−IZ; zabıta 30−IZ'den türetilir (kalan ≥24 → K=24, 0<kalan<24 → K=kalan)
 *  SD  – Sonraki döneme devreden (takvim taşması + zabıtada IZ>30 ise YG aşımı)
 */

export type AyyDonemTuru = 'normal' | 'fark'

/** Normal dönemde zabıta YG=30 ve özel K/SD kuralları; fark döneminde memur ile aynı YG/K. */
function ayyZabitaOzelKural(donemTuru: AyyDonemTuru): boolean {
  return donemTuru === 'normal'
}

function yemekliGunSayisi(isZabita: boolean, donemAktifGun: number, donemTuru: AyyDonemTuru): number {
  return isZabita && ayyZabitaOzelKural(donemTuru) ? 30 : donemAktifGun
}

/**
 * Yarı zamanlı YG_eff = ⌈örtüşen_gün/2⌉ kuralı bu tarihten itibaren (Ekim 2026 dönemi+).
 * Intrada «Ekim» dönemi 15 Eylül’de başlar (ör. 2026-09-15 … 2026-10-14); eşik dönem başıdır.
 * Açık/kapalı ayrımı yok.
 */
export const AYY_YARI_ZAMANLI_YG_EFF_BASLANGIC = '2026-09-15'

export function ayyYariZamanliYgEffAktif(donemBas: string): boolean {
  return String(donemBas ?? '').slice(0, 10) >= AYY_YARI_ZAMANLI_YG_EFF_BASLANGIC
}

/** Yarı zamanlı yemekli gün: yarım gün yukarı (21 → 11, 22 → 11). */
export function ayyYariZamanliYgEff(yzGun: number): number {
  if (!Number.isFinite(yzGun) || yzGun <= 0) return 0
  return Math.ceil(yzGun / 2)
}

export type Kategori = 'Takipteki İzinler' | 'Dönemdeki İzinler' | 'Askıdaki İzinler'

export interface AyyIzinRow {
  sira_no:   string
  sicil_no:  string
  ad_soyad:  string
  tur:       string
  /** Ayrılış tarihi = iznin başlangıç tarihi (işten ayrıldığı gün) */
  ayrilis:   string | null
  /** Başlama tarihi = işe dönüş tarihi (son izin günü + 1) */
  baslama:   string | null
  gun:       number
  isZabita:  boolean
  unvan:     string
  /** `izin_hareketleri.kayit_tarihi` — arada kalan / kapatma eşiği için */
  kayit_tarihi?: string | null
}

/** Hesaplanan dönemin bir önceki AYY dönemi (arada kalan izin kuralı). */
export type AyyOncekiDonemKosulu = AyyOncekiDonemEsik

export interface AyyHesapSatir {
  sira_no:    string
  sicil_no:   string
  ad_soyad:   string
  unvan:      string
  tur:        string
  isZabita:   boolean
  OD:         number
  IZ:         number
  hamIzin:    number
  YG:         number
  K:          number
  SD:         number
  kategori:   Kategori
  /** OD'nin kaynağı önceki dönem YG aşımıysa true (yeni Zabıta SD taşma kuralı devrede) */
  odYGAsimi:  boolean
  /** İzin başlangıcı veya görev başlangıcı. Kesilen izin dökümünde gösterilir. */
  kaynakBas?: string | null
  /** İşe dönüş veya görev bitişi. */
  kaynakDonus?: string | null
  /** Dönem başlamadan önceki, kapalı döneme girememiş gün. Sonraki döneme eklenir, kesilen izne yazılmaz. */
  kacakGun?: number
}

export interface AyyPersonelOzet {
  sira_no_seq: number
  sicil_no:    string
  ad_soyad:    string
  unvan:       string
  isZabita:    boolean
  OD:          number
  IZ:          number
  hamIzin:     number
  YG:          number
  K:           number
  SD:          number
}

export interface AyyHesapSonucu {
  satirlar:     AyyHesapSatir[]
  personeller:  AyyPersonelOzet[]
  takipteki:    AyyPersonelOzet[]
  donemdeki:    AyyPersonelOzet[]
  askidaki:     AyyPersonelOzet[]
  donemAktifGun: number
}

/**
 * Önceki dönemde zabıta personelinin toplam IZ > YG olması durumunda
 * taşan gün sayısı ve kişi bilgisi. ayy-donem-havuz.ts tarafından hesaplanır.
 */
export interface PrevPersonelIzOverflowInfo {
  /** IZ > YG farkı; satır-bazlı SD ile örtüşmeyen kısmı temsil eder */
  overflow: number
  ad_soyad: string
  unvan: string
}

/**
 * Statü bazlı AYY personel (aylıksız izin / yarı zamanlı / geçici görev yemek hakkı hayır).
 * ayy-donem-havuz.ts tarafından calisan tablosundan yüklenir.
 */
export interface AyyStatuBazliPersonel {
  sicil_no:                string
  ad_soyad:                string
  unvan:                   string
  isZabita:                boolean
  gorev_turu:              string  // 'Aylıksız İzin' | 'Yarı Zamanlı' | 'Geçici Görevlendirme'
  gorev_turu_tarihi:       string | null
  gorev_turu_bitis_tarihi: string | null
  gorev_turu_yemek_hakki:  boolean | null  // null=bilinmiyor; false=hayır (GGYK tetikler)
}

// ─── Yardımcı Tarih Fonksiyonları ─────────────────────────────────────────────

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null
  const d = new Date(s)
  return isNaN(d.getTime()) ? null : d
}

/** İzin son günü = baslama - 1 gün */
function izinSonGun(baslama: string | null): Date | null {
  const b = parseDate(baslama)
  if (!b) return null
  const son = new Date(b)
  son.setDate(son.getDate() - 1)
  return son
}

interface TatilRange { basMs: number; bitMs: number; isMehil: boolean }

function buildTatilRanges(
  tatiller: { tatil_adi: string; tatil_turu: string | null; tatil_yapisi?: 'Yıllık Tatil' | 'Sabit Tatil' | null; tatil_baslangici: string; tatil_bitisi: string; durum: boolean }[],
  hedefYil: number
): TatilRange[] {
  return tatiller
    .filter(t => t.durum)
    .map(t => {
      const basSrc = parseDate(t.tatil_baslangici)
      const bitSrc = parseDate(t.tatil_bitisi)
      if (!basSrc || !bitSrc) return null
      const yapisi = t.tatil_yapisi ?? (t.tatil_turu ?? '').toLowerCase().includes('dini') ? 'Yıllık Tatil' : 'Sabit Tatil'
      const bas = yapisi === 'Sabit Tatil' ? new Date(hedefYil, basSrc.getMonth(), basSrc.getDate()) : basSrc
      const bit = yapisi === 'Sabit Tatil' ? new Date(hedefYil, bitSrc.getMonth(), bitSrc.getDate()) : bitSrc
      if (!bas || !bit) return null
      const isMehil = t.tatil_adi.toLowerCase().includes('mehil') || (t.tatil_turu ?? '').toLowerCase().includes('mehil')
      return {
        basMs:    startOfDay(bas),
        bitMs:    new Date(bit.getFullYear(), bit.getMonth(), bit.getDate(), 23, 59, 59, 999).getTime(),
        isMehil,
      }
    })
    .filter((x): x is TatilRange => x !== null)
}

function isTatil(ms: number, ranges: TatilRange[], excludeMehil: boolean): boolean {
  for (const r of ranges) {
    if (ms >= r.basMs && ms <= r.bitMs) {
      if (excludeMehil && r.isMehil) continue // mehil = çalışma günü (yemek hesabında)
      return true
    }
  }
  return false
}

/** Hafta içi + tatil dışı gün sayısı. excludeMehil=true → mehil çalışma günü (YG için); false → mehil tatil (izin kesintisi için) */
function calismaGunSayisi(start: Date, end: Date, tatiller: TatilRange[], excludeMehil = true): number {
  const sMs = startOfDay(start)
  const eMs = startOfDay(end)
  if (eMs < sMs) return 0
  let count = 0
  const cur = new Date(sMs)
  while (cur.getTime() <= eMs) {
    const day = cur.getDay()
    const ms  = cur.getTime()
    if (day !== 0 && day !== 6 && !isTatil(ms, tatiller, excludeMehil)) count++
    cur.setDate(cur.getDate() + 1)
  }
  return count
}

/** Takvim günü sayısı (dahil) */
function takvimGunSayisi(start: Date, end: Date): number {
  const sMs = startOfDay(start)
  const eMs = startOfDay(end)
  if (eMs < sMs) return 0
  return Math.floor((eMs - sMs) / 86_400_000) + 1
}

function isMehilIzin(tur: string | null | undefined): boolean {
  return String(tur ?? '').toLowerCase().includes('mehil')
}

/** Kesinti günü: zabıta ve mehil izinlerde takvim; diğerlerinde çalışma günü. */
function izinKesintiGunSayisi(iv: AyyIzinRow, start: Date, end: Date, tatiller: TatilRange[]): number {
  if (iv.isZabita || isMehilIzin(iv.tur)) return takvimGunSayisi(start, end)
  return calismaGunSayisi(start, end, tatiller, false)
}

/**
 * Kapanıştan sonra kaydedilen ve yeni dönemden önce başlayan iznin,
 * dönem başlangıcından önceki günleri. Kesilen izne yazılmaz; sonraki döneme eklenir.
 * Dönemden önce biten izin (arada kalan) ve bu dönemde biten izin (d ihtimali) burada sayılmaz.
 */
function donemOncesiKacakGun(
  iv: AyyIzinRow,
  donemBasMs: number,
  onceki: AyyOncekiDonemKosulu | undefined,
  tatiller: TatilRange[],
): number {
  if (!onceki || !iv.kayit_tarihi || !iv.ayrilis) return 0
  if (!kayitKapatEsigiSonrasiMi(iv.kayit_tarihi, onceki)) return 0
  const ayrilis = parseDate(iv.ayrilis)
  const sonGun = izinSonGun(iv.baslama)
  if (!ayrilis || !sonGun) return 0
  const startMs = startOfDay(ayrilis)
  const sonMs = startOfDay(sonGun)
  if (startMs >= donemBasMs || sonMs < donemBasMs) return 0
  const kayipBit = new Date(donemBasMs - 86_400_000)
  if (startOfDay(ayrilis) > startOfDay(kayipBit)) return 0
  return izinKesintiGunSayisi(iv, ayrilis, kayipBit, tatiller)
}

/** İzin için dönem aralığıyla örtüşen gün sayısı.
 * Zabıta + mehil izin: takvim günü. Diğer: hafta sonu + tatil (mehil dahil) hariç çalışma günü. */
function izinAralikGunSayisi(iv: AyyIzinRow, aralikBas: Date, aralikBit: Date, tatiller: TatilRange[]): number {
  const ayrilis = parseDate(iv.ayrilis)
  const sonGun  = izinSonGun(iv.baslama)
  if (!ayrilis || !sonGun) return 0

  const sBas = Math.max(startOfDay(ayrilis), startOfDay(aralikBas))
  const sBit = Math.min(startOfDay(sonGun),  startOfDay(aralikBit))
  if (sBit < sBas) return 0

  const s = new Date(sBas)
  const e = new Date(sBit)
  return izinKesintiGunSayisi(iv, s, e, tatiller)
}

/**
 * Zabıta yemek alacağı (base baz alınır):
 * net = base - iz; net>=24 → K=24; 0<net<24 → K=net; net<=0 → K=0.
 * Standart: base=30. GG hayır: base = 30 - gg_gun.
 */
function zabitaYemekAlacagiFromBase(base: number, iz: number): number {
  const net = base - iz
  if (net >= 24) return 24
  if (net > 0) return net
  return 0
}

/** Zabıta yemek alacağı (standart, base=30). */
function zabitaYemekAlacagi(iz: number): number {
  return zabitaYemekAlacagiFromBase(30, iz)
}

/** Statü bazlı bir personelin dönemle örtüşen gün sayısı (normal → çalışma, zabıta → takvim). */
function statuOverlapGun(
  sp: AyyStatuBazliPersonel,
  basMs: number,
  bitMs: number,
  bas: Date,
  bit: Date,
  tatilRanges: TatilRange[],
): number {
  const spBas = parseDate(sp.gorev_turu_tarihi) ?? bas
  const spBit = parseDate(sp.gorev_turu_bitis_tarihi) ?? bit

  const overlapBasMs = Math.max(startOfDay(spBas), basMs)
  const overlapBitMs = Math.min(startOfDay(spBit), bitMs)
  if (overlapBitMs < overlapBasMs) return 0

  const oB = new Date(overlapBasMs)
  const oE = new Date(overlapBitMs)
  return sp.isZabita
    ? takvimGunSayisi(oB, oE)
    : calismaGunSayisi(oB, oE, tatilRanges, false)
}

// ─── Personel Özet Birleştirme ────────────────────────────────────────────────

function satirlariPersoneldeTopla(
  satirlar: AyyHesapSatir[],
  donemTuru: AyyDonemTuru,
): AyyPersonelOzet[] {
  const map = new Map<string, Omit<AyyPersonelOzet, 'sira_no_seq'> & { gelecekSD: number; toplamK: number; mehilVar: boolean; odYGAsimiTopla: number; kacakTopla: number }>()

  for (const s of satirlar) {
    const mevcut = map.get(s.sicil_no)
    if (!mevcut) {
      map.set(s.sicil_no, {
        sicil_no: s.sicil_no,
        ad_soyad: s.ad_soyad,
        unvan:    s.unvan,
        isZabita: s.isZabita,
        OD:       s.OD,
        IZ:       s.IZ,
        hamIzin:  s.hamIzin ?? 0,
        YG:       s.YG,
        K:        0,
        SD:       0,
        gelecekSD:      s.SD,
        toplamK:        s.K,
        mehilVar:       isMehilIzin(s.tur),
        odYGAsimiTopla: s.odYGAsimi ? s.OD : 0,
        kacakTopla:     s.kacakGun ?? 0,
      })
    } else {
      mevcut.OD += s.OD
      mevcut.IZ += s.IZ
      mevcut.hamIzin += s.hamIzin ?? 0
      mevcut.gelecekSD += s.SD
      mevcut.toplamK += s.K
      mevcut.mehilVar = mevcut.mehilVar || isMehilIzin(s.tur)
      mevcut.odYGAsimiTopla += s.odYGAsimi ? s.OD : 0
      mevcut.kacakTopla += s.kacakGun ?? 0
    }
  }

  const arr: AyyPersonelOzet[] = []
  let seq = 1
  for (const p of map.values()) {
    const ham = Math.max(0, (p.YG || 0) - (p.IZ || 0))
    // Özette K hesabı:
    // - Mehil: satır toplamı (mehil kendi K'sını kendin hesaplar)
    // - Zabıta + YG aşımı OD: yeni kural → max(0, 24 − odYGAsimiTopla − IZ)
    // - Zabıta normal: eski kural → zabitaYemekAlacagi(IZ)
    // - Normal personel: YG − IZ
    let K: number
    if (p.mehilVar) {
      K = Math.max(0, p.toplamK || 0)
    } else if (p.isZabita && ayyZabitaOzelKural(donemTuru) && p.odYGAsimiTopla > 0) {
      K = Math.max(0, 24 - p.odYGAsimiTopla - (p.IZ || 0))
    } else if (p.isZabita && ayyZabitaOzelKural(donemTuru)) {
      K = zabitaYemekAlacagi(p.IZ || 0)
    } else {
      K = ham
    }
    const asim = Math.max(0, (p.IZ || 0) - (p.YG || 0))
    // Kaçan gün zaten sonraki döneme yazıldı. Kesilen iznin tavandan taşan 1 günü ikinci kez eklenmez.
    const SD = (p.kacakTopla || 0) > 0 ? (p.gelecekSD || 0) : (p.gelecekSD || 0) + asim
    arr.push({ sira_no_seq: seq++, sicil_no: p.sicil_no, ad_soyad: p.ad_soyad, unvan: p.unvan, isZabita: p.isZabita, OD: p.OD, IZ: p.IZ, hamIzin: p.hamIzin ?? 0, YG: p.YG, K, SD })
  }

  // Sicil no'ya göre sırala
  arr.sort((a, b) => {
    const na = parseInt(a.sicil_no) || 0
    const nb = parseInt(b.sicil_no) || 0
    if (na !== nb) return na - nb
    return a.sicil_no.localeCompare(b.sicil_no)
  })
  arr.forEach((p, i) => { p.sira_no_seq = i + 1 })
  return arr
}

// ─── Ana Hesap Motoru ─────────────────────────────────────────────────────────

export interface AyyHesapParams {
  donemBas:    string
  donemBit:    string
  izinler:     AyyIzinRow[]
  tatiller:    { tatil_adi: string; tatil_turu: string | null; tatil_baslangici: string; tatil_bitisi: string; durum: boolean }[]
  /** Önceki dönem sonucundan gelen sira_no → SD map */
  odBySiraNo?: Record<string, number>
  /**
   * Önceki dönem hesabındaki sira_no → IZ map.
   * Zabıta SD taşma kuralı tespiti için kullanılır:
   * prevIZ >= YG (30) ise OD "YG aşımı"ndan kaynaklanıyordur → yeni kural devreye girer.
   */
  prevIzBySiraNo?: Record<string, number>
  /** Bu dönemin takvimsel önceki AYY dönemi; gecikmiş kayıt + takvimde önceki dönemde kalan izinler için */
  oncekiDonem?: AyyOncekiDonemKosulu
  /**
   * Statü bazlı personel (aylıksız izin / yarı zamanlı / geçici görev yemek hakkı hayır).
   * İzin hareketlerinden bağımsız olarak AYY hesabını etkileyen calisan kayıtları.
   */
  statuBazliPersonel?: AyyStatuBazliPersonel[]
  /**
   * Önceki dönemde zabıta personelinin toplam IZ > YG olması durumunda
   * satır-bazlı SD ile örtüşmeyen taşma günleri (sicil_no → bilgi).
   * Mevcut dönemde bu günler K'dan düşülür: K = max(0, 24 − overflow − IZ).
   * Mevcut dönemde hiç izni olmayan personel için de yeni bir özet satırı oluşturulur.
   */
  prevPersonelIzOverflowBySicilNo?: Record<string, PrevPersonelIzOverflowInfo>
  /** Fark döneminde zabıta YG/K memur ile aynı hesaplanır; varsayılan normal. */
  donemTuru?: AyyDonemTuru
  /**
   * Yalnızca YG_eff eşiği öncesi dönemlerde anlamlı.
   * Açık dönem: yz_gun / 2 (küsürat); kapalı: ceil(yz_gun / 2).
   * Ekim 2026+ (baslangic ≥ 2026-09-15) için YG_eff kuralı geçerlidir; bu bayrak yok sayılır.
   */
  yariZamanliKusurat?: boolean
  /**
   * Önceki dönemde yarı zamanlı YG_eff aşımı (IZ − YG): sicil → gün.
   * İzin satırı SD / havuz B kaçırsa bile «Önceki Dönemden» (OD) olarak taşınır.
   */
  prevYariZamanliOdBySicilNo?: Record<string, number>
}

export function ayyHesapla(params: AyyHesapParams): AyyHesapSonucu {
  const {
    donemBas,
    donemBit,
    izinler,
    tatiller,
    odBySiraNo = {},
    prevIzBySiraNo = {},
    oncekiDonem,
    statuBazliPersonel = [],
    prevPersonelIzOverflowBySicilNo = {},
    donemTuru = 'normal',
    yariZamanliKusurat = false,
    prevYariZamanliOdBySicilNo = {},
  } = params

  const bas = parseDate(donemBas)!
  const bit = parseDate(donemBit)!
  const hedefYil = bas.getFullYear()
  const basMs = startOfDay(bas)
  const bitMs = startOfDay(bit)

  const tatilRanges = buildTatilRanges(tatiller, hedefYil)

  // Dönem aktif gün sayısı (mehil hariç tutularak yemek hesabı)
  const donemAktifGun = calismaGunSayisi(bas, bit, tatilRanges, true)

  const satirlar: AyyHesapSatir[] = []
  const odYazildi = new Set<string>()

  for (const iv of izinler) {
    const ayrilis  = parseDate(iv.ayrilis)
    const sonGun   = izinSonGun(iv.baslama)
    if (!ayrilis) continue

    const startMs   = startOfDay(ayrilis)
    const sonGunMs  = sonGun ? startOfDay(sonGun) : null

    // Kategori belirleme
    const kategori: Kategori =
      startMs > bitMs ? 'Askıdaki İzinler'
      : (startMs >= basMs && startMs <= bitMs) ? 'Dönemdeki İzinler'
      : 'Takipteki İzinler'

    const yemekliGun = yemekliGunSayisi(iv.isZabita, donemAktifGun, donemTuru)

    // Mevcut dönem gün sayısı
    const mevcutDonemGun = izinAralikGunSayisi(iv, bas, bit, tatilRanges)

    // Sonraki dönem gün sayısı (izin bitis tarihi dönem dışına taşıyorsa)
    // Not: sonrakiBas, izin başlangıç tarihiyle kırpılır; aksi takdirde "Askıdaki" kayıtlarda
    // (ayrilis > bitMs) sonraki dönem günü dönem bitişinden itibaren sayılır ve yanlış SD/OD üretir.
    let sonrakiDonemGun = 0
    if (sonGunMs !== null && sonGunMs > bitMs) {
      const rawSonrakiBas = bitMs + 86_400_000
      const sonrakiBas = new Date(Math.max(rawSonrakiBas, startMs))
      const sonrakiBit = new Date(sonGunMs)
      if (sonrakiBas.getTime() <= sonrakiBit.getTime()) {
        sonrakiDonemGun = izinKesintiGunSayisi(iv, sonrakiBas, sonrakiBit, tatilRanges)
      }
    }

    const od = odYazildi.has(iv.sira_no) ? 0 : (odBySiraNo[iv.sira_no] ?? 0)
    const tamDonemIci = startMs >= basMs && sonGunMs !== null && sonGunMs <= bitMs
    const tasinanFazla = tamDonemIci ? 0 : Math.max(0, od - (mevcutDonemGun + sonrakiDonemGun))

    let iz = mevcutDonemGun + tasinanFazla
    let sd = sonrakiDonemGun

    // "d ihtimali" — OD yokken dönem öncesi başlayıp bu dönemde biten izin:
    // tüm iznin süresi bu dönemde kesilir
    const dIhtimali = od <= 0 && startMs > 0 && startMs < basMs && sonGunMs !== null && sonGunMs >= basMs && sonGunMs <= bitMs
    if (dIhtimali) {
      const tBas = new Date(startMs)
      const tBit = new Date(sonGunMs)
      iz = izinKesintiGunSayisi(iv, tBas, tBit, tatilRanges)
      sd = 0
    }

    // Arada kalan: önceki dönem kapatıldıktan sonra kaydedilmiş; izin takvim olarak aktif dönemin
    // başlangıcından önce başlayıp bitiyor (yeni dönemle örtüşmüz) → IZ tam süre; kesinti zabıta/normal
    // (isZabita) izin süresine göre takvim veya çalışma günü ile hesaplanır (d ile aynı türetim).
    if (!dIhtimali && od <= 0 && oncekiDonem && iv.kayit_tarihi && sonGunMs !== null) {
      if (
        kayitKapatEsigiSonrasiMi(iv.kayit_tarihi, oncekiDonem) &&
        startMs < basMs &&
        sonGunMs < basMs
      ) {
        const tBas = new Date(startMs)
        const tBit = new Date(sonGunMs)
        iz = izinKesintiGunSayisi(iv, tBas, tBit, tatilRanges)
        sd = 0
      }
    }

    // Dönemden önce başlayıp dönemin içine taşan izin: kapalı döneme girememiş günler
    // kesilen izne eklenmez, sonraki döneme yazılır.
    let kacakGun = 0
    if (!dIhtimali && !isMehilIzin(iv.tur) && od <= 0 && sonGunMs !== null && sonGunMs >= basMs) {
      kacakGun = donemOncesiKacakGun(iv, basMs, oncekiDonem, tatilRanges)
      sd += kacakGun
    }

    // Sıfır yüklü satırlar: askıdaki → atla; diğerleri → izin gün sayısını fallback olarak kullan
    // Fallback: Zabıta için takvim günü, diğerleri için çalışma günü (hafta sonu/tatil hariç)
    const sifirYuklu = iz <= 0 && sd <= 0 && od <= 0
    if (sifirYuklu && kategori === 'Askıdaki İzinler') continue
    if (sifirYuklu && (kategori === 'Takipteki İzinler' || kategori === 'Dönemdeki İzinler')) {
      const hesaplananIzin = sonGun
        ? izinKesintiGunSayisi(iv, ayrilis, sonGun, tatilRanges)
        : Math.max(0, iv.gun)
      iz = Math.min(hesaplananIzin, yemekliGun)
    }

    // Zabıta SD taşma kuralı tespiti:
    // Önceki dönemde bu iznin IZ değeri YG (30)'a ulaştıysa SD "YG aşımı"ndan kaynaklanır.
    const prevIz = prevIzBySiraNo[iv.sira_no] ?? 0
    const oncekiBas = oncekiDonem ? parseDate(oncekiDonem.baslangic_tarihi) : null
    const oncekiOncesiGun = oncekiBas && startMs < startOfDay(oncekiBas)
      ? izinKesintiGunSayisi(iv, ayrilis, new Date(startOfDay(oncekiBas) - 86_400_000), tatilRanges)
      : 0
    // Kaçan gün bu dönemin kesilen iznine taşınan fazlanın içindedir. Aynı blok 24’ten ikinci kez düşülmez.
    const kacakTasindi = tasinanFazla > 0 && oncekiOncesiGun > 0 && tasinanFazla >= oncekiOncesiGun
    const odIsYGAsimi = iv.isZabita && ayyZabitaOzelKural(donemTuru) && od > 0 && prevIz >= yemekliGun && !kacakTasindi

    let K: number
    if (isMehilIzin(iv.tur)) {
      const donus = parseDate(iv.baslama)
      if (!donus) {
        K = 0
      } else {
        const calisBasMs = Math.max(startOfDay(donus), basMs)
        if (calisBasMs > bitMs) {
          K = 0
        } else {
          const calisBas = new Date(calisBasMs)
          K = iv.isZabita
            ? takvimGunSayisi(calisBas, bit)
            : calismaGunSayisi(calisBas, bit, tatilRanges, true)
        }
      }
      // Mehil izininde kesinti dönem kalan gün üzerinden kurulur.
      iz = Math.max(0, yemekliGun - K)
      if (sonGunMs !== null && sonGunMs > bitMs) {
        sd = takvimGunSayisi(new Date(bitMs + 86_400_000), new Date(sonGunMs))
      }
    } else if (odIsYGAsimi) {
      // Yeni kural: OD önceki dönem YG aşımından geliyorsa hem OD hem IZ 24'ten düşülür.
      K = Math.max(0, 24 - od - iz)
    } else {
      // Zabıta K: sadece bu dönemdeki kesilen gün (iz) baz alınır.
      // iv.gun sonraki döneme taşan (SD) kısmı da içerdiğinden baz olarak kullanılmaz.
      K = iv.isZabita && ayyZabitaOzelKural(donemTuru)
        ? zabitaYemekAlacagi(iz)
        : Math.max(0, yemekliGun - iz)
    }

    satirlar.push({ sira_no: iv.sira_no, sicil_no: iv.sicil_no, ad_soyad: iv.ad_soyad, unvan: iv.unvan, tur: iv.tur, isZabita: iv.isZabita, OD: od, IZ: iz, hamIzin: iv.gun, YG: yemekliGun, K, SD: sd, kategori, odYGAsimi: odIsYGAsimi, kaynakBas: iv.ayrilis, kaynakDonus: iv.baslama, kacakGun })
    odYazildi.add(iv.sira_no)
  }

  // ─── Statü Bazlı Sentetik Satırlar ──────────────────────────────────────────

  // 2a: Aylıksız İzin — calisan.gorev_turu = 'Aylıksız İzin'
  // İzin hareketleri kaydı yoktur; dönemle örtüşen çalışma/takvim günü = IZ.
  for (const sp of statuBazliPersonel) {
    if (sp.gorev_turu !== 'Aylıksız İzin') continue
    const yg = yemekliGunSayisi(sp.isZabita, donemAktifGun, donemTuru)
    const overlapGun = statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges)
    if (overlapGun <= 0) continue
    const iz = Math.min(overlapGun, yg)
    const k  = sp.isZabita && ayyZabitaOzelKural(donemTuru)
      ? zabitaYemekAlacagi(iz)
      : Math.max(0, yg - iz)
    satirlar.push({
      sira_no:   `SYN_AIZ_${sp.sicil_no}_${sp.gorev_turu_tarihi ?? 'x'}_${sp.gorev_turu_bitis_tarihi ?? 'y'}`,
      sicil_no:  sp.sicil_no,
      ad_soyad:  sp.ad_soyad,
      unvan:     sp.unvan,
      tur:       'Aylıksız İzin',
      isZabita:  sp.isZabita,
      OD: 0, IZ: iz, hamIzin: iz, YG: yg, K: k, SD: 0,
      kategori:  'Dönemdeki İzinler',
      odYGAsimi: false,
      kaynakBas: sp.gorev_turu_tarihi,
      kaynakDonus: sp.gorev_turu_bitis_tarihi,
    })
  }

  // 2b: Yarı Zamanlı
  // Ekim 2026+: YG_eff = ⌈örtüşen_gün/2⌉; izin bu kapasiteye yazılır; aşan SD (OD zinciri).
  // Öncesi: sentetik base_IZ = örtüşen/2 (açıkta küsürat, kapalıda ceil); K = YG − total_IZ.
  const yzYgEffAktif = ayyYariZamanliYgEffAktif(donemBas)
  const yzYgEffBySicil = new Map<string, number>()

  if (yzYgEffAktif) {
    for (const sp of statuBazliPersonel) {
      if (sp.gorev_turu !== 'Yarı Zamanlı') continue
      const yzGun = statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges)
      const ygEff = ayyYariZamanliYgEff(yzGun)
      if (ygEff <= 0) continue
      const sicil = sp.sicil_no.trim()
      yzYgEffBySicil.set(sicil, ygEff)

      for (const s of satirlar) {
        if (s.sicil_no.trim() !== sicil) continue
        s.YG = ygEff
        if (isMehilIzin(s.tur)) continue
        if (s.isZabita && ayyZabitaOzelKural(donemTuru)) {
          if (s.odYGAsimi) s.K = Math.max(0, 24 - s.OD - s.IZ)
          else s.K = zabitaYemekAlacagi(s.IZ)
        } else {
          s.K = Math.max(0, ygEff - s.IZ)
        }
      }

      const varMi = satirlar.some(s => s.sicil_no.trim() === sicil)
      if (!varMi) {
        satirlar.push({
          sira_no:   `SYN_YZM_${sp.sicil_no}`,
          sicil_no:  sp.sicil_no,
          ad_soyad:  sp.ad_soyad,
          unvan:     sp.unvan,
          tur:       'Yarı Zamanlı',
          isZabita:  sp.isZabita,
          OD: 0, IZ: 0, hamIzin: 0, YG: ygEff, K: ygEff, SD: 0,
          kategori:  'Dönemdeki İzinler',
          odYGAsimi: false,
          kaynakBas: sp.gorev_turu_tarihi,
          kaynakDonus: sp.gorev_turu_bitis_tarihi,
        })
      }
    }
  } else {
    for (const sp of statuBazliPersonel) {
      if (sp.gorev_turu !== 'Yarı Zamanlı') continue
      const yg = yemekliGunSayisi(sp.isZabita, donemAktifGun, donemTuru)
      const yzGun = statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges)
      const baseIz = yariZamanliKusurat ? yzGun / 2 : Math.ceil(yzGun / 2)
      if (baseIz <= 0) continue
      satirlar.push({
        sira_no:   `SYN_YZM_${sp.sicil_no}`,
        sicil_no:  sp.sicil_no,
        ad_soyad:  sp.ad_soyad,
        unvan:     sp.unvan,
        tur:       'Yarı Zamanlı (Baz)',
        isZabita:  sp.isZabita,
        OD: 0, IZ: baseIz, hamIzin: 0, YG: yg, K: 0, SD: 0,
        kategori:  'Dönemdeki İzinler',
        odYGAsimi: false,
        kaynakBas: sp.gorev_turu_tarihi,
        kaynakDonus: sp.gorev_turu_bitis_tarihi,
      })
    }
  }

  // 2c: Geçici Görevlendirme yemek hakkı Hayır — aşağıda ayrı post-işlem (personeller üzerinde)

  let personeller  = satirlariPersoneldeTopla(satirlar, donemTuru)

  // 2c post-işlem: Geçici Görev yemek hakkı Hayır → K azaltma
  // Personel izin hareketlerine göre SATIRLAR'da yer alıyorsa K'sı düzeltilir;
  // hiç izni yoksa (listeye girmemiş) yine de eklenir.
  const geciciHayirSiciller = new Map<string, AyyStatuBazliPersonel>()
  for (const sp of statuBazliPersonel) {
    if (sp.gorev_turu === 'Geçici Görevlendirme' && sp.gorev_turu_yemek_hakki === false) {
      geciciHayirSiciller.set(sp.sicil_no.trim(), sp)
    }
  }

  if (geciciHayirSiciller.size > 0) {
    const yeniPersoneller: AyyPersonelOzet[] = []
    const islenenSiciller = new Set<string>()

    for (const p of personeller) {
      const sp = geciciHayirSiciller.get(p.sicil_no.trim())
      if (!sp) {
        yeniPersoneller.push(p)
        continue
      }
      islenenSiciller.add(p.sicil_no.trim())
      const ggGun = statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges)
      const effectiveYG = Math.max(0, p.YG - ggGun)
      // IZ = görevlendirme günleri + izin hareketi kesintileri (ikisi birlikte görüntülenir)
      const totalIZ = p.IZ + ggGun
      const newK = sp.isZabita && ayyZabitaOzelKural(donemTuru)
        ? zabitaYemekAlacagiFromBase(effectiveYG, p.IZ)
        : Math.max(0, effectiveYG - p.IZ)
      yeniPersoneller.push({ ...p, IZ: totalIZ, hamIzin: 0, K: Math.max(0, newK) })
    }

    // İzin hareketi olmayan Geçici Görev hayır personeli de ekle
    for (const [sicil, sp] of geciciHayirSiciller) {
      if (islenenSiciller.has(sicil)) continue
      const ggGun = statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges)
      if (ggGun <= 0) continue
      const yg = yemekliGunSayisi(sp.isZabita, donemAktifGun, donemTuru)
      const effectiveYG = Math.max(0, yg - ggGun)
      const newK = sp.isZabita && ayyZabitaOzelKural(donemTuru)
        ? zabitaYemekAlacagiFromBase(effectiveYG, 0)
        : effectiveYG
      yeniPersoneller.push({
        sira_no_seq: 0,
        sicil_no: sp.sicil_no,
        ad_soyad: sp.ad_soyad,
        unvan: sp.unvan,
        isZabita: sp.isZabita,
        OD: 0, IZ: ggGun, hamIzin: 0, YG: yg,
        K: Math.max(0, newK),
        SD: 0,
      })
    }

    yeniPersoneller.sort((a, b) => {
      const na = parseInt(a.sicil_no) || 0
      const nb = parseInt(b.sicil_no) || 0
      if (na !== nb) return na - nb
      return a.sicil_no.localeCompare(b.sicil_no)
    })
    yeniPersoneller.forEach((p, i) => { p.sira_no_seq = i + 1 })
    personeller = yeniPersoneller
  }

  // ─── Personel-bazlı IZ Taşma OD (Faz 2) ─────────────────────────────────────
  // Zabıta personelinin önceki dönemde toplam IZ > YG olması durumunda
  // satır-bazlı SD ile örtüşmeyen taşma günleri bu dönemde K'dan düşülür.
  // (Faz 1 = satır-bazlı tek iznin iz=YG, sd>0 durumu. Faz 2 = birden fazla iznin toplamı YG'yi aşması.)
  if (ayyZabitaOzelKural(donemTuru) && Object.keys(prevPersonelIzOverflowBySicilNo).length > 0) {
    const yeniPersoneller2: AyyPersonelOzet[] = []
    const islenenSiciller2 = new Set<string>()

    for (const p of personeller) {
      const info = prevPersonelIzOverflowBySicilNo[p.sicil_no.trim()]
      if (!info || !p.isZabita || info.overflow <= 0) {
        yeniPersoneller2.push(p)
        continue
      }
      islenenSiciller2.add(p.sicil_no.trim())
      // K = max(0, 24 − overflow − IZ_bu_dönem)
      const newK = Math.max(0, 24 - info.overflow - (p.IZ || 0))
      yeniPersoneller2.push({ ...p, OD: (p.OD || 0) + info.overflow, K: newK })
    }

    // Bu dönemde hiç izin hareketi olmayan ama önceki dönemde IZ taşması olan zabıta personeli
    for (const [sicil, info] of Object.entries(prevPersonelIzOverflowBySicilNo)) {
      if (islenenSiciller2.has(sicil) || info.overflow <= 0) continue
      yeniPersoneller2.push({
        sira_no_seq: 0,
        sicil_no:    sicil,
        ad_soyad:    info.ad_soyad,
        unvan:       info.unvan,
        isZabita:    true,
        OD:          info.overflow,
        IZ:          0,
        hamIzin:     0,
        YG:          donemAktifGun,
        K:           Math.max(0, 24 - info.overflow),
        SD:          0,
      })
    }

    yeniPersoneller2.sort((a, b) => {
      const na = parseInt(a.sicil_no) || 0
      const nb = parseInt(b.sicil_no) || 0
      if (na !== nb) return na - nb
      return a.sicil_no.localeCompare(b.sicil_no)
    })
    yeniPersoneller2.forEach((p, i) => { p.sira_no_seq = i + 1 })
    personeller = yeniPersoneller2
  }

  // Yarı zamanlı: önceki dönem YG_eff aşımını OD olarak yaz; K = YG − IZ − OD; SD aşımı OD dahil.
  if (yzYgEffAktif && Object.keys(prevYariZamanliOdBySicilNo).length > 0) {
    const yeniPersonellerYz: AyyPersonelOzet[] = []
    const islenenYz = new Set<string>()

    for (const p of personeller) {
      const sicil = p.sicil_no.trim()
      const odEk = prevYariZamanliOdBySicilNo[sicil] ?? 0
      if (odEk <= 0 || !yzYgEffBySicil.has(sicil)) {
        yeniPersonellerYz.push(p)
        continue
      }
      islenenYz.add(sicil)
      const OD = Math.max(p.OD || 0, odEk)
      const baseAsim = Math.max(0, (p.IZ || 0) - (p.YG || 0))
      const fullAsim = Math.max(0, (p.IZ || 0) + OD - (p.YG || 0))
      const SD = Math.max(0, (p.SD || 0) - baseAsim + fullAsim)
      const K = Math.max(0, (p.YG || 0) - (p.IZ || 0) - OD)
      yeniPersonellerYz.push({ ...p, OD, K, SD })
    }

    for (const [sicil, odEk] of Object.entries(prevYariZamanliOdBySicilNo)) {
      if (islenenYz.has(sicil) || odEk <= 0) continue
      const sp = statuBazliPersonel.find(s => s.gorev_turu === 'Yarı Zamanlı' && s.sicil_no.trim() === sicil)
      if (!sp) continue
      const ygEff = yzYgEffBySicil.get(sicil) ?? ayyYariZamanliYgEff(
        statuOverlapGun(sp, basMs, bitMs, bas, bit, tatilRanges),
      )
      if (ygEff <= 0) continue
      const K = Math.max(0, ygEff - odEk)
      const SD = Math.max(0, odEk - ygEff)
      yeniPersonellerYz.push({
        sira_no_seq: 0,
        sicil_no: sp.sicil_no,
        ad_soyad: sp.ad_soyad,
        unvan: sp.unvan,
        isZabita: sp.isZabita,
        OD: odEk,
        IZ: 0,
        hamIzin: 0,
        YG: ygEff,
        K,
        SD,
      })
    }

    yeniPersonellerYz.sort((a, b) => {
      const na = parseInt(a.sicil_no) || 0
      const nb = parseInt(b.sicil_no) || 0
      if (na !== nb) return na - nb
      return a.sicil_no.localeCompare(b.sicil_no)
    })
    yeniPersonellerYz.forEach((p, i) => { p.sira_no_seq = i + 1 })
    personeller = yeniPersonellerYz
  }

  const takipteki    = satirlariPersoneldeTopla(satirlar.filter(s => s.kategori === 'Takipteki İzinler'), donemTuru)
  const donemdeki    = satirlariPersoneldeTopla(satirlar.filter(s => s.kategori === 'Dönemdeki İzinler'), donemTuru)
  const askidaki     = satirlariPersoneldeTopla(satirlar.filter(s => s.kategori === 'Askıdaki İzinler'), donemTuru)

  // YG_eff kapasite aşımı izin satırı SD'sine YAZILMAZ.
  // Satıra yazılırsa sonraki dönemde tasinanFazla ile IZ şişer (OD ile çift sayılır).
  // Taşıma: prevYariZamanliOdBySicilNo (sicil OD) — üstteki blok.

  return { satirlar, personeller, takipteki, donemdeki, askidaki, donemAktifGun }
}
