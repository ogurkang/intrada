import Link from 'next/link'
import OgrenimIsaretTutarlilikClient from '@/components/rapor/OgrenimIsaretTutarlilikClient'
import { fetchAllCalisanOgrenim, fetchAllPaged } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { ogrenimTutarlilikSatirlari } from '@/lib/ogrenim-tutarlilik'
import { filterOutGodmodeCalisan } from '@/lib/godmode-calisan'

export default async function OgrenimIsaretTutarlilikPage() {
  const supabase = await createClient()
  const [{ data: ogrenimRaw }, { data: kadroOzet }, { data: calisanRaw }, { data: ayrilanPh }] =
    await Promise.all([
      fetchAllCalisanOgrenim(
        supabase,
        'id, sicil_no, ogrenim_turu, okul_adi, bolum, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, yok_program_id, yok_akademik_birim(adi)',
      ),
      fetchAllPaged<{ sicil_no: string; kadro_unvani: string | null; gorev_unvani: string | null }>(
        (from, to) =>
          supabase
            .from('personel_kadro_ozet')
            .select('sicil_no, kadro_unvani, gorev_unvani')
            .order('sicil_no')
            .range(from, to),
      ),
      supabase.from('calisan').select('sicil_no, ad_soyad'),
      supabase.from('personel_hareketleri').select('sicil_no, ayrilis_tarihi').not('ayrilis_tarihi', 'is', null),
    ])

  const ayrilan = new Set((ayrilanPh ?? []).map(r => r.sicil_no))
  const calisanlar = filterOutGodmodeCalisan(calisanRaw ?? []).filter(c => !ayrilan.has(c.sicil_no))
  const adBySicil = new Map(calisanlar.map(c => [c.sicil_no, c.ad_soyad ?? c.sicil_no]))
  const kadroBySicil = new Map<string, { sicil_no: string; unvan: string }>()
  for (const k of kadroOzet ?? []) {
    if (ayrilan.has(k.sicil_no) || kadroBySicil.has(k.sicil_no)) continue
    const unvan = String(k.gorev_unvani || k.kadro_unvani || '').trim() || '—'
    kadroBySicil.set(k.sicil_no, { sicil_no: k.sicil_no, unvan })
  }

  const satirlar = ogrenimTutarlilikSatirlari({
    ogrenimler: (ogrenimRaw ?? []) as Parameters<typeof ogrenimTutarlilikSatirlari>[0]['ogrenimler'],
    kadroBySicil,
    adBySicil,
  })

  return (
    <div>
      <div className="flex flex-wrap justify-end gap-2 mb-4">
        <Link
          href="/rapor/yok-ogrenim-esleme"
          className="text-sm border border-slate-300 rounded-lg px-4 py-2 hover:bg-slate-50"
        >
          YÖK eşleme
        </Link>
        <Link
          href="/bildirim/ogrenim"
          className="text-sm border border-slate-300 rounded-lg px-4 py-2 hover:bg-slate-50"
        >
          Öğrenim Bildirimi
        </Link>
      </div>
      <OgrenimIsaretTutarlilikClient satirlar={satirlar} />
    </div>
  )
}