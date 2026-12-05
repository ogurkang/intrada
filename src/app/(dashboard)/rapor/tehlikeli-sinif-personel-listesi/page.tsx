import TehlikeSinifiPersonelListesiClient from '@/components/rapor/TehlikeSinifiPersonelListesiClient'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { buildPersonelKonumCtx, fetchSirketYerleskeTanimSatirlari } from '@/lib/personel-gorev-konum'
import { fetchMudurlukYerleskeTanimSatirlari } from '@/lib/yerleske-adresi'
import { type KadroRaporRow } from '@/lib/rapor-statuye-gore-cinsiyet'
import { aktifPersonelTehlikeSatirlari, parseRaporPeriyot, type TehlikeSinifi } from '@/lib/rapor-tehlike-sinifi'

const MIN_YIL = 2000
const MAX_YIL = 2035

export default async function TehlikeliSinifPersonelListesiPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; p?: string; t?: string }>
}) {
  const sp = await searchParams
  const yParsed = parseInt(sp.y ?? '', 10)
  const yil = Number.isFinite(yParsed) ? Math.min(MAX_YIL, Math.max(MIN_YIL, yParsed)) : new Date().getFullYear()
  const { periyot, D, label } = parseRaporPeriyot(yil, sp.p)
  const p = periyot === 'yillik' ? 'yillik' : String(periyot)
  const seciliTehlikeler = String(sp.t ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean) as TehlikeSinifi[]
  const supabase = await createClient()
  const [{ data: mudRaw }, { data: kadroRaw }, { data: calisanRaw }, mudSatirlar, sirketSatirlar] = await Promise.all([
    supabase.from('tanim_mudurluk').select('mudurluk_adi, tehlike_sinifi').eq('aktif', true),
    fetchAllKadroHareketleri(
      supabase,
      'asil, statu, kuruma_giris_tarihi, memuriyet_tarihi, ayrilis_tarihi, durumu, kadro_mudurlugu, gorev_mudurlugu',
      q => q.not('asil', 'is', null),
    ),
    supabase.from('calisan').select('sicil_no, ad_soyad, yerleske_adresi_id, gorev_yeri, gorev_turu'),
    fetchMudurlukYerleskeTanimSatirlari(supabase),
    fetchSirketYerleskeTanimSatirlari(supabase),
  ])
  const konumCtx = buildPersonelKonumCtx(mudSatirlar, sirketSatirlar)
  const tehlikeByMudurluk = new Map<string, TehlikeSinifi>()
  for (const m of mudRaw ?? []) tehlikeByMudurluk.set(m.mudurluk_adi, (m.tehlike_sinifi as TehlikeSinifi) ?? 'Az Tehlikeli')
  const calisanBySicil = new Map<
    string,
    { ad_soyad: string; yerleske_adresi_id?: number | null; gorev_yeri?: string | null; gorev_turu?: string | null }
  >()
  for (const c of calisanRaw ?? []) {
    calisanBySicil.set(c.sicil_no, {
      ad_soyad: c.ad_soyad,
      yerleske_adresi_id: c.yerleske_adresi_id,
      gorev_yeri: c.gorev_yeri,
      gorev_turu: c.gorev_turu,
    })
  }
  const tehlikeSira: Record<TehlikeSinifi, number> = {
    'Az Tehlikeli': 1,
    Tehlikeli: 2,
    'Çok Tehlikeli': 3,
  }
  const satirlar = aktifPersonelTehlikeSatirlari({
    D,
    kadro: (kadroRaw ?? []) as KadroRaporRow[],
    calisanBySicil,
    tehlikeByMudurluk,
    konumCtx,
  })
    .filter(r => (seciliTehlikeler.length ? seciliTehlikeler.includes(r.tehlike_sinifi) : true))
    .map(r => ({ ...r, konum: r.konum ?? '—' }))
    .sort(
      (a, b) =>
        tehlikeSira[a.tehlike_sinifi] - tehlikeSira[b.tehlike_sinifi] ||
        a.mudurluk.localeCompare(b.mudurluk, 'tr') ||
        a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true }),
    )

  return (
    <TehlikeSinifiPersonelListesiClient
      yil={yil}
      periyot={p}
      label={label}
      minYil={MIN_YIL}
      maxYil={MAX_YIL}
      satirlar={satirlar}
      seciliTehlikeler={seciliTehlikeler}
    />
  )
}