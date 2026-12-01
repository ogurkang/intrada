import { fetchAllFirmaCalisanlar, fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import FirmaPersonelDuzenleClient from '@/components/personel/FirmaPersonelDuzenleClient'
import { firmaGuncelle } from '../../actions'
import { resolveFirmaCalisanSegmentToId } from '@/lib/firma-calisan-load'
import { firmaCalisanDetayHref } from '@/lib/firma-calisan-link'
import { sortOgrenimIsimListesi } from '@/lib/ogrenim-sira'
import {
  etkinYerleskeIdKaynak,
  fetchMudurlukYerleskeTanimSatirlari,
  mudurlukYerleskeHaritasi,
  sirketYerleskeHaritasi,
} from '@/lib/yerleske-adresi'
import { fetchSirketYerleskeTanimSatirlari } from '@/lib/personel-gorev-konum'
import type { Tables } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function FirmaPersonelDuzenlePage({
  params,
}: { params: Promise<{ id: string }> }) {
  const { id: rawSegment } = await params
  const supabase = await createClient()
  const idNum = await resolveFirmaCalisanSegmentToId(supabase, rawSegment)

  const { data: row, error } = await supabase
    .from('firma_calisanlar')
    .select('*')
    .eq('id', idNum)
    .single()

  if (error || !row) notFound()

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any

  const [
    { data: kayitlar },
    { data: tanimMud },
    { data: tanimSirket },
    { data: tanimOgr },
    { data: tanimGorev },
    { data: fcAyrilis },
    { data: khAyrilis },
    tanimSatirlar,
    sirketSatirlar,
  ] = await Promise.all([
    fetchAllFirmaCalisanlar(supabase, 'gorev_mudurlugu'),
    supabase.from('tanim_mudurluk').select('mudurluk_adi').eq('aktif', true).order('mudurluk_adi'),
    sb.from('tanim_sirket').select('sirket_adi').eq('aktif', true).order('sirket_adi'),
    supabase.from('tanim_ogrenim').select('isim').eq('aktif', true),
    sb.from('tanim_adabel_gorev').select('isim').eq('aktif', true).order('isim'),
    fetchAllFirmaCalisanlar(supabase, 'ayrilis_nedeni', q => q.not('ayrilis_nedeni', 'is', null)),
    fetchAllKadroHareketleri(supabase, 'ayrilis_nedeni', q => q.not('ayrilis_nedeni', 'is', null)),
    fetchMudurlukYerleskeTanimSatirlari(supabase),
    fetchSirketYerleskeTanimSatirlari(supabase),
  ])

  const tanimMudList = (tanimMud ?? []).map(m => m.mudurluk_adi)
  const tanimSirketList = (tanimSirket ?? []).map((s: { sirket_adi: string }) => s.sirket_adi)
  const fcMudList = (kayitlar ?? []).map(k => k.gorev_mudurlugu ?? '').filter(Boolean)
  const mevcutMud = (row as { gorev_mudurlugu?: string | null }).gorev_mudurlugu ?? ''
  const mudurluler = [...new Set([...tanimMudList, ...tanimSirketList, ...fcMudList, mevcutMud].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'))

  const gorevTanimlari = ((tanimGorev ?? []) as { isim: string }[])
    .map(g => g.isim)
    .filter(Boolean)

  const ogrenimler = sortOgrenimIsimListesi((tanimOgr ?? []).map(o => o.isim))

  const ayrilisNedenleri = [...new Set([
    ...(fcAyrilis ?? []).map(r => r.ayrilis_nedeni).filter(Boolean),
    ...(khAyrilis ?? []).map(r => r.ayrilis_nedeni).filter(Boolean),
  ])].sort((a, b) => String(a).localeCompare(String(b), 'tr'))

  const k = row as Tables<'firma_calisanlar'>
  const detayHref = firmaCalisanDetayHref(k)

  const yerleskeHarita = mudurlukYerleskeHaritasi(tanimSatirlar)
  const sirketYerleskeHarita = sirketYerleskeHaritasi(sirketSatirlar)
  const gorevMud = String(k.gorev_mudurlugu ?? '').trim()
  const seciliYerleskeId = etkinYerleskeIdKaynak(
    yerleskeHarita,
    sirketYerleskeHarita,
    'firma',
    gorevMud,
    (k as { yerleske_adresi_id?: number | null }).yerleske_adresi_id ?? null,
    gorevMud,
  )

  const yerleskeHaritaKayit = Object.fromEntries(yerleskeHarita)
  const sirketYerleskeHaritaKayit = Object.fromEntries(sirketYerleskeHarita)

  return (
    <div>
      <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link href="/firma-calisanlar" className="hover:text-slate-800 transition-colors">
          ADABEL Personeli
        </Link>
        <span className="text-slate-300">/</span>
        <Link href={detayHref} className="hover:text-slate-800 transition-colors">
          {k.ad_soyad}
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-slate-800 font-medium">Düzenle</span>
      </nav>

      <FirmaPersonelDuzenleClient
        kayit={k}
        mudurluler={mudurluler}
        gorevTanimlari={gorevTanimlari}
        ogrenimler={ogrenimler}
        ayrilisNedenleri={ayrilisNedenleri as string[]}
        yerleskeHarita={yerleskeHaritaKayit}
        sirketYerleskeHarita={sirketYerleskeHaritaKayit}
        seciliYerleskeId={seciliYerleskeId}
        onGuncelle={firmaGuncelle}
      />
    </div>
  )
}
