import type { createClient } from '@/lib/supabase/server'

/** İzin / izin hakkı yazmadan önce: bakiye mekanizması veritabanında kurulu ve açık mı?
 * Doğrulanamazsa (migration yok, sorgu hatası) false döner; çağıran hiçbir şey yazmaz. */
export async function izinAltyapisiHazir(supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  const { data, error } = await supabase.rpc('izin_bakiye_hazir')
  return !error && data === true
}
