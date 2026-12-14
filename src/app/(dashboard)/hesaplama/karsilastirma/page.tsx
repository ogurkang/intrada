import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import type { KarsilastirmaSnapshot } from './actions'
import KarsilastirmaListeClient, {
  type KarsilastirmaListeSatir,
} from '@/components/hesaplama/KarsilastirmaListeClient'

export const dynamic = 'force-dynamic'

function kayitToplamTlFark(
  satirlar: Array<{ snapshot?: KarsilastirmaSnapshot | null } | null> | null | undefined,
): number | null {
  let tl = 0
  let tlVar = false
  for (const row of satirlar ?? []) {
    const s = row?.snapshot?.satir
    if (!s?.kiyas_unvan_id) continue
    if (s.tlToplamFark != null && Number.isFinite(s.tlToplamFark)) {
      tl += s.tlToplamFark
      tlVar = true
    }
  }
  return tlVar ? Math.round((tl + Number.EPSILON) * 100) / 100 : null
}

export default async function HesaplamaKarsilastirmaPage() {
  const supabase = await createClient()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('hesaplama_karsilastirma_kayit')
    .select('id, ad, created_at, hesaplama_karsilastirma_satir(snapshot)')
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
      hesaplama_karsilastirma_satir?: Array<{ snapshot?: KarsilastirmaSnapshot | null }> | null
    }>
  ).map(k => {
    const satirlar = k.hesaplama_karsilastirma_satir ?? []
    return {
      id: k.id,
      ad: k.ad,
      created_at: k.created_at,
      satir_sayisi: satirlar.length,
      toplam_tl_fark: kayitToplamTlFark(satirlar),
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
