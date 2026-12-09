import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import AskerlikSureleriClient from '@/components/personel/AskerlikSureleriClient'
import { yukleAskerlikSureleriBekleyenler } from '@/lib/askerlik-sureleri-data'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import { askerlikSureleriSatirKaydet, askerlikSureleriTopluKaydet } from './actions'

export default async function AskerlikSureleriPage() {
  const supabase = await createClient()
  const data = await yukleAskerlikSureleriBekleyenler(supabase)
  if (!data.length) redirect('/personel')

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'calisan',
    data.map(r => r.sicil_no),
    'kişisel bilgiler',
  )

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/personel" className="hover:text-slate-800 transition-colors">
          Çalışanlar
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-slate-800 font-medium">Askerlik Süreleri</span>
      </nav>

      <AskerlikSureleriClient
        data={data}
        auditLoglarByRefId={auditLoglarByRefId}
        onSatirKaydet={askerlikSureleriSatirKaydet}
        onTopluKaydet={askerlikSureleriTopluKaydet}
      />
    </div>
  )
}
