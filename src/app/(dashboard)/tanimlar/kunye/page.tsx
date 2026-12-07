import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import KunyeTanimClient from '@/components/tanimlar/KunyeTanimClient'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import { kunyeOku, kunyeSgkListele } from '@/lib/tanim-kunye'
import { kunyeSgkSil, kunyeTumunuTemizle } from './actions'

export default async function KunyePage({
  searchParams,
}: {
  searchParams: Promise<{ temizle?: string }>
}) {
  const sp = await searchParams
  if (sp.temizle === '1') {
    await kunyeTumunuTemizle()
    redirect('/tanimlar/kunye')
  }

  const supabase = await createClient()
  const [{ kunye, hata: kunyeHata }, { kayitlar, hata: sgkHata }] = await Promise.all([
    kunyeOku(supabase),
    kunyeSgkListele(supabase),
  ])

  const tabloHatasi = kunyeHata || sgkHata
    ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
    : null

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'tanim_kunye_sgk',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <KunyeTanimClient
      kunye={kunye ?? { unvan: '', adres: '', tel: '', faks: '', eposta: '' }}
      sgkKayitlari={kayitlar}
      auditLoglarByRefId={auditLoglarByRefId}
      tabloHatasi={tabloHatasi}
      onSgkSil={kunyeSgkSil}
    />
  )
}
