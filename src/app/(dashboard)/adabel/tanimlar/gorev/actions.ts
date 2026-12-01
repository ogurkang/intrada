'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { requireAdabelYazma } from '@/lib/adabel-erisim'

const SAYFA = '/adabel/tanimlar/gorev'

export async function adabelGorevEkle(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }
  const isim = String(formData.get('isim') ?? '').trim()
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

export async function adabelGorevGuncelle(id: number, formData: FormData): Promise<{ hata?: string }> {
  const g = await requireAdabelYazma()
  if (!g.ok) return { hata: g.hata }
  const isim = String(formData.get('isim') ?? '').trim()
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
