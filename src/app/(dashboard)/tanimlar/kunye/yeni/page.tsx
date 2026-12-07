import { createClient } from '@/lib/supabase/server'
import KunyeFormClient from '@/components/tanimlar/KunyeFormClient'
import { kunyeOku, kunyeSgkListele } from '@/lib/tanim-kunye'
import { kunyeKaydet, kunyeSgkKaydet } from '../actions'

export default async function KunyeYeniPage() {
  const supabase = await createClient()
  const [{ kunye }, { kayitlar }, { data: mudurlukRaw }] = await Promise.all([
    kunyeOku(supabase),
    kunyeSgkListele(supabase),
    supabase.from('tanim_mudurluk').select('id, mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
  ])

  const kullanilanMudurluk: Record<number, number> = {}
  for (const kayit of kayitlar) {
    for (const m of kayit.mudurlukler) kullanilanMudurluk[m.id] = kayit.id
  }

  return (
    <KunyeFormClient
      kunye={kunye ?? { unvan: '', adres: '', tel: '', faks: '', eposta: '' }}
      mudurlukler={(mudurlukRaw ?? []).map(m => ({ id: m.id, mudurluk_adi: m.mudurluk_adi }))}
      baslangicSgk={null}
      kullanilanMudurluk={kullanilanMudurluk}
      onKunyeKaydet={kunyeKaydet}
      onSgkKaydet={kunyeSgkKaydet}
    />
  )
}
