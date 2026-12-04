import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { unstable_cache } from 'next/cache'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import { askerlikTarihGoster } from '@/lib/askerlik-suresi'
import { fetchAllCalisan, fetchAllPaged } from '@/lib/supabase-sayfala'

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
 * Askerlik süreleri geçici ekranında bekleyen mi?
 * Durum yok/«—» → bekler. Muaf → tamam. Tarih gereken durumlarda BT+TT dolu değilse bekler.
 * Kaydedilen (tam) kayıtlar listeden düşer.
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

/** Aktif tüm personelde askerlik bilgisi eksik olanlar (kaydedilenler hariç). */
export async function yukleAskerlikSureleriBekleyenler(
  supabase: SupabaseClient<Database>,
): Promise<AskerlikSureSatir[]> {
  const [{ data: calisanRaw }, { data: phRaw }] = await Promise.all([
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
  ])

  const sonAyrilis = sonAyrilisHaritasiOlustur(phRaw ?? [])

  return filterOutGodmodeCalisan(calisanRaw ?? [])
    .filter(c => personelAktifMi(sonAyrilis.get(c.sicil_no)))
    .filter(c => askerlikSureBekliyor(c))
    .map(c => ({
      sicil_no: c.sicil_no,
      public_id: c.public_id,
      ad_soyad: c.ad_soyad,
      tckn: c.tckn ?? null,
      cinsiyet: c.cinsiyet ?? null,
      askerlik_durumu: c.askerlik_durumu ?? null,
      askerlik_baslama_tarihi: c.askerlik_baslama_tarihi ?? null,
      askerlik_terhis_tarihi: c.askerlik_terhis_tarihi ?? null,
    }))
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
