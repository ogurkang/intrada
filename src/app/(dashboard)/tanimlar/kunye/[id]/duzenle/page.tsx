import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import KunyeFormClient from '@/components/tanimlar/KunyeFormClient'
import { kunyeOku, kunyeSgkListele } from '@/lib/tanim-kunye'
import { kunyeKaydet, kunyeSgkKaydet } from '../../actions'

interface Props {
  params: Promise<{ id: string }>
}

export default async function KunyeDuzenlePage({ params }: Props) {
  const { id: idStr } = await params
  const id = parseInt(idStr, 10)
  if (!Number.isFinite(id)) notFound()

  const supabase = await createClient()
  const [{ kunye }, { kayitlar }, { data: mudurlukRaw }] = await Promise.all([
    kunyeOku(supabase),
    kunyeSgkListele(supabase),
    supabase.from('tanim_mudurluk').select('id, mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
  ])

  const secili = kayitlar.find(k => k.id === id)
  if (!secili) notFound()

  const kullanilanMudurluk: Record<number, number> = {}
  for (const kayit of kayitlar) {
    for (const m of kayit.mudurlukler) kullanilanMudurluk[m.id] = kayit.id
  }

  return (
    <KunyeFormClient
      kunye={kunye ?? { unvan: '', adres: '', tel: '', faks: '', eposta: '' }}
      mudurlukler={(mudurlukRaw ?? []).map(m => ({ id: m.id, mudurluk_adi: m.mudurluk_adi }))}
      baslangicSgk={secili}
      kullanilanMudurluk={kullanilanMudurluk}
      onKunyeKaydet={kunyeKaydet}
      onSgkKaydet={kunyeSgkKaydet}
    />
  )
}
