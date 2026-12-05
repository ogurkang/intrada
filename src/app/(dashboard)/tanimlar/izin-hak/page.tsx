import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import IzinHakClient from '@/components/tanimlar/IzinHakClient'
import { izinHakEkle, izinHakGuncelle, izinHakToggleDurum } from './actions'
import type { Tables } from '@/types/database'

type IzinHak = Tables<'tanim_izin_hak'>

export default async function IzinHakPage() {
  const supabase = await createClient()

  const [{ data: haklar, error }, { data: statuRaw }] = await Promise.all([
    supabase.from('tanim_izin_hak').select('*').order('sira_no', { nullsFirst: false }).order('statu'),
    supabase.from('tanim_statu').select('statu_adi').eq('aktif', true).order('statu_adi'),
  ])

  const statuler = (statuRaw ?? []).map(s => s.statu_adi)
  const kayitlar = (haklar ?? []) as IzinHak[]
  const ids = kayitlar.map(r => String(r.id))
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(supabase, 'tanim_izin_hak', ids)

  return (
    <>
      {error && <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">Veri yüklenirken hata: {error.message}</div>}
      <IzinHakClient
        data={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        statuler={statuler}
        onAdd={izinHakEkle}
        onUpdate={izinHakGuncelle}
        onToggle={izinHakToggleDurum}
      />
    </>
  )
}
