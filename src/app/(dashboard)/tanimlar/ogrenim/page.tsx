import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import BasitTanimClient from '@/components/tanimlar/BasitTanimClient'
import { sortTanimOgrenimByIsim } from '@/lib/ogrenim-sira'
import { ogrenimEkle, ogrenimGuncelle, ogrenimToggleAktif } from './actions'
import type { Tables } from '@/types/database'

type Ogrenim = Tables<'tanim_ogrenim'>

export default async function OgrenimPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('tanim_ogrenim').select('*')

  const kayitlar: Ogrenim[] = sortTanimOgrenimByIsim(data ?? [])
  const ids = kayitlar.map(r => String(r.id))
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(supabase, 'tanim_ogrenim', ids)

  return (
    <>
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          Veri yüklenirken hata: {error.message}
        </div>
      )}
      <BasitTanimClient<Ogrenim>
        baslik="Öğrenim Düzeyleri"
        data={kayitlar}
        nameField="isim"
        nameLabel="Öğrenim Adı"
        auditLoglarByRefId={auditLoglarByRefId}
        onAdd={ogrenimEkle}
        onUpdate={ogrenimGuncelle}
        onToggle={ogrenimToggleAktif}
      />
    </>
  )
}
