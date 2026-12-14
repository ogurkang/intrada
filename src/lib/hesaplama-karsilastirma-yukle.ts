import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import {
  eslestirOgrenimId,
  kazancIcinOgrenimSec,
} from '@/lib/kazanc-ogrenim-sec'
import {
  ogrenimYuksekMi,
  teknisyenKariyerUnvanFromOgrenimRows,
} from '@/lib/kazanc-teknisyen-ek-gosterge'
import { mudurKariyerOgrenimKaynagi } from '@/lib/kazanc-mudur-th-overlay'
import { yukleVekilMudurFarkBaglam } from '@/lib/kazanc-vekil-mudur-fark-uygula'
import { sortTanimOgrenimByIsim } from '@/lib/ogrenim-sira'
import { yuruttuguUnvanKolonuYokMu } from '@/lib/kazanc-yuruttugu-unvan'
import type { TerfiKaynak } from '@/lib/terfi-ettir-hesap'

type Sb = SupabaseClient<Database>

function metin(v: unknown): string | null {
  const t = String(v ?? '').trim()
  return t || null
}

function kadroAktifMi(ayrilis: string | null | undefined): boolean {
  const t = String(ayrilis ?? '').trim().slice(0, 10)
  if (!t) return true
  return t > new Date().toISOString().slice(0, 10)
}

type TerfiRow = {
  id: number
  sicil_no: string
  rol: string | null
  kadro_id: number | null
  kha_derece: string | null
  kadro_derecesi?: string | null
  kidem_yili: string | null
  ek_gosterge: string | null
  ek_odeme: string | null
  oht: string | null
  yan_odeme: string | null
  yan_odeme_eksi5: string | null
  sds_orani: string | null
  kayit_zamani: string
}

/**
 * Yalnız seçilen siciller — tüm memur terfi taraması yok.
 * Personel hareketi / detay hızına yakın.
 */
export async function yukleKarsilastirmaSicilKaynaklari(
  supabase: Sb,
  siciller: string[],
): Promise<Map<string, TerfiKaynak>> {
  const liste = [...new Set(siciller.map(s => String(s ?? '').trim()).filter(Boolean))]
  const out = new Map<string, TerfiKaynak>()
  if (!liste.length) return out

  const kadroSelect =
    'id, asil, vekil, kadro_unvan_id, kadro_unvani, gorev_unvan_id, gorev_unvani, kadro_derecesi, ayrilis_tarihi' as const

  const [
    { data: terfiRaw },
    calisanIlk,
    { data: ogrenimRaw },
    { data: kadroAsil },
    { data: kadroVekil },
    { data: tanimOg },
  ] = await Promise.all([
    supabase
      .from('terfi_hareketleri')
      .select(
        'id, sicil_no, rol, kadro_id, kha_derece, kidem_yili, ek_gosterge, ek_odeme, oht, yan_odeme, yan_odeme_eksi5, sds_orani, kayit_zamani',
      )
      .in('sicil_no', liste)
      .order('kayit_zamani', { ascending: false }),
    supabase
      .from('calisan')
      .select('sicil_no, ad_soyad, bilgisayar_kullaniyor, th_hizmet_baslangic, yuruttugu_unvan_id')
      .in('sicil_no', liste),
    supabase
      .from('calisan_ogrenim')
      .select(
        'sicil_no, ogrenim_turu, kadrosu_ile_ilgili, teknik_ogrenim, varsayilan, kayit_zamani, meslegi, bolum, aktif',
      )
      .in('sicil_no', liste),
    supabase.from('kadro_hareketleri').select(kadroSelect).in('asil', liste),
    supabase.from('kadro_hareketleri').select(kadroSelect).in('vekil', liste),
    supabase.from('tanim_ogrenim').select('id, isim').eq('aktif', true),
  ])

  const kadroRaw = [...(kadroAsil ?? []), ...(kadroVekil ?? [])]

  const calisanSonuc = yuruttuguUnvanKolonuYokMu(calisanIlk.error?.message)
    ? await supabase
        .from('calisan')
        .select('sicil_no, ad_soyad, bilgisayar_kullaniyor, th_hizmet_baslangic')
        .in('sicil_no', liste)
    : calisanIlk

  const calisanBy = new Map(
    (calisanSonuc.data ?? []).map(c => [String(c.sicil_no).trim(), c]),
  )
  type OgRow = NonNullable<typeof ogrenimRaw>[number]
  const ogrenimBy = new Map<string, OgRow[]>()
  for (const o of ogrenimRaw ?? []) {
    const sn = String(o.sicil_no).trim()
    const list = ogrenimBy.get(sn) ?? []
    list.push(o)
    ogrenimBy.set(sn, list)
  }

  const terfiBy = new Map<string, TerfiRow[]>()
  for (const t of (terfiRaw ?? []) as TerfiRow[]) {
    const sn = String(t.sicil_no).trim()
    const list = terfiBy.get(sn) ?? []
    list.push(t)
    terfiBy.set(sn, list)
  }

  const tanimOgList = sortTanimOgrenimByIsim((tanimOg ?? []).map(o => ({ id: o.id, isim: o.isim })))

  for (const sicil of liste) {
    const cal = calisanBy.get(sicil)
    const ogrenimler = ogrenimBy.get(sicil) ?? []
    const terfiler = terfiBy.get(sicil) ?? []

    const aktifKadrolar = kadroRaw.filter(k => {
      if (!kadroAktifMi(k.ayrilis_tarihi)) return false
      return (k.asil ?? '').trim() === sicil || (k.vekil ?? '').trim() === sicil
    })
    const asilKadro =
      aktifKadrolar.find(k => (k.asil ?? '').trim() === sicil) ?? aktifKadrolar[0] ?? null
    const asilMi = asilKadro ? (asilKadro.asil ?? '').trim() === sicil : true
    const unvanAdi = metin(asilKadro?.kadro_unvani ?? asilKadro?.gorev_unvani)
    const unvanId = asilKadro?.kadro_unvan_id ?? asilKadro?.gorev_unvan_id ?? null
    const kadroDerecesi = metin(asilKadro?.kadro_derecesi)

    // Asil / aynı kadro tercihli son terfi
    let terfi: TerfiRow | null = null
    if (asilKadro?.id) {
      terfi =
        terfiler.find(t => t.kadro_id === asilKadro.id && String(t.rol ?? '').toLowerCase() !== 'vekil') ??
        terfiler.find(t => t.kadro_id === asilKadro.id) ??
        null
    }
    if (!terfi) {
      terfi =
        terfiler.find(t => String(t.rol ?? '').toLowerCase() !== 'vekil') ?? terfiler[0] ?? null
    }
    if (!terfi && !cal) continue

    const kazancOg = kazancIcinOgrenimSec(ogrenimler)
    const ogrenimId = eslestirOgrenimId(kazancOg?.ogrenim_turu, tanimOgList)
    const teknisyenKariyer = teknisyenKariyerUnvanFromOgrenimRows(ogrenimler)
    const kariyerOg = mudurKariyerOgrenimKaynagi(
      ogrenimler.find(r => r.varsayilan),
      kazancOg,
    )

    out.set(sicil, {
      sicil_no: sicil,
      ad_soyad: metin(cal?.ad_soyad) ?? sicil,
      unvan_adi: unvanAdi,
      unvan_sinif: null,
      kadro_derecesi: kadroDerecesi ?? metin(terfi?.kadro_derecesi),
      ogrenim_turu: metin(kazancOg?.ogrenim_turu),
      ogrenim_id: ogrenimId,
      unvan_id: unvanId,
      kha_derece: metin(terfi?.kha_derece),
      kha_kademe: null,
      kha_tarihi: null,
      ekea_derece: null,
      ekea_kademe: null,
      ekea_tarihi: null,
      kidem_yili: metin(terfi?.kidem_yili),
      kidem_tarihi: null,
      iyi_hal_terfi_tarihi: null,
      ek_gosterge: metin(terfi?.ek_gosterge),
      ek_odeme: metin(terfi?.ek_odeme),
      oht: metin(terfi?.oht),
      yan_odeme: metin(terfi?.yan_odeme),
      yan_odeme_eksi5: metin(terfi?.yan_odeme_eksi5),
      sds_orani: metin(terfi?.sds_orani),
      terfi_id: terfi?.id ?? null,
      bilgisayar_kullaniyor: cal?.bilgisayar_kullaniyor ?? null,
      yuksek_ogrenim_var: ogrenimler.some(r => ogrenimYuksekMi(r.ogrenim_turu)),
      kadrosu_ile_ilgili: ogrenimler.some(r => r.kadrosu_ile_ilgili === true),
      teknisyen_kariyer: teknisyenKariyer,
      teknik_ogrenim: ogrenimler.some(r => r.varsayilan && r.teknik_ogrenim),
      ogrenim_meslegi: kariyerOg.meslegi ?? null,
      ogrenim_bolum: kariyerOg.bolum ?? null,
      asil_mi: asilMi,
      destek_yardimci_birim: false,
      th_hizmet_baslangic: cal?.th_hizmet_baslangic ?? null,
      yuruttugu_unvan_id:
        (cal as { yuruttugu_unvan_id?: number | null } | undefined)?.yuruttugu_unvan_id ?? null,
      kadro_rolu: asilMi ? 'Asil' : 'Vekil',
    })
  }

  return out
}

/** Tanım tabloları (kazanç/unvan/öğrenim) — tüm memur yok. */
export async function yukleKarsilastirmaKazancBaglam(supabase: Sb) {
  return yukleVekilMudurFarkBaglam(supabase)
}
