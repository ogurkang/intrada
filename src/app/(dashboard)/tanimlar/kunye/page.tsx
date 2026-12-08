import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import KunyeTanimClient from '@/components/tanimlar/KunyeTanimClient'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import { kunyeOku, kunyeSgkListele } from '@/lib/tanim-kunye'
import { kunyeTumunuTemizle } from './actions'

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
  const [{ kunye, hata: kunyeHata }, { kayitlar, hata: sgkHata }, { count: mudurlukSayisi }] =
    await Promise.all([
      kunyeOku(supabase),
      kunyeSgkListele(supabase),
      supabase
        .from('tanim_mudurluk')
        .select('*', { count: 'exact', head: true })
        .eq('aktif', true),
    ])

  const tabloHatasi = kunyeHata || sgkHata
    ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
    : null

  const [kurumAudit, sgkAudit] = await Promise.all([
    loadAuditLoglarGroupedByRefId(supabase, 'tanim_kunye', ['1']),
    loadAuditLoglarGroupedByRefId(
      supabase,
      'tanim_kunye_sgk',
      kayitlar.map(k => String(k.id)),
    ),
  ])

  return (
    <KunyeTanimClient
      kunye={kunye ?? { unvan: '', adres: '', tel: '', faks: '', eposta: '' }}
      sgkKayitlari={kayitlar}
      mudurlukSayisi={mudurlukSayisi ?? 0}
      auditLoglarByRefId={{ ...kurumAudit, ...sgkAudit }}
      tabloHatasi={tabloHatasi}
    />
  )
}
