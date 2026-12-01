import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike, type AppAccess } from '@/lib/app-access'
import { menuModulAcik } from '@/lib/menu-yetki'

export function adabelYazabilir(access: AppAccess): boolean {
  if (isAdminLike(access)) return true
  if (access.mode === 'adabel_yonetici') return true
  if (access.mode === 'kullanici') return menuModulAcik('adabelYonetimi', access.menuIzinleri)
  return false
}

/** ADABEL Tanımlar (görev vb.) yazma: yönetici, ADABEL yöneticisi veya ADABEL menü izni. */
export async function requireAdabelYazma(): Promise<{ ok: true } | { ok: false; hata: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, hata: 'Oturum gerekli.' }
  const access = await getAppAccess(supabase, user.id)
  if (!adabelYazabilir(access)) {
    return { ok: false, hata: 'Bu işlem için ADABEL düzenleme yetkisi yok.' }
  }
  return { ok: true }
}
