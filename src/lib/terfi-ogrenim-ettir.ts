import {
  dkString,
  hesaplaDkIlerleme,
  kazancSatirToPuan,
  minDereceEgitim,
  puanThYanOdemeIle,
  terfiSatirAnahtari,
  type KazancPuan,
  type TerfiEttirDurumEtiket,
  type TerfiEttirOnizlemeSatir,
  type TerfiKaynak,
} from '@/lib/terfi-ettir-hesap'
import { parseKidemYili, unvanSinifiThMi } from '@/lib/kazanc-yan-odeme'
import { thYanOdemeYilSec } from '@/lib/th-hizmet-yili'
import { ogrenimYuksekMi, type TeknisyenEkGostergeBaglam } from '@/lib/kazanc-teknisyen-ek-gosterge'
import { kazancTaniminiKuralla, terfiKaynaktanKuralOpts } from '@/lib/kazanc-kural-uygula'
import { puanSdsYuruttuguUnvanIle, yuruttuguUnvanSdsAl } from '@/lib/kazanc-yuruttugu-unvan'

export type TerfiOgrenimOlayTipi = 'hazirlik' | 'yuksek_lisans' | 'doktora'

export const TERFI_OGRENIM_OLAY_SECENEKLERI: {
  value: TerfiOgrenimOlayTipi
  label: string
  kisaLabel: string
}[] = [
  { value: 'hazirlik', label: 'Hazırlık Okudu', kisaLabel: 'Lise' },
  { value: 'yuksek_lisans', label: 'Yükseklisansını Tamamladı', kisaLabel: 'Yüksek' },
  { value: 'doktora', label: 'Doktorasını Tamamladı', kisaLabel: 'Doktora' },
]

export function ogrenimOlayEtiket(tip: TerfiOgrenimOlayTipi): string {
  return TERFI_OGRENIM_OLAY_SECENEKLERI.find(x => x.value === tip)?.label ?? tip
}

export function hedefOgrenimTuru(tip: TerfiOgrenimOlayTipi, mevcut: string | null | undefined): string {
  if (tip === 'yuksek_lisans') return 'Yüksek Lisans'
  if (tip === 'doktora') return 'Doktora'
  const m = String(mevcut ?? '').trim()
  if (m) return m
  return 'Lise'
}

function parseNum(s: string | null | undefined): number | null {
  if (s == null || !String(s).trim()) return null
  const n = Number.parseInt(String(s).trim(), 10)
  return Number.isFinite(n) ? n : null
}

/** Eğitim seviyesi yükselince derece/kademe ilerlemesi */
function hesaplaOgrenimTerfiIlerleme(d: number, k: number, oldMinD: number, newMinD: number) {
  if (newMinD < oldMinD && d > newMinD) {
    return hesaplaDkIlerleme(d, k, newMinD)
  }
  return hesaplaDkIlerleme(d, k, newMinD)
}

export function buildTerfiOgrenimOnizleme(input: {
  kaynak: TerfiKaynak
  olay: TerfiOgrenimOlayTipi
  kazancLookup: (unvanId: number, ogrenimId: number, derece: number) => KazancPuan | null
  tanimOgList: { id: number; isim: string }[]
  teknisyenEkGosterge?: TeknisyenEkGostergeBaglam | null
}): TerfiEttirOnizlemeSatir | null {
  const { kaynak, olay, kazancLookup, teknisyenEkGosterge } = input
  if (!kaynak.terfi_id) return null

  const kd = parseNum(kaynak.kha_derece)
  const kk = parseNum(kaynak.kha_kademe)
  const ed = parseNum(kaynak.ekea_derece)
  const ek = parseNum(kaynak.ekea_kademe)
  if (kd == null || kk == null || ed == null || ek == null) return null

  const yeniOgrenimTuru = hedefOgrenimTuru(olay, kaynak.ogrenim_turu)
  const kazancOgrenimId = kaynak.ogrenim_id
  const oldMinD = minDereceEgitim(kaynak.ogrenim_turu)
  const newMinD = minDereceEgitim(yeniOgrenimTuru)

  const puanEski = kazancSatirToPuan(kaynak)
  const uId = kaynak.unvan_id

  const kazancEksik = new Set<number>()

  const lookup = (derece: number, ogrenimId: number | null): KazancPuan => {
    const row = uId != null && ogrenimId != null ? kazancLookup(uId, ogrenimId, derece) : null
    if (!row) {
      kazancEksik.add(derece)
      return puanEski
    }
    return kazancSatirToPuan(row)
  }

  const sonK = hesaplaOgrenimTerfiIlerleme(kd, kk, oldMinD, newMinD)
  const sonE = hesaplaOgrenimTerfiIlerleme(ed, ek, oldMinD, newMinD)

  const newKd = sonK.yeniDerece
  const newKk = sonK.yeniKademe
  const newEd = sonE.yeniDerece
  const newEk = sonE.yeniKademe

  let puanSon = { ...puanEski }
  if (sonK.dereceDegisti) puanSon = { ...puanSon, ...lookup(newKd, kazancOgrenimId) }
  if (sonE.dereceDegisti && sonE.yeniDerece !== sonK.yeniDerece) {
    puanSon = { ...puanSon, ...lookup(newEd, kazancOgrenimId) }
  }

  const thMi = unvanSinifiThMi(kaynak.unvan_sinif)
  const tanimYeni =
    uId != null && kazancOgrenimId != null ? kazancLookup(uId, kazancOgrenimId, newKd) : null
  const thYilUygula = thYanOdemeYilSec({
    thMi,
    thHizmetBaslangic: kaynak.th_hizmet_baslangic,
    kidemYili: parseKidemYili(kaynak.kidem_yili),
  })
  const yanUyg = puanThYanOdemeIle(
    puanSon,
    tanimYeni ? kazancSatirToPuan(tanimYeni) : null,
    thYilUygula,
    thMi,
    kaynak.unvan_adi,
    kaynak.bilgisayar_kullaniyor,
  )
  puanSon = yanUyg.puan
  puanSon = kazancTaniminiKuralla(puanSon, kazancLookup, {
    ...terfiKaynaktanKuralOpts(kaynak, newKd, teknisyenEkGosterge),
    yuksekOgrenimVar: kaynak.yuksek_ogrenim_var || ogrenimYuksekMi(yeniOgrenimTuru),
  })
  puanSon = puanSdsYuruttuguUnvanIle(
    puanSon,
    yuruttuguUnvanSdsAl(kazancLookup, {
      yuruttuguUnvanId: kaynak.yuruttugu_unvan_id,
      ogrenimId: kazancOgrenimId,
      derece: newKd,
    }),
  )
  const overlayYan = puanThYanOdemeIle(
    puanSon,
    puanSon,
    thYilUygula,
    thMi,
    kaynak.unvan_adi,
    kaynak.bilgisayar_kullaniyor,
  )
  puanSon = overlayYan.puan
  yanUyg.tanimArti5 = overlayYan.tanimArti5

  const durumEtiket = ogrenimOlayEtiket(olay) as TerfiEttirDurumEtiket

  return {
    sicil_no: kaynak.sicil_no,
    ad_soyad: kaynak.ad_soyad,
    unvan_adi: kaynak.unvan_adi,
    unvan_sinif: kaynak.unvan_sinif ?? null,
    tanim_yan_odeme_arti5: yanUyg.tanimArti5,
    kadro_derecesi: kaynak.kadro_derecesi,
    ogrenim_turu: kaynak.ogrenim_turu,
    kha_tarihi: kaynak.kha_tarihi,
    ekea_tarihi: kaynak.ekea_tarihi,
    kidem_tarihi_eski: kaynak.kidem_tarihi ?? '—',
    kidem_tarihi_yeni: kaynak.kidem_tarihi ?? '—',
    iyi_hal_tarihi_eski: kaynak.iyi_hal_terfi_tarihi ?? '—',
    iyi_hal_tarihi_yeni: kaynak.iyi_hal_terfi_tarihi ?? '—',
    kidem_yili_eski: kaynak.kidem_yili ?? '—',
    kidem_yili_yeni: kaynak.kidem_yili ?? '—',
    dk_kha_eski: dkString(kd, kk),
    dk_kha_yeni: dkString(newKd, newKk),
    dk_ekea_eski: dkString(ed, ek),
    dk_ekea_yeni: dkString(newEd, newEk),
    ek_gosterge_eski: kaynak.ek_gosterge ?? '—',
    ek_gosterge_yeni: puanSon.ek_gosterge ?? '—',
    ek_odeme_eski: kaynak.ek_odeme ?? '—',
    ek_odeme_yeni: puanSon.ek_odeme ?? '—',
    oht_eski: kaynak.oht ?? '—',
    oht_yeni: puanSon.oht ?? '—',
    yan_odeme_eski: kaynak.yan_odeme ?? '—',
    yan_odeme_yeni: puanSon.yan_odeme ?? '—',
    yan_odeme_eksi5_eski: kaynak.yan_odeme_eksi5 ?? '—',
    yan_odeme_eksi5_yeni: puanSon.yan_odeme_eksi5 ?? '—',
    sds_eski: kaynak.sds_orani ?? '—',
    sds_yeni: puanSon.sds_orani ?? '—',
    durum: durumEtiket,
    th_hizmet_baslangic: kaynak.th_hizmet_baslangic ?? null,
    kazanc_tanimi_eksik: kazancEksik.size > 0,
    kazanc_eksik_dereceler: kazancEksik.size > 0 ? [...kazancEksik].sort((a, b) => a - b) : undefined,
    terfi_id: kaynak.terfi_id,
    ogrenim_terfi: true,
    ogrenim_olay: olay,
    yeni_ogrenim_turu: yeniOgrenimTuru,
    kadro_rolu: kaynak.kadro_rolu ?? null,
    satir_id: `${terfiSatirAnahtari(kaynak.sicil_no, kaynak.terfi_id, kaynak.kadro_rolu)}-og-${olay}-${Date.now()}`,
    vekil_mudur_fark_mi: kaynak.vekil_mudur_fark_mi === true,
    payload: {
      kha_derece: String(newKd),
      kha_kademe: String(newKk),
      ekea_derece: String(newEd),
      ekea_kademe: String(newEk),
      kha_tarihi: kaynak.kha_tarihi,
      ekea_tarihi: kaynak.ekea_tarihi,
      kidem_tarihi: kaynak.kidem_tarihi,
      kidem_yili: kaynak.kidem_yili,
      iyi_hal_terfi_tarihi: kaynak.iyi_hal_terfi_tarihi,
      ek_gosterge: puanSon.ek_gosterge,
      ek_odeme: puanSon.ek_odeme,
      oht: puanSon.oht,
      yan_odeme: puanSon.yan_odeme,
      yan_odeme_eksi5: puanSon.yan_odeme_eksi5,
      sds_orani: puanSon.sds_orani,
    },
  }
}

export function kazancLookupFromEntries(
  entries: Array<{ key: string; puan: KazancPuan }>,
): (unvanId: number, ogrenimId: number, derece: number) => KazancPuan | null {
  const map = new Map(entries.map(e => [e.key, e.puan]))
  return (unvanId, ogrenimId, derece) => map.get(`${unvanId}-${ogrenimId}-${derece}`) ?? null
}

/** Hizmet birleştirme: mevcut değerler korunur; durum/Excel açıklaması işaretlenir. */
export function buildHizmetBirlestirmeOnizleme(kaynak: TerfiKaynak): TerfiEttirOnizlemeSatir | null {
  if (!kaynak.terfi_id) return null
  const kd = parseNum(kaynak.kha_derece)
  const kk = parseNum(kaynak.kha_kademe)
  const ed = parseNum(kaynak.ekea_derece)
  const ek = parseNum(kaynak.ekea_kademe)
  if (kd == null || kk == null || ed == null || ek == null) return null

  const durum = 'Hizmet Birleştirmesi Yapıldı' as TerfiEttirDurumEtiket
  return {
    sicil_no: kaynak.sicil_no,
    ad_soyad: kaynak.ad_soyad,
    unvan_adi: kaynak.unvan_adi,
    unvan_sinif: kaynak.unvan_sinif ?? null,
    tanim_yan_odeme_arti5: null,
    kadro_derecesi: kaynak.kadro_derecesi,
    ogrenim_turu: kaynak.ogrenim_turu,
    kha_tarihi: kaynak.kha_tarihi,
    ekea_tarihi: kaynak.ekea_tarihi,
    kidem_tarihi_eski: kaynak.kidem_tarihi ?? '—',
    kidem_tarihi_yeni: kaynak.kidem_tarihi ?? '—',
    iyi_hal_tarihi_eski: kaynak.iyi_hal_terfi_tarihi ?? '—',
    iyi_hal_tarihi_yeni: kaynak.iyi_hal_terfi_tarihi ?? '—',
    kidem_yili_eski: kaynak.kidem_yili ?? '—',
    kidem_yili_yeni: kaynak.kidem_yili ?? '—',
    dk_kha_eski: dkString(kd, kk),
    dk_kha_yeni: dkString(kd, kk),
    dk_ekea_eski: dkString(ed, ek),
    dk_ekea_yeni: dkString(ed, ek),
    ek_gosterge_eski: kaynak.ek_gosterge ?? '—',
    ek_gosterge_yeni: kaynak.ek_gosterge ?? '—',
    ek_odeme_eski: kaynak.ek_odeme ?? '—',
    ek_odeme_yeni: kaynak.ek_odeme ?? '—',
    oht_eski: kaynak.oht ?? '—',
    oht_yeni: kaynak.oht ?? '—',
    yan_odeme_eski: kaynak.yan_odeme ?? '—',
    yan_odeme_yeni: kaynak.yan_odeme ?? '—',
    yan_odeme_eksi5_eski: kaynak.yan_odeme_eksi5 ?? '—',
    yan_odeme_eksi5_yeni: kaynak.yan_odeme_eksi5 ?? '—',
    sds_eski: kaynak.sds_orani ?? '—',
    sds_yeni: kaynak.sds_orani ?? '—',
    durum,
    th_hizmet_notu: 'Hizmet Birleştirmesi Yapıldı',
    th_hizmet_baslangic: kaynak.th_hizmet_baslangic ?? null,
    terfi_id: kaynak.terfi_id,
    ogrenim_terfi: false,
    hizmet_birlestirme: true,
    kadro_rolu: kaynak.kadro_rolu ?? null,
    satir_id: `${terfiSatirAnahtari(kaynak.sicil_no, kaynak.terfi_id, kaynak.kadro_rolu)}-hb-${Date.now()}`,
    vekil_mudur_fark_mi: kaynak.vekil_mudur_fark_mi === true,
    payload: {
      kha_derece: String(kd),
      kha_kademe: String(kk),
      ekea_derece: String(ed),
      ekea_kademe: String(ek),
      kha_tarihi: kaynak.kha_tarihi,
      ekea_tarihi: kaynak.ekea_tarihi,
      kidem_tarihi: kaynak.kidem_tarihi,
      kidem_yili: kaynak.kidem_yili,
      iyi_hal_terfi_tarihi: kaynak.iyi_hal_terfi_tarihi,
      ek_gosterge: kaynak.ek_gosterge,
      ek_odeme: kaynak.ek_odeme,
      oht: kaynak.oht,
      yan_odeme: kaynak.yan_odeme,
      yan_odeme_eksi5: kaynak.yan_odeme_eksi5,
      sds_orani: kaynak.sds_orani,
    },
  }
}
