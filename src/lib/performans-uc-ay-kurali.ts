/**
 * Performans yönetmeliği — 3 ay kuralı.
 * 01.01.2027 sonrası personel yer değiştirmelerinde, yeni birimde 3 ay dolmadan
 * değerlendirmeyi eski müdürlük amiri yapar; kişi her iki listede de görünür.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { mudurlukBazEslesir } from '@/lib/organizasyon-birim'
import { fetchAllTable } from '@/lib/supabase-sayfala'

export const PERFORMANS_UC_AY_SINIR_TARIH = '2027-01-01'

export const PERFORMANS_UC_AY_ETIKET_ESKI = '(eski amir)'
export const PERFORMANS_UC_AY_ETIKET_YENI = '(3 ay yok)'

export type PerformansUcAyKayit = {
  sicil_no: string
  eski_mudurluk: string
  yeni_mudurluk: string
  islem_tarihi: string
  uc_ay_bitis: string
  hareket_tipi: string | null
}

type HareketSatir = {
  id: number
  sicil_no: string
  hareket_tipi: string | null
  yururluk_tarihi: string | null
  kayit_tarihi: string | null
  eski_gorev_yeri: string | null
  yeni_gorev_yeri: string | null
}

function normMud(s: string | null | undefined): string {
  return String(s ?? '').trim().replace(/\s+/g, ' ')
}

function tarihGun(iso: string | null | undefined): string | null {
  const t = String(iso ?? '').trim().slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : null
}

function ucAySonrasi(isoGun: string): string {
  const d = new Date(`${isoGun}T00:00:00`)
  d.setMonth(d.getMonth() + 3)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const gun = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${gun}`
}

function islemTarihi(h: HareketSatir): string | null {
  return tarihGun(h.yururluk_tarihi) ?? tarihGun(h.kayit_tarihi)
}

/** Bugün (veya verilen referans) itibarıyla 3 ayı dolmamış yer değiştirmeler. */
export async function performansUcAyKuraliYukle(
  supabase: SupabaseClient,
  opts?: { referansTarih?: string },
): Promise<Map<string, PerformansUcAyKayit>> {
  const referans = tarihGun(opts?.referansTarih) ?? new Date().toISOString().slice(0, 10)

  const { data: hareketler, error } = await fetchAllTable<HareketSatir>(
    supabase,
    'personel_hareketleri',
    'id, sicil_no, hareket_tipi, yururluk_tarihi, kayit_tarihi, eski_gorev_yeri, yeni_gorev_yeri',
    { orderColumn: 'id' },
  )
  if (error) {
    console.error('[performans-uc-ay]', error)
  }

  const adaylar: (HareketSatir & { islem: string })[] = []
  for (const h of hareketler) {
    const eski = normMud(h.eski_gorev_yeri)
    const yeni = normMud(h.yeni_gorev_yeri)
    if (!eski || !yeni) continue
    if (eski.toLocaleLowerCase('tr-TR') === yeni.toLocaleLowerCase('tr-TR')) continue
    const islem = islemTarihi(h)
    if (!islem || islem < PERFORMANS_UC_AY_SINIR_TARIH) continue
    adaylar.push({ ...h, islem })
  }

  // Sicil başına en güncel işlem
  const sonBySicil = new Map<string, HareketSatir & { islem: string }>()
  for (const h of adaylar) {
    const sicil = String(h.sicil_no ?? '').trim()
    if (!sicil) continue
    const onceki = sonBySicil.get(sicil)
    if (
      !onceki ||
      h.islem > onceki.islem ||
      (h.islem === onceki.islem && h.id > onceki.id)
    ) {
      sonBySicil.set(sicil, h)
    }
  }

  const map = new Map<string, PerformansUcAyKayit>()
  for (const [sicil, h] of sonBySicil) {
    const bitis = ucAySonrasi(h.islem)
    if (bitis <= referans) continue
    map.set(sicil, {
      sicil_no: sicil,
      eski_mudurluk: normMud(h.eski_gorev_yeri),
      yeni_mudurluk: normMud(h.yeni_gorev_yeri),
      islem_tarihi: h.islem,
      uc_ay_bitis: bitis,
      hareket_tipi: h.hareket_tipi,
    })
  }
  return map
}

export function performansUcAyMudurlukRolu(
  kayit: PerformansUcAyKayit,
  mudurlukAdi: string | null | undefined,
): 'eski' | 'yeni' | null {
  const m = normMud(mudurlukAdi)
  if (!m) return null
  if (mudurlukBazEslesir(m, kayit.eski_mudurluk)) return 'eski'
  if (mudurlukBazEslesir(m, kayit.yeni_mudurluk)) return 'yeni'
  return null
}

export function performansUcAyListeEtiketi(
  rol: 'eski' | 'yeni' | null,
): string | null {
  if (rol === 'eski') return PERFORMANS_UC_AY_ETIKET_ESKI
  if (rol === 'yeni') return PERFORMANS_UC_AY_ETIKET_YENI
  return null
}

/** Seçili müdürlük listesine 3 ay kuralıyla dahil mi? */
export function performansUcAyListedeMi(
  kayit: PerformansUcAyKayit | undefined | null,
  mudurlukAdi: string | null | undefined,
): boolean {
  if (!kayit) return false
  return performansUcAyMudurlukRolu(kayit, mudurlukAdi) != null
}
