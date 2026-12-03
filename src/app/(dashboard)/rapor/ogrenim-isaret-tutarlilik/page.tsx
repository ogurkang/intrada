import Link from 'next/link'
import { fetchAllCalisanOgrenim, fetchAllPaged } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import {
  OGRENIM_TUTARLILIK_ETIKET,
  ogrenimTutarlilikSatirlari,
  type OgrenimTutarlilikTur,
} from '@/lib/ogrenim-tutarlilik'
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

  const sayac = satirlar.reduce(
    (m, s) => {
      m[s.tur] = (m[s.tur] ?? 0) + 1
      return m
    },
    {} as Partial<Record<OgrenimTutarlilikTur, number>>,
  )

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Öğrenim İşaret Tutarlılığı</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Unvan × öğrenim işaretleri ve YÖK bağlantısı olmayan kayıtlar (Faz 4). Otomatik düzeltme yok;
            inceleme listesidir. Düzenleme Öğrenim Bildirimi’nden.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
      </div>

      <div className="flex flex-wrap gap-2 mb-4 text-xs">
        {(Object.keys(OGRENIM_TUTARLILIK_ETIKET) as OgrenimTutarlilikTur[]).map(t => (
          <span key={t} className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {OGRENIM_TUTARLILIK_ETIKET[t]}: <strong className="ml-1">{sayac[t] ?? 0}</strong>
          </span>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm min-w-[960px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left">
              <th className="px-3 py-3 font-semibold text-slate-600">Tür</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Sicil</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Ad Soyad</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Unvan</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Öğrenim</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Okul / Akademik Birim / Bölüm</th>
              <th className="px-3 py-3 font-semibold text-slate-600">Not</th>
              <th className="px-3 py-3 font-semibold text-slate-600 w-24">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {satirlar.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                  İnceleme satırı yok.
                </td>
              </tr>
            ) : (
              satirlar.map(s => (
                <tr key={`${s.tur}-${s.ogrenim_id}`} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 text-xs text-slate-600 max-w-[11rem]">
                    {OGRENIM_TUTARLILIK_ETIKET[s.tur]}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs">{s.sicil_no}</td>
                  <td className="px-3 py-2.5 font-medium text-slate-800">{s.ad_soyad}</td>
                  <td className="px-3 py-2.5 text-slate-700">{s.unvan}</td>
                  <td className="px-3 py-2.5 text-slate-700">{s.ogrenim_turu}</td>
                  <td className="px-3 py-2.5 text-slate-600 whitespace-normal break-words max-w-xs">
                    {s.yer}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-500 max-w-[14rem]">{s.aciklama}</td>
                  <td className="px-3 py-2.5">
                    <Link
                      href={`/bildirim/ogrenim/${s.ogrenim_id}/duzenle`}
                      target="_blank"
                      className="text-xs font-medium text-slate-800 underline"
                    >
                      Düzenle
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
