import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import KarsilastirmaListeClient, {
  type KarsilastirmaListeSatir,
} from '@/components/hesaplama/KarsilastirmaListeClient'

export const dynamic = 'force-dynamic'

export default async function HesaplamaKarsilastirmaPage() {
  const supabase = await createClient()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('hesaplama_karsilastirma_kayit')
    .select('id, ad, created_at, updated_at, hesaplama_karsilastirma_satir(count)')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(500)

  const tabloYok =
    error &&
    (String(error.message).includes('hesaplama_karsilastirma_kayit') ||
      String(error.message).includes('schema cache'))

  const kayitlar: KarsilastirmaListeSatir[] = (
    (data ?? []) as Array<{
      id: number
      ad: string
      created_at: string
      updated_at: string
      hesaplama_karsilastirma_satir?: Array<{ count: number }> | { count: number }
    }>
  ).map(k => {
    const c = k.hesaplama_karsilastirma_satir
    const sayi = Array.isArray(c) ? Number(c[0]?.count ?? 0) : Number((c as { count?: number })?.count ?? 0)
    return {
      id: k.id,
      ad: k.ad,
      created_at: k.created_at,
      updated_at: k.updated_at,
      satir_sayisi: Number.isFinite(sayi) ? sayi : 0,
    }
  })

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'hesaplama_karsilastirma_kayit',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <KarsilastirmaListeClient
      kayitlar={kayitlar}
      auditLoglarByRefId={auditLoglarByRefId}
      tabloYokMesaj={
        tabloYok
          ? 'Kayıt tablosu henüz yok. supabase/migrations/20261214190000_hesaplama_karsilastirma_kayit.sql dosyasını çalıştırın.'
          : null
      }
    />
  )
}
