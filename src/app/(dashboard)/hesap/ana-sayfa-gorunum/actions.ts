'use server'

import { revalidatePath, revalidateTag } from 'next/cache'
import { getAppAccess } from '@/lib/app-access'
import { createClient } from '@/lib/supabase/server'

export type AnaSayfaGorunum = 'detayli' | 'ozet'

export async function anaSayfaGorunumKaydet(
  gorunum: AnaSayfaGorunum,
): Promise<{ ok: true } | { ok: false; hata: string }> {
  if (gorunum !== 'detayli' && gorunum !== 'ozet') {
    return { ok: false, hata: 'Geçersiz görünüm.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, hata: 'Oturum bulunamadı.' }

  const access = await getAppAccess(supabase, user.id)
  if (access.mode !== 'kullanici') {
    return { ok: false, hata: 'Bu görünüm tercihi yalnızca kullanıcı rolü içindir.' }
  }

  const { error } = await supabase
    .from('app_profiles')
    .update({
      ana_sayfa_gorunum: gorunum,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)

  if (error) {
    console.error('[ana-sayfa-gorunum]', error.message)
    return { ok: false, hata: 'Tercih kaydedilemedi.' }
  }

  revalidateTag(`dashboard-user-${user.id}`, { expire: 0 })
  revalidatePath('/')
  return { ok: true }
}
