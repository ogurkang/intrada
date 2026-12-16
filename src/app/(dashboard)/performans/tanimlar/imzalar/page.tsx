import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import { performansAmirListesiYukle } from '@/lib/performans-amir-listesi'
import PerformansImzalarClient from '@/components/performans/PerformansImzalarClient'
import { performansKriterKodlari } from '@/lib/performans'
import type { Ek5TaslakKriter } from '@/lib/performans-ek5-taslak'

export default async function PerformansImzalarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : null
  const isAdmin = access ? isAdminLike(access) : false

  const amirler = await performansAmirListesiYukle(supabase)
  const siciller = amirler.map(a => a.sicil_no)
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'performans_amir_imza',
    siciller,
  )

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kriterRaw } = await (supabase as any)
    .from('performans_kriter')
    .select('kod, baslik, aciklama, aktif')
    .order('kod')

  const tumKriterler: Ek5TaslakKriter[] = ((kriterRaw ?? []) as {
    kod: number
    baslik: string
    aciklama: string | null
    aktif?: boolean
  }[])
    .filter(k => k.aktif !== false)
    .map(k => ({
      kod: Number(k.kod),
      baslik: String(k.baslik),
      aciklama: k.aciklama != null ? String(k.aciklama) : null,
    }))
    .sort((a, b) => a.kod - b.kod)

  const yoneticiKodlari = new Set(performansKriterKodlari('yonetici'))
  const yoneticiKriterler = tumKriterler.filter(k => yoneticiKodlari.has(k.kod))
  // Yönetici filtresi boşsa tüm aktif kriterlerle taslak göster (önizleme kaybolmasın)
  const taslakKriterler = yoneticiKriterler.length > 0 ? yoneticiKriterler : tumKriterler

  return (
    <PerformansImzalarClient
      amirler={amirler}
      isAdmin={isAdmin}
      auditLoglarBySicil={auditLoglarByRefId}
      taslakKriterler={taslakKriterler}
    />
  )
}
