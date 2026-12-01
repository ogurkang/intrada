import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { unstable_cache } from 'next/cache'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import { fetchAllCalisan, fetchAllPaged } from '@/lib/supabase-sayfala'
import { secilenKadroSatirAsil } from '@/lib/kadro-statu-sec'
import type { KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'
import { etiketAnahtari } from '@/lib/rapor-statuye-gore-cinsiyet'
import { TANIMSIZ_STATU_ETIKET, hazirlaStatuSirali, karsilastirStatuSonraSicilAd } from '@/lib/statu-liste-siralama'

export type KadroDereceSureSatir = {
  sicil_no: string
  public_id: string
  ad_soyad: string
  tckn: string | null
  gorev_turu: string | null
  kadro_derece_suresi_yil: number
  kadro_derece_suresi_ay: number
  kadro_derece_suresi_gun: number
  statuEtiket: string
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
  const e = etiket.trim().toLocaleLowerCase('tr-TR')
  return e === 'memur'
}

export async function yukleKadroDereceSureBekleyenler(
  supabase: SupabaseClient<Database>,
): Promise<{ data: KadroDereceSureSatir[]; statuSirali: string[] }> {
  const D = new Date().toISOString().slice(0, 10)
  const [{ data: calisanRaw }, { data: phRaw }, { data: tanimStatuRaw }] = await Promise.all([
    fetchAllCalisan<{
      sicil_no: string
      public_id: string
      ad_soyad: string
      tckn: string | null
      gorev_turu: string | null
      kadro_derece_suresi_yil: number
      kadro_derece_suresi_ay: number
      kadro_derece_suresi_gun: number
      kadro_derece_suresi_giris_tamam: boolean | null
    }>(
      supabase,
      'sicil_no, public_id, ad_soyad, tckn, gorev_turu, kadro_derece_suresi_yil, kadro_derece_suresi_ay, kadro_derece_suresi_gun, kadro_derece_suresi_giris_tamam',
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
  const { statuSirali, etiketler } = hazirlaStatuSirali(tanimStatuRaw ?? [])

  const aday = filterOutGodmodeCalisan(calisanRaw ?? []).filter(
    c => personelAktifMi(sonAyrilis.get(c.sicil_no)) && !c.kadro_derece_suresi_giris_tamam,
  )

  const kadroByAsil = new Map<string, KadroRaporRow[]>()
  for (const part of chunk(aday.map(c => c.sicil_no), 120)) {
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

  const data = aday
    .map(c => {
      const rows = kadroByAsil.get(c.sicil_no) ?? []
      const sec = secilenKadroSatirAsil(rows, D)
      if (!sec) return null
      const raw = sec.statu
      const statuEtiket = etiketAnahtari(etiketler, raw) || TANIMSIZ_STATU_ETIKET
      if (!memurMu(raw, statuEtiket)) return null
      return {
        sicil_no: c.sicil_no,
        public_id: c.public_id,
        ad_soyad: c.ad_soyad,
        tckn: c.tckn ?? null,
        gorev_turu: c.gorev_turu ?? null,
        kadro_derece_suresi_yil: c.kadro_derece_suresi_yil ?? 0,
        kadro_derece_suresi_ay: c.kadro_derece_suresi_ay ?? 0,
        kadro_derece_suresi_gun: c.kadro_derece_suresi_gun ?? 0,
        statuEtiket,
      }
    })
    .filter((x): x is KadroDereceSureSatir => x !== null)
    .sort((a, b) =>
      karsilastirStatuSonraSicilAd(
        { statuEtiket: a.statuEtiket, sicil_no: a.sicil_no, ad_soyad: a.ad_soyad },
        { statuEtiket: b.statuEtiket, sicil_no: b.sicil_no, ad_soyad: b.ad_soyad },
        statuSirali,
      ),
    )

  return { data, statuSirali }
}

export async function kadroDereceSureMenuAcikMi(): Promise<boolean> {
  return unstable_cache(
    async () => {
      const { data } = await yukleKadroDereceSureBekleyenler(
        createServiceRoleClient() as SupabaseClient<Database>,
      )
      return data.length > 0
    },
    ['kadro-derece-sure-menu-acik'],
    { revalidate: 900, tags: ['kadro-derece-sure'] },
  )()
}
