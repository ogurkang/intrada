'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdabelYazma } from '@/lib/adabel-erisim'

const SAYFA = '/adabel/tanimlar/gorev'

function isimTemizle(v: string): string {
  return String(v ?? '')
    .trim()
    .replace(/\s+/g, ' ')
}

export async function adabelGorevEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }
  const isim = isimTemizle(String(formData.get('isim') ?? ''))
  if (!isim) return { hata: 'Görev adı boş bırakılamaz.' }

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from('tanim_adabel_gorev').insert({ isim, aktif: true })
  if (error) {
    if (String(error.message).includes('idx_tanim_adabel_gorev_isim_benzersiz') || error.code === '23505') {
      return { hata: 'Bu görev adı zaten tanımlı.' }
    }
    return { hata: error.message }
  }
  revalidatePath(SAYFA)
  revalidatePath('/firma-calisanlar')
  return {}
}

export async function adabelGorevTopluEkle(
  isimler: string[],
): Promise<{ hata?: string; eklenen?: number; atlanan?: number }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }

  const temiz: string[] = []
  const seen = new Set<string>()
  for (const ham of isimler ?? []) {
    const isim = isimTemizle(ham)
    if (!isim) continue
    const key = isim.toLocaleLowerCase('tr-TR')
    if (seen.has(key)) continue
    seen.add(key)
    temiz.push(isim)
  }
  if (!temiz.length) return { hata: 'Eklenecek görev adı yok.' }

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const { data: mevcutlar, error: okumaHata } = await sb
    .from('tanim_adabel_gorev')
    .select('isim')
  if (okumaHata) return { hata: okumaHata.message }

  const mevcutSet = new Set(
    ((mevcutlar ?? []) as { isim: string }[]).map(r =>
      String(r.isim ?? '')
        .trim()
        .toLocaleLowerCase('tr-TR'),
    ),
  )

  const eklenecek = temiz.filter(isim => !mevcutSet.has(isim.toLocaleLowerCase('tr-TR')))
  const atlanan = temiz.length - eklenecek.length
  if (!eklenecek.length) {
    return { hata: 'Girilen adların tümü zaten tanımlı.', eklenen: 0, atlanan }
  }

  const { error } = await sb.from('tanim_adabel_gorev').insert(
    eklenecek.map(isim => ({ isim, aktif: true })),
  )
  if (error) {
    if (String(error.message).includes('idx_tanim_adabel_gorev_isim_benzersiz') || error.code === '23505') {
      return { hata: 'Bazı görev adları çakıştı; listeyi yenileyip tekrar deneyin.' }
    }
    return { hata: error.message }
  }

  revalidatePath(SAYFA)
  revalidatePath(`${SAYFA}/ekle`)
  revalidatePath('/firma-calisanlar')
  return { eklenen: eklenecek.length, atlanan }
}

export async function adabelGorevGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }
  const isim = isimTemizle(String(formData.get('isim') ?? ''))
  if (!isim) return { hata: 'Görev adı boş bırakılamaz.' }

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from('tanim_adabel_gorev').update({ isim }).eq('id', id)
  if (error) {
    if (String(error.message).includes('idx_tanim_adabel_gorev_isim_benzersiz') || error.code === '23505') {
      return { hata: 'Bu görev adı zaten tanımlı.' }
    }
    return { hata: error.message }
  }
  revalidatePath(SAYFA)
  revalidatePath('/firma-calisanlar')
  return {}
}

export async function adabelGorevToggleAktif(
  id: number,
  mevcutAktif: boolean,
): Promise<{ hata?: string }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from('tanim_adabel_gorev')
    .update({ aktif: !mevcutAktif })
    .eq('id', id)
  if (error) return { hata: error.message }
  revalidatePath(SAYFA)
  revalidatePath('/firma-calisanlar')
  return {}
}
