import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, type AppAccess } from '@/lib/app-access'

export type BildirimOturum = {
  supabase: Awaited<ReturnType<typeof createClient>>
  userId: string
  access: AppAccess
}

/**
 * ACİL-01 yönetici: yalnız doğrulanmış admin profili.
 * Canlı tabandaki getAppAccess profil yok / sorgu başarısız iken `full` döner.
 * `full` ve isAdminLike burada yönetici sayılmaz. A01 paketi taşınmaz.
 */
export function bildirimYoneticiMi(access: AppAccess): boolean {
  return access.mode === 'admin'
}

/** Oturumsuz sayfa varsayılanı. `full` kullanılmaz. */
export function bildirimSayfaErisimAl(userVar: boolean, access: AppAccess | null): AppAccess {
  if (!userVar || !access) return { mode: 'blocked', sicilNo: null }
  if (access.mode === 'full') return { mode: 'blocked', sicilNo: null }
  return access
}

/** Oturum + profil. Pasif, profilsiz ve sorgu başarısız hesap reddedilir. */
export async function bildirimOturumAl(): Promise<BildirimOturum | { hata: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }
  const ham = await getAppAccess(supabase, user.id)
  const access = bildirimSayfaErisimAl(true, ham)
  if (access.mode === 'blocked') return { hata: 'Hesap erişimi kapalı.' }
  if (access.mode !== 'admin' && access.mode !== 'kullanici') {
    return { hata: 'Bu işlem için yetkiniz yok.' }
  }
  return { supabase, userId: user.id, access }
}

/** Kullanıcı rolünde kendi sicil; yönetici için null (tüm kayıtlar). Yetkisiz rol için boş dize. */
export function bildirimKullaniciSicilFiltresi(access: AppAccess): string | null {
  if (bildirimYoneticiMi(access)) return null
  if (access.mode === 'kullanici') return access.sicilNo.trim() || '__yok__'
  return '__yok__'
}

export function bildirimKayitErisimVar(access: AppAccess, kayitSicil: string | null | undefined): boolean {
  if (bildirimYoneticiMi(access)) return true
  if (access.mode !== 'kullanici') return false
  const kendi = access.sicilNo.trim()
  if (!kendi) return false
  return kendi === String(kayitSicil ?? '').trim()
}

export function bildirimKullaniciYazabilir(access: AppAccess): boolean {
  if (bildirimYoneticiMi(access)) return true
  return access.mode === 'kullanici' && Boolean(access.sicilNo.trim())
}

export async function requireBildirimAdminSayfa(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) notFound()
  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  if (!bildirimYoneticiMi(access)) notFound()
}

/** Kullanıcı (kendi sicili) veya yönetici. Pasif, profilsiz yetkisiz roller 404. */
export async function requireBildirimKullaniciVeyaAdminSayfa(): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) notFound()
  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  if (bildirimYoneticiMi(access)) return
  if (access.mode === 'kullanici' && access.sicilNo.trim()) return
  notFound()
}

export async function requireBildirimAdminIslem(): Promise<{ hata: string } | null> {
  const oturum = await bildirimOturumAl()
  if ('hata' in oturum) return { hata: oturum.hata }
  if (!bildirimYoneticiMi(oturum.access)) return { hata: 'Bu işlem için yetkiniz yok.' }
  return null
}

export async function requireBildirimKayitErisim(
  kayitSicil: string | null | undefined,
): Promise<{ hata: string } | null> {
  const oturum = await bildirimOturumAl()
  if ('hata' in oturum) return { hata: oturum.hata }
  if (!bildirimKayitErisimVar(oturum.access, kayitSicil)) {
    return { hata: 'Bu işlem için yetkiniz yok.' }
  }
  return null
}
