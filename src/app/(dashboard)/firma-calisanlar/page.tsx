import { fetchAllFirmaCalisanlar } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import FirmaCalisanlarClient from '@/components/personel/FirmaCalisanlarClient'
import { firmaEkle, firmaGuncelle, firmaSil } from './actions'
import { filterOutHiddenSystemByEmail } from '@/lib/godmode-calisan'

export default async function FirmaCalisanlarPage() {
  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const [{ data: kayitlar }, { data: tanimMud }, { data: tanimSirket }, { data: tanimGorev }] =
    await Promise.all([
      fetchAllFirmaCalisanlar(supabase, '*'),
      supabase.from('tanim_mudurluk').select('mudurluk_adi').eq('aktif', true),
      sb.from('tanim_sirket').select('sirket_adi').eq('aktif', true),
      sb.from('tanim_adabel_gorev').select('isim').eq('aktif', true).order('isim'),
    ])

  const kayitlarFiltreli = filterOutHiddenSystemByEmail(kayitlar ?? []).sort((a, b) =>
    String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr'),
  )
  const mudurluler = [
    ...new Set([
      ...(tanimMud ?? []).map(m => m.mudurluk_adi),
      ...((tanimSirket ?? []) as { sirket_adi: string }[]).map(s => s.sirket_adi),
      ...kayitlarFiltreli.map(k => k.gorev_mudurlugu ?? ''),
      ...kayitlarFiltreli.map(k => k.hakedis_mudurlugu ?? ''),
    ].filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, 'tr'))

  const gorevTanimlari = ((tanimGorev ?? []) as { isim: string }[])
    .map(g => g.isim)
    .filter(Boolean)

  return (
    <FirmaCalisanlarClient
      kayitlar={kayitlarFiltreli}
      mudurluler={mudurluler}
      gorevTanimlari={gorevTanimlari}
      onEkle={firmaEkle}
      onGuncelle={firmaGuncelle}
      onSil={firmaSil}
    />
  )
}
