import { EN_YUKSEK_DEVLET_MEMURU_GOSTERGE } from '@/lib/ayliktan-kesme-katsayi'
import { kazancTaniminiKuralla, terfiKaynaktanKuralOpts } from '@/lib/kazanc-kural-uygula'
import { kazancTanimiDerecesi } from '@/lib/kazanc-ozel-kalem'
import { KAZANC_ALANLARI, type KazancAlanKey } from '@/lib/kazanc-sapma'
import { parseKazancPuan } from '@/lib/kazanc-tasinir-yetkili'
import { parseKidemYili, unvanSinifiThMi, yanOdemeTanimdan } from '@/lib/kazanc-yan-odeme'
import { puanSdsYuruttuguUnvanIle, yuruttuguUnvanSdsAl } from '@/lib/kazanc-yuruttugu-unvan'
import { donemEtiketi, memurKatsayiDonemi, type MemurKatsayiDonem } from '@/lib/memur-katsayi'
import { kazancSatirToPuan, type TerfiKaynak } from '@/lib/terfi-ettir-hesap'
import type { KazancSatirLookup, TeknisyenEkGostergeBaglam } from '@/lib/kazanc-teknisyen-ek-gosterge'
import { thYanOdemeYilSec } from '@/lib/th-hizmet-yili'
import {
  zabitaMaktuMesaiFarki,
  type ZabitaMaktuMesaiFark,
} from '@/lib/zabita-maktu-mesai'
import {
  karsilastirmaMudurKazancDerecesi,
  karsilastirmaMudurKiyasMi,
  karsilastirmaMudurSartUyari,
} from '@/lib/karsilastirma-mudur-sart'

function excelRound2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

/** Kıyaslanan − mevcut; artış pozitif, düşüş − ile. */
export function farkGoster(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (Object.is(n, -0) || n === 0) return '0'
  return String(n)
}

export function tlGoster(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const isaret = n < 0 ? '-' : ''
  const abs = Math.abs(n)
  const metin = abs.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return `${isaret}${metin}`
}

export function kazancPuanTl(
  key: KazancAlanKey,
  puanHam: string | null | undefined,
  donem: MemurKatsayiDonem,
): number | null {
  const puan = parseKazancPuan(puanHam)
  if (puan == null) return null
  const eydma = EN_YUKSEK_DEVLET_MEMURU_GOSTERGE * donem.aylik
  switch (key) {
    case 'ek_gosterge':
      return excelRound2(puan * donem.aylik)
    case 'yan_odeme':
      return excelRound2(puan * donem.yanOdeme)
    case 'oht':
    case 'ek_odeme':
    case 'sds_orani':
      return excelRound2((eydma * puan) / 100)
    default:
      return null
  }
}

export type KarsilastirmaUnvanSecenek = {
  id: number
  unvan_adi: string
  sinif_adi: string | null
  destek_yardimci_birim: boolean
}

export type KarsilastirmaAlan = {
  key: KazancAlanKey
  etiket: string
  mevcut: string | null
  kiyaslanan: string | null
  puanFark: number | null
  mevcutTl: number | null
  kiyaslananTl: number | null
  tlFark: number | null
}

export type KarsilastirmaSatir = {
  sicil_no: string
  ad_soyad: string | null
  mevcut_unvan_adi: string | null
  kha_derece: string | null
  kadro_derecesi: string | null
  ogrenim_turu: string | null
  kiyas_unvan_id: number | null
  kiyas_unvan_adi: string | null
  alanlar: KarsilastirmaAlan[]
  tlToplamFark: number | null
  /** Zabıta Memuru/Amiri/Komiseri kıyasında Adapazarı maktu mesai üst sınırı farkı */
  maktu_mesai: ZabitaMaktuMesaiFark | null
  /** Müdür kıyası mevzuat uyarısı (hesabı engellemez) */
  uyari: string | null
  hata: string | null
}

function tlToplamaMaktuEkle(
  tlToplamFark: number | null,
  maktu: ZabitaMaktuMesaiFark | null,
): number | null {
  if (maktu?.tlFark == null) return tlToplamFark
  if (tlToplamFark == null) return maktu.tlFark
  return excelRound2(tlToplamFark + maktu.tlFark)
}

export type KarsilastirmaSonucMeta = {
  donemEtiket: string
  katsayi: { aylik: number; taban: number; yanOdeme: number }
  kaynak: string
}

export function karsilastirmaDonemMeta(tarihIso?: string | null): KarsilastirmaSonucMeta {
  const donem = memurKatsayiDonemi(tarihIso)
  return {
    donemEtiket: donemEtiketi(donem),
    katsayi: { aylik: donem.aylik, taban: donem.taban, yanOdeme: donem.yanOdeme },
    kaynak: donem.kaynak,
  }
}

function metin(v: string | null | undefined): string | null {
  const t = String(v ?? '').trim()
  return t || null
}

function mevcutPuanlar(k: TerfiKaynak): Record<KazancAlanKey, string | null> {
  return {
    ek_gosterge: metin(k.ek_gosterge),
    ek_odeme: metin(k.ek_odeme),
    oht: metin(k.oht),
    yan_odeme: metin(k.yan_odeme),
    sds_orani: metin(k.sds_orani),
  }
}

function alanlariKur(
  mevcut: Record<KazancAlanKey, string | null>,
  kiyaslanan: Record<KazancAlanKey, string | null> | null,
  donem: MemurKatsayiDonem,
): { alanlar: KarsilastirmaAlan[]; tlToplamFark: number | null } {
  const alanlar: KarsilastirmaAlan[] = []
  let tlToplam = 0
  let tlVar = false
  for (const a of KAZANC_ALANLARI) {
    const m = mevcut[a.key]
    const k = kiyaslanan?.[a.key] ?? null
    const nM = parseKazancPuan(m)
    const nK = parseKazancPuan(k)
    const puanFark = nM != null && nK != null ? excelRound2(nK - nM) : null
    const mevcutTl = kazancPuanTl(a.key, m, donem)
    const kiyaslananTl = kazancPuanTl(a.key, k, donem)
    const tlFark =
      mevcutTl != null && kiyaslananTl != null ? excelRound2(kiyaslananTl - mevcutTl) : null
    if (tlFark != null) {
      tlToplam += tlFark
      tlVar = true
    }
    alanlar.push({
      key: a.key,
      etiket: a.etiket,
      mevcut: m,
      kiyaslanan: k,
      puanFark,
      mevcutTl,
      kiyaslananTl,
      tlFark,
    })
  }
  return { alanlar, tlToplamFark: tlVar ? excelRound2(tlToplam) : null }
}

/** Personeli listeye eklerken: yalnız mevcut (terfi) kazanç. */
export function karsilastirmaMevcutSatir(kaynak: TerfiKaynak, tarihIso?: string | null): KarsilastirmaSatir {
  const donem = memurKatsayiDonemi(tarihIso)
  const { alanlar, tlToplamFark } = alanlariKur(mevcutPuanlar(kaynak), null, donem)
  return {
    sicil_no: kaynak.sicil_no,
    ad_soyad: kaynak.ad_soyad,
    mevcut_unvan_adi: kaynak.unvan_adi,
    kha_derece: kaynak.kha_derece,
    kadro_derecesi: kaynak.kadro_derecesi,
    ogrenim_turu: kaynak.ogrenim_turu,
    kiyas_unvan_id: null,
    kiyas_unvan_adi: null,
    alanlar,
    tlToplamFark,
    maktu_mesai: null,
    uyari: null,
    hata: null,
  }
}

/** Snapshot’taki mevcut puanları koruyarak kıyaslanan / farkları günceller. */
export function karsilastirmaMevcutKilitle(
  hesap: KarsilastirmaSatir,
  onceki: KarsilastirmaSatir | null | undefined,
  tarihIso?: string | null,
): KarsilastirmaSatir {
  if (!onceki?.alanlar?.length) return hesap
  const donem = memurKatsayiDonemi(tarihIso)
  let tlToplam = 0
  let tlVar = false
  const alanlar = hesap.alanlar.map(a => {
    const eski = onceki.alanlar.find(x => x.key === a.key)
    const mevcut = eski?.mevcut ?? a.mevcut
    const mevcutTl = eski?.mevcutTl ?? kazancPuanTl(a.key, mevcut, donem)
    const nM = parseKazancPuan(mevcut)
    const nK = parseKazancPuan(a.kiyaslanan)
    const puanFark =
      nM != null && nK != null ? excelRound2(nK - nM) : null
    const tlFark =
      mevcutTl != null && a.kiyaslananTl != null ? excelRound2(a.kiyaslananTl - mevcutTl) : null
    if (tlFark != null) {
      tlToplam += tlFark
      tlVar = true
    }
    return { ...a, mevcut, mevcutTl, puanFark, tlFark }
  })
  const maktu = zabitaMaktuMesaiFarki({
    mevcutUnvanAdi: onceki.mevcut_unvan_adi,
    kiyasUnvanAdi: hesap.kiyas_unvan_adi,
    tarihIso,
  })
  const tlKazanc = tlVar ? excelRound2(tlToplam) : null
  return {
    ...hesap,
    ad_soyad: onceki.ad_soyad,
    mevcut_unvan_adi: onceki.mevcut_unvan_adi,
    kha_derece: onceki.kha_derece,
    kadro_derecesi: onceki.kadro_derecesi,
    ogrenim_turu: onceki.ogrenim_turu,
    alanlar,
    maktu_mesai: maktu,
    tlToplamFark: tlToplamaMaktuEkle(tlKazanc, maktu),
  }
}

/**
 * Seçilen unvan için: kişinin KHA + öğrenimi ile o unvanın kazanç tanımı (kurallı).
 * Fark = kıyaslanan (seçilen unvan tanımı) − mevcut (terfi).
 */
export function karsilastirmaUnvanIleHesapla(input: {
  kaynak: TerfiKaynak
  hedef: KarsilastirmaUnvanSecenek
  kazancLookup: KazancSatirLookup
  baglam: TeknisyenEkGostergeBaglam | null
  tarihIso?: string | null
}): KarsilastirmaSatir {
  const { kaynak, hedef, kazancLookup, baglam } = input
  const donem = memurKatsayiDonemi(input.tarihIso)
  const mevcut = mevcutPuanlar(kaynak)
  const base = karsilastirmaMevcutSatir(kaynak, input.tarihIso)

  /** Kıyas müdür ise asil müdür kariyer overlay’i uygulanır (senaryo). */
  const kiyasAsilMudur = karsilastirmaMudurKiyasMi(hedef.unvan_adi)

  const maktuHataIle = (hata: string, dereceDortNotu?: string | null): KarsilastirmaSatir => {
    const maktu = zabitaMaktuMesaiFarki({
      mevcutUnvanAdi: kaynak.unvan_adi,
      kiyasUnvanAdi: hedef.unvan_adi,
      tarihIso: input.tarihIso,
    })
    return {
      ...base,
      kiyas_unvan_id: hedef.id,
      kiyas_unvan_adi: hedef.unvan_adi,
      maktu_mesai: maktu,
      tlToplamFark: tlToplamaMaktuEkle(null, maktu),
      uyari: karsilastirmaMudurSartUyari({
        kiyasUnvanAdi: hedef.unvan_adi,
        ogrenimTuru: kaynak.ogrenim_turu,
        dereceDortNotu,
      }),
      hata,
    }
  }

  const ogrenimId = kaynak.ogrenim_id
  const kha = Number.parseInt(String(kaynak.kha_derece ?? '').trim(), 10)
  if (ogrenimId == null) {
    return maktuHataIle('Öğrenim eşleşmedi; kıyaslanamadı.')
  }
  if (!Number.isFinite(kha)) {
    return maktuHataIle('KHA derecesi okunamadı; kıyaslanamadı.')
  }

  const mudurDerece = karsilastirmaMudurKazancDerecesi({
    kiyasUnvanAdi: hedef.unvan_adi,
    khaDerece: kha,
    kadroDerecesi: kaynak.kadro_derecesi,
  })
  const dereceHam = kazancTanimiDerecesi(hedef.unvan_adi, mudurDerece.derece)
  const derece = dereceHam
  const tanimHamRaw = kazancLookup(hedef.id, ogrenimId, derece)
  if (!tanimHamRaw) {
    return maktuHataIle(
      `«${hedef.unvan_adi}» + öğrenim + ${derece}. derece için kazanç tanımı yok.`,
      mudurDerece.dortNotu,
    )
  }
  const tanimHam = kazancSatirToPuan(tanimHamRaw)

  const mudurUyari = karsilastirmaMudurSartUyari({
    kiyasUnvanAdi: hedef.unvan_adi,
    ogrenimTuru: kaynak.ogrenim_turu,
    dereceDortNotu: mudurDerece.dortNotu,
  })

  const tanim = kazancTaniminiKuralla(tanimHam, kazancLookup, {
    ...terfiKaynaktanKuralOpts(
      {
        unvan_id: hedef.id,
        ogrenim_id: ogrenimId,
        unvan_adi: hedef.unvan_adi,
        kadro_derecesi: kaynak.kadro_derecesi,
        yuksek_ogrenim_var: kaynak.yuksek_ogrenim_var,
        kadrosu_ile_ilgili: kaynak.kadrosu_ile_ilgili,
        teknisyen_kariyer: kaynak.teknisyen_kariyer ?? null,
        teknik_ogrenim: kaynak.teknik_ogrenim,
        asil_mi: kiyasAsilMudur ? true : kaynak.asil_mi === true,
        destek_yardimci_birim: hedef.destek_yardimci_birim,
        ogrenim_meslegi: kaynak.ogrenim_meslegi,
        ogrenim_bolum: kaynak.ogrenim_bolum,
        ek_gosterge_43b_taban: kaynak.ek_gosterge_43b_taban,
      },
      derece,
      baglam,
    ),
  })

  const thMi = unvanSinifiThMi(hedef.sinif_adi)
  const kidem = thYanOdemeYilSec({
    thMi,
    thHizmetBaslangic: kaynak.th_hizmet_baslangic ?? null,
    kidemYili: parseKidemYili(kaynak.kidem_yili),
  })
  const yan = yanOdemeTanimdan(tanim, kidem, thMi, hedef.unvan_adi, kaynak.bilgisayar_kullaniyor)
  const yurutSds = yuruttuguUnvanSdsAl(kazancLookup, {
    yuruttuguUnvanId: kaynak.yuruttugu_unvan_id,
    ogrenimId,
    derece: kha,
  })
  const sds = puanSdsYuruttuguUnvanIle(tanim, yurutSds).sds_orani

  const kiyaslanan: Record<KazancAlanKey, string | null> = {
    ek_gosterge: metin(tanim.ek_gosterge),
    ek_odeme: metin(tanim.ek_odeme),
    oht: metin(tanim.oht),
    yan_odeme: metin(yan),
    sds_orani: metin(sds),
  }

  const { alanlar, tlToplamFark } = alanlariKur(mevcut, kiyaslanan, donem)
  const maktu = zabitaMaktuMesaiFarki({
    mevcutUnvanAdi: kaynak.unvan_adi,
    kiyasUnvanAdi: hedef.unvan_adi,
    tarihIso: input.tarihIso,
  })
  return {
    sicil_no: kaynak.sicil_no,
    ad_soyad: kaynak.ad_soyad,
    mevcut_unvan_adi: kaynak.unvan_adi,
    kha_derece: kaynak.kha_derece,
    kadro_derecesi: kaynak.kadro_derecesi,
    ogrenim_turu: kaynak.ogrenim_turu,
    kiyas_unvan_id: hedef.id,
    kiyas_unvan_adi: hedef.unvan_adi,
    alanlar,
    maktu_mesai: maktu,
    tlToplamFark: tlToplamaMaktuEkle(tlToplamFark, maktu),
    uyari: mudurUyari,
    hata: null,
  }
}
