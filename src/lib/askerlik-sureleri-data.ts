import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { unstable_cache } from 'next/cache'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import { askerlikTarihGoster } from '@/lib/askerlik-suresi'
import { fetchAllCalisan, fetchAllPaged } from '@/lib/supabase-sayfala'
import { secilenKadroSatirAsil } from '@/lib/kadro-statu-sec'
import type { KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'
import { etiketAnahtari } from '@/lib/rapor-statuye-gore-cinsiyet'
import { hazirlaStatuSirali } from '@/lib/statu-liste-siralama'

export type AskerlikSureSatir = {
  sicil_no: string
  public_id: string
  ad_soyad: string
  tckn: string | null
  cinsiyet: string | null
  askerlik_durumu: string | null
  askerlik_baslama_tarihi: string | null
  askerlik_terhis_tarihi: string | null
}

/**
 * Listeye alınacak mı? Durum yoksa veya tarih gereken durumlarda BT/TT eksikse bekler.
 * Muaf (tarih gerekmez) ve BT+TT dolu kayıtlar listeden düşer.
 */
export function askerlikSureBekliyor(p: {
  cinsiyet?: string | null
  askerlik_durumu?: string | null
  askerlik_baslama_tarihi?: string | null
  askerlik_terhis_tarihi?: string | null
}): boolean {
  const durum = String(p.askerlik_durumu ?? '').trim()
  const bas = String(p.askerlik_baslama_tarihi ?? '').trim().slice(0, 10)
  const ter = String(p.askerlik_terhis_tarihi ?? '').trim().slice(0, 10)
  if (!durum || durum === '—') return true
  if (!askerlikTarihGoster(durum)) return false
  return !bas || !ter
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}

function memurMu(rawStatu: string | null | undefined, etiket: string): boolean {
  const raw = String(rawStatu ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (raw === 'memur') return true
  return etiket.trim().toLocaleLowerCase('tr-TR') === 'memur'
}

/** Aktif memur kadrolu personelden askerlik bilgisi eksik olanlar (bekleyen backlog). */
export async function yukleAskerlikSureleriBekleyenler(
  supabase: SupabaseClient<Database>,
): Promise<AskerlikSureSatir[]> {
  const D = new Date().toISOString().slice(0, 10)
  const [{ data: calisanRaw }, { data: phRaw }, { data: tanimStatuRaw }] = await Promise.all([
    fetchAllCalisan<{
      sicil_no: string
      public_id: string
      ad_soyad: string
      tckn: string | null
      cinsiyet: string | null
      askerlik_durumu: string | null
      askerlik_baslama_tarihi: string | null
      askerlik_terhis_tarihi: string | null
    }>(
      supabase,
      'sicil_no, public_id, ad_soyad, tckn, cinsiyet, askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi',
    ),
    fetchAllPaged<{ sicil_no: string; ayrilis_tarihi: string | null; ayrilis_nedeni: string | null }>((from, to) =>
      supabase
        .from('personel_hareketleri')
        .select('sicil_no, ayrilis_tarihi, ayrilis_nedeni')
        .order('yururluk_tarihi', { ascending: false })
        .range(from, to),
    ),
    supabase.from('tanim_statu').select('statu_adi, sira_no').eq('aktif', true),
  ])

  const sonAyrilis = sonAyrilisHaritasiOlustur(phRaw ?? [])
  const { etiketler } = hazirlaStatuSirali(tanimStatuRaw ?? [])

  const aday = filterOutGodmodeCalisan(calisanRaw ?? []).filter(c =>
    personelAktifMi(sonAyrilis.get(c.sicil_no)),
  )

  const kadroByAsil = new Map<string, KadroRaporRow[]>()
  for (const part of chunk(
    aday.map(c => c.sicil_no),
    120,
  )) {
    if (!part.length) continue
    const { data: kRows } = await supabase
      .from('kadro_hareketleri')
      .select('asil, statu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu')
      .in('asil', part)
    for (const r of kRows ?? []) {
      if (!r.asil) continue
      const list = kadroByAsil.get(r.asil) ?? []
      list.push(r as KadroRaporRow)
      kadroByAsil.set(r.asil, list)
    }
  }

  return aday
    .map(c => {
      const rows = kadroByAsil.get(c.sicil_no) ?? []
      const sec = secilenKadroSatirAsil(rows, D)
      if (!sec) return null
      const raw = sec.statu
      const statuEtiket = etiketAnahtari(etiketler, raw) || ''
      if (!memurMu(raw, statuEtiket)) return null
      return {
        sicil_no: c.sicil_no,
        public_id: c.public_id,
        ad_soyad: c.ad_soyad,
        tckn: c.tckn ?? null,
        cinsiyet: c.cinsiyet ?? null,
        askerlik_durumu: c.askerlik_durumu ?? null,
        askerlik_baslama_tarihi: c.askerlik_baslama_tarihi ?? null,
        askerlik_terhis_tarihi: c.askerlik_terhis_tarihi ?? null,
      }
    })
    .filter((x): x is AskerlikSureSatir => x !== null)
    .filter(askerlikSureBekliyor)
    .sort((a, b) => a.ad_soyad.localeCompare(b.ad_soyad, 'tr'))
}

export async function askerlikSureleriMenuAcikMi(): Promise<boolean> {
  return unstable_cache(
    async () => {
      const liste = await yukleAskerlikSureleriBekleyenler(
        createServiceRoleClient() as SupabaseClient<Database>,
      )
      return liste.length > 0
    },
    ['askerlik-sureleri-menu-acik'],
    { revalidate: 900, tags: ['askerlik-sureleri'] },
  )()
}
