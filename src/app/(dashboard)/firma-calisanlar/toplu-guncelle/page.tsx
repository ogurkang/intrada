import { fetchAllFirmaCalisanlar } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { filterOutHiddenSystemByEmail } from '@/lib/godmode-calisan'
import { sortOgrenimIsimListesi } from '@/lib/ogrenim-sira'
import {
  FIRMA_TOPLU_ALANLAR,
  type FirmaTopluSatir,
} from '@/lib/firma-toplu-guncelle-alanlar'
import FirmaTopluGuncelleClient from '@/components/personel/FirmaTopluGuncelleClient'
import { firmaTopluSatirKaydet, firmaTopluTopluKaydet } from './actions'

export default async function FirmaTopluGuncellePage() {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const [{ data: kayitlar }, { data: tanimMud }, { data: tanimSirket }, { data: tanimGorev }, { data: tanimOgr }] =
    await Promise.all([
      fetchAllFirmaCalisanlar(supabase, '*'),
      supabase.from('tanim_mudurluk').select('mudurluk_adi').eq('aktif', true),
      sb.from('tanim_sirket').select('sirket_adi').eq('aktif', true),
      sb.from('tanim_adabel_gorev').select('isim').eq('aktif', true).order('isim'),
      supabase.from('tanim_ogrenim').select('isim').eq('aktif', true),
    ])

  const aktif = filterOutHiddenSystemByEmail(kayitlar ?? [])
    .filter(k => !k.ayrilis_tarihi)
    .sort((a, b) => {
      const sa = String(a.sira_no ?? '')
      const sb_ = String(b.sira_no ?? '')
      const sn = sa.localeCompare(sb_, 'tr', { numeric: true })
      if (sn !== 0) return sn
      return String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
    })

  const data: FirmaTopluSatir[] = aktif.map(k => {
    const degerler: Record<string, string | null> = {}
    for (const a of FIRMA_TOPLU_ALANLAR) {
      if (a.key === 'gorev_turu_yemek_hakki') {
        const yh = k.gorev_turu_yemek_hakki
        degerler[a.key] = yh === true ? 'evet' : yh === false ? 'hayir' : null
        continue
      }
      const ham = (k as Record<string, unknown>)[a.key]
      if (ham == null || ham === '') {
        degerler[a.key] = null
      } else if (a.tur === 'date') {
        degerler[a.key] = String(ham).slice(0, 10)
      } else {
        degerler[a.key] = String(ham)
      }
    }
    return {
      id: k.id,
      public_id: k.public_id,
      sira_no: k.sira_no ?? null,
      ad_soyad: k.ad_soyad,
      degerler,
    }
  })

  const mudurluler = [
    ...new Set([
      ...(tanimMud ?? []).map(m => m.mudurluk_adi),
      ...((tanimSirket ?? []) as { sirket_adi: string }[]).map(s => s.sirket_adi),
      ...aktif.map(k => k.gorev_mudurlugu ?? ''),
      ...aktif.map(k => k.hakedis_mudurlugu ?? ''),
    ].filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, 'tr'))

  const gorevTanimlari = ((tanimGorev ?? []) as { isim: string }[])
    .map(g => g.isim)
    .filter(Boolean)

  const ogrenimler = sortOgrenimIsimListesi(
    ((tanimOgr ?? []) as { isim: string }[]).map(o => o.isim).filter(Boolean),
  )

  return (
    <FirmaTopluGuncelleClient
      data={data}
      mudurluler={mudurluler}
      gorevTanimlari={gorevTanimlari}
      ogrenimler={ogrenimler}
      onSatirKaydet={firmaTopluSatirKaydet}
      onTopluKaydet={firmaTopluTopluKaydet}
    />
  )
}
