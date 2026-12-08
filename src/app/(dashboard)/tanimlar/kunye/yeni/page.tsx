import { createClient } from '@/lib/supabase/server'
import KunyeFormClient, { type KunyeMudurlukSatir } from '@/components/tanimlar/KunyeFormClient'
import { kunyeOku, kunyeSgkListele } from '@/lib/tanim-kunye'
import { kunyeKaydet, kunyeSgkTopluKaydet } from '../actions'

export default async function KunyeYeniPage() {
  const supabase = await createClient()
  const [{ kunye }, { kayitlar }, { data: mudurlukRaw }] = await Promise.all([
    kunyeOku(supabase),
    kunyeSgkListele(supabase),
    supabase.from('tanim_mudurluk').select('id, mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
  ])

  const sgkByMudurluk = new Map<number, string>()
  for (const kayit of kayitlar) {
    for (const m of kayit.mudurlukler) {
      if (!sgkByMudurluk.has(m.id)) sgkByMudurluk.set(m.id, kayit.sgk_sicil_no)
    }
  }

  const mudurlukSatirlari: KunyeMudurlukSatir[] = (mudurlukRaw ?? []).map(m => ({
    mudurluk_id: m.id,
    mudurluk_adi: m.mudurluk_adi,
    sgk_sicil_no: sgkByMudurluk.get(m.id) ?? '',
  }))

  return (
    <KunyeFormClient
      kunye={kunye ?? { unvan: '', adres: '', tel: '', faks: '', eposta: '' }}
      mudurlukSatirlari={mudurlukSatirlari}
      onKunyeKaydet={kunyeKaydet}
      onSgkTopluKaydet={kunyeSgkTopluKaydet}
    />
  )
}
