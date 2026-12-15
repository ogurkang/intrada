import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  MudurlukBirimListeSatir,
  MudurlukBirimMudurlukSecenek,
} from '@/lib/tanim-mudurluk-birim'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = any

export async function mudurlukBirimMudurlukSecenekleriYukle(
  supabase: SupabaseClient,
): Promise<MudurlukBirimMudurlukSecenek[]> {
  const sb = supabase as Sb
  const [{ data: mudlar }, { data: eslemeler }, { data: yerleskeler }] = await Promise.all([
    sb.from('tanim_mudurluk').select('id, mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
    sb.from('tanim_mudurluk_yerleske').select('mudurluk_id, yerleske_adresi_id'),
    sb.from('tanim_yerleske_adresi').select('id, yerleske_adi').eq('aktif', true),
  ])

  const yerAd = new Map<number, string>(
    (yerleskeler ?? []).map((y: { id: number; yerleske_adi: string }) => [
      Number(y.id),
      String(y.yerleske_adi),
    ]),
  )

  const yerByMud = new Map<number, { id: number; yerleske_adi: string }[]>()
  for (const e of eslemeler ?? []) {
    const mid = Number(e.mudurluk_id)
    const yid = Number(e.yerleske_adresi_id)
    const ad = yerAd.get(yid)
    if (!ad) continue
    const list = yerByMud.get(mid) ?? []
    if (!list.some(x => x.id === yid)) list.push({ id: yid, yerleske_adi: ad })
    yerByMud.set(mid, list)
  }

  return (mudlar ?? []).map((m: { id: number; mudurluk_adi: string }) => {
    const yer = yerByMud.get(Number(m.id)) ?? []
    yer.sort((a, b) => a.yerleske_adi.localeCompare(b.yerleske_adi, 'tr'))
    return {
      id: Number(m.id),
      mudurluk_adi: String(m.mudurluk_adi),
      yerleskeler: yer,
    }
  })
}

export async function mudurlukBirimListeYukle(
  supabase: SupabaseClient,
): Promise<MudurlukBirimListeSatir[]> {
  const sb = supabase as Sb
  const { data: birimler } = await sb
    .from('tanim_mudurluk_birim')
    .select('id, birim_adi, mudurluk_id, created_at')
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })

  if (!birimler?.length) return []

  const ids = birimler.map((b: { id: number }) => b.id)
  const mudIds = [...new Set(birimler.map((b: { mudurluk_id: number }) => Number(b.mudurluk_id)))]

  const [{ data: mudlar }, { data: linkler }, { data: yerleskeler }] = await Promise.all([
    sb.from('tanim_mudurluk').select('id, mudurluk_adi').in('id', mudIds),
    sb.from('tanim_mudurluk_birim_yerleske').select('birim_id, yerleske_adresi_id').in('birim_id', ids),
    sb.from('tanim_yerleske_adresi').select('id, yerleske_adi'),
  ])

  const mudAd = new Map<number, string>(
    (mudlar ?? []).map((m: { id: number; mudurluk_adi: string }) => [
      Number(m.id),
      String(m.mudurluk_adi),
    ]),
  )
  const yerAd = new Map<number, string>(
    (yerleskeler ?? []).map((y: { id: number; yerleske_adi: string }) => [
      Number(y.id),
      String(y.yerleske_adi),
    ]),
  )

  const yerIdsByBirim = new Map<number, number[]>()
  for (const l of linkler ?? []) {
    const bid = Number(l.birim_id)
    const yid = Number(l.yerleske_adresi_id)
    const list = yerIdsByBirim.get(bid) ?? []
    list.push(yid)
    yerIdsByBirim.set(bid, list)
  }

  return birimler.map(
    (b: { id: number; birim_adi: string; mudurluk_id: number; created_at: string }) => {
      const yIds = yerIdsByBirim.get(Number(b.id)) ?? []
      const adlar = yIds
        .map(id => yerAd.get(id))
        .filter((x): x is string => !!x)
        .sort((a, b) => a.localeCompare(b, 'tr'))
      return {
        id: Number(b.id),
        birim_adi: String(b.birim_adi),
        mudurluk_id: Number(b.mudurluk_id),
        mudurluk_adi: mudAd.get(Number(b.mudurluk_id)) ?? '—',
        yerleske_adlari: adlar.join(', '),
        yerleske_adresi_idler: yIds,
        created_at: String(b.created_at),
      }
    },
  )
}
