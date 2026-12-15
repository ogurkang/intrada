import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import MudurlukBirimleriListeClient from '@/components/tanimlar/MudurlukBirimleriListeClient'
import { mudurlukBirimListeYukle } from '@/lib/tanim-mudurluk-birim-yukle'

export const dynamic = 'force-dynamic'

export default async function MudurlukBirimleriPage() {
  const supabase = await createClient()
  const satirlar = await mudurlukBirimListeYukle(supabase)
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'tanim_mudurluk_birim',
    satirlar.map(s => String(s.id)),
  )

  return (
    <MudurlukBirimleriListeClient satirlar={satirlar} auditLoglarByRefId={auditLoglarByRefId} />
  )
}
