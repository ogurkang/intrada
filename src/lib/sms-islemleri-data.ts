import { fetchAllCalisan, fetchAllFirmaCalisanlar, fetchAllKadroHareketleri, fetchAllPaged } from '@/lib/supabase-sayfala'
import type { SupabaseClient } from '@supabase/supabase-js'
import { filterOutGodmodeCalisan, godmodeSicilSet } from '@/lib/godmode-calisan'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import { isFirmaCalisanAktif } from '@/lib/firma-calisan-durum'
import { FIRMA_STATU_ETIKET } from '@/lib/firma-statu-etiket'
import {
  kadroBaslangic,
  kadroSatirAktifMi,
  etiketAnahtari,
  type KadroRaporRow,
} from '@/lib/rapor-statuye-gore-cinsiyet'
import { fetchSmsAyar, smsAyarHazirMi, smsOriginatorListesi, type SmsAyarRow } from '@/lib/sms-ayar'
import { fetchSmsSablonlari } from '@/lib/sms-sablon'
import { gsmNormalize } from '@/lib/sms-mesajpaketi'
import type { SmsPersonelSatir, SmsBebekSatir, SmsSablonSecenek } from '@/lib/sms-islemleri-tipleri'

export interface SmsIslemleriVeri {
  personeller: SmsPersonelSatir[]
  bebekler: SmsBebekSatir[]
  sablonlar: SmsSablonSecenek[]
  originatorlar: string[]
  gonderimAcik: boolean
  ayar: SmsAyarRow | null
}

interface CocukKaydi {
  ad_soyad?: string
  dogum_tarihi?: string
}

export async function fetchSmsIslemleriVeri(supabase: SupabaseClient): Promise<SmsIslemleriVeri> {
  const D = new Date().toISOString().slice(0, 10)

  const [
    { data: calisanRaw },
    { data: firmaRaw },
    { data: kadroRaw },
    { data: phRaw },
    { data: statuRaw },
    { data: aileRaw },
    ayar,
    sablonlar,
  ] = await Promise.all([
    fetchAllCalisan<{
      sicil_no: string
      ad_soyad: string
      telefon: string | null
      dogum_tarihi: string | null
    }>(supabase, 'sicil_no, ad_soyad, telefon, dogum_tarihi'),
    fetchAllFirmaCalisanlar<{
      sicil_no: string | null
      ad_soyad: string
      telefon: string | null
      dogum_tarihi: string | null
      gorev_mudurlugu: string | null
      ayrilis_tarihi: string | null
    }>(supabase, 'sicil_no, ad_soyad, telefon, dogum_tarihi, gorev_mudurlugu, ayrilis_tarihi'),
    fetchAllKadroHareketleri(
      supabase,
      'asil, statu, gorev_mudurlugu, kadro_mudurlugu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu',
      q => q.not('asil', 'is', null),
    ),
    fetchAllPaged<{ sicil_no: string; ayrilis_tarihi: string | null; ayrilis_nedeni: string | null }>((from, to) =>
      supabase
        .from('personel_hareketleri')
        .select('sicil_no, ayrilis_tarihi, ayrilis_nedeni')
        .order('yururluk_tarihi', { ascending: false })
        .range(from, to),
    ),
    supabase.from('tanim_statu').select('statu_adi, sira_no'),
    fetchAllPaged<{ sicil_no: string; cocuklar_json: unknown }>((from, to) =>
      supabase.from('aile_bildirimi').select('sicil_no, cocuklar_json').range(from, to),
    ),
    fetchSmsAyar(supabase),
    fetchSmsSablonlari(supabase),
  ])

  const sonAyrilis = sonAyrilisHaritasiOlustur(phRaw ?? [])

  const etiketler = new Set(
    [...(statuRaw ?? [])]
      .sort((a, b) => (a.sira_no ?? 9999) - (b.sira_no ?? 9999))
      .map(t => t.statu_adi as string),
  )

  const byAsil = new Map<string, KadroRaporRow[]>()
  for (const r of kadroRaw ?? []) {
    if (!r.asil) continue
    const list = byAsil.get(r.asil) ?? []
    list.push(r as KadroRaporRow)
    byAsil.set(r.asil, list)
  }
  const kadroBilgi = new Map<string, { statu: string; mudurluk: string }>()
  for (const [sicil, rows] of byAsil) {
    const aktif = rows.filter(r => kadroSatirAktifMi(r, D))
    if (!aktif.length) continue
    const secilen = aktif.reduce((a, b) => (kadroBaslangic(a) >= kadroBaslangic(b) ? a : b))
    const statu = etiketAnahtari(etiketler, secilen.statu) || String(secilen.statu ?? '').trim()
    const mudurluk = String(secilen.gorev_mudurlugu ?? secilen.kadro_mudurlugu ?? '').trim()
    kadroBilgi.set(sicil, { statu, mudurluk })
  }

  // Aktif + geçerli telefonu olan belediye personeli
  const belediye: SmsPersonelSatir[] = filterOutGodmodeCalisan(calisanRaw ?? [])
    .filter(c => personelAktifMi(sonAyrilis.get(c.sicil_no), D))
    .map(c => {
      const k = kadroBilgi.get(c.sicil_no)
      const gsm = gsmNormalize(c.telefon)
      if (!gsm) return null
      return {
        sicil_no: c.sicil_no,
        ad_soyad: c.ad_soyad,
        telefon: gsm,
        telefon_gecerli: true,
        mudurluk: k?.mudurluk ?? '',
        statu: k?.statu ?? '',
        dogum_tarihi: c.dogum_tarihi ? String(c.dogum_tarihi).slice(0, 10) : null,
      }
    })
    .filter((p): p is SmsPersonelSatir => p != null)

  const belediyeSicil = new Set(belediye.map(p => p.sicil_no))
  const god = godmodeSicilSet()

  // Aktif + telefonu olan ADABEL personeli (belediyede aynı sicil varsa atlanır)
  const adabel: SmsPersonelSatir[] = (firmaRaw ?? [])
    .map(f => {
      const sicil = String(f.sicil_no ?? '').trim()
      if (!sicil || god.has(sicil) || belediyeSicil.has(sicil)) return null
      if (!isFirmaCalisanAktif(f.ayrilis_tarihi, D)) return null
      const gsm = gsmNormalize(f.telefon)
      if (!gsm) return null
      return {
        sicil_no: sicil,
        ad_soyad: f.ad_soyad,
        telefon: gsm,
        telefon_gecerli: true,
        mudurluk: String(f.gorev_mudurlugu ?? '').trim(),
        statu: FIRMA_STATU_ETIKET,
        dogum_tarihi: f.dogum_tarihi ? String(f.dogum_tarihi).slice(0, 10) : null,
      }
    })
    .filter((p): p is SmsPersonelSatir => p != null)

  // Aynı sicil birden fazla kaynaktan / satırdan gelebilir; listede tek kalsın (React key + görsel çoğalma)
  const personelMap = new Map<string, SmsPersonelSatir>()
  for (const p of [...belediye, ...adabel]) {
    if (!personelMap.has(p.sicil_no)) personelMap.set(p.sicil_no, p)
  }
  const personeller: SmsPersonelSatir[] = Array.from(personelMap.values()).sort((a, b) =>
    a.ad_soyad.localeCompare(b.ad_soyad, 'tr'),
  )

  const personelById = new Map(personeller.map(p => [p.sicil_no, p]))
  const bebekler: SmsBebekSatir[] = []
  for (const a of aileRaw ?? []) {
    const p = personelById.get(a.sicil_no)
    if (!p) continue
    const cocuklar = Array.isArray(a.cocuklar_json) ? (a.cocuklar_json as unknown as CocukKaydi[]) : []
    cocuklar.forEach((c, idx) => {
      const dogum = c?.dogum_tarihi ? String(c.dogum_tarihi).slice(0, 10) : ''
      if (!dogum) return
      bebekler.push({
        key: `${a.sicil_no}-${idx}`,
        sicil_no: a.sicil_no,
        ad_soyad: p.ad_soyad,
        telefon: p.telefon,
        telefon_gecerli: p.telefon_gecerli,
        cocuk_adi: String(c?.ad_soyad ?? '').trim(),
        cocuk_dogum: dogum,
      })
    })
  }

  const sablonSecenekleri: SmsSablonSecenek[] = sablonlar
    .filter(s => s.aktif)
    .map(s => ({ id: s.id, tur: s.tur, baslik: s.baslik, metin: s.metin }))

  return {
    personeller,
    bebekler,
    sablonlar: sablonSecenekleri,
    originatorlar: smsOriginatorListesi(ayar),
    gonderimAcik: smsAyarHazirMi(ayar),
    ayar,
  }
}
