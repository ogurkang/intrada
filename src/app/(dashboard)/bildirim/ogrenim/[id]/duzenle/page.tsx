import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import OgrenimDuzenleClient from '@/components/bildirim/OgrenimDuzenleClient'
import { sortTanimOgrenimByIsim } from '@/lib/ogrenim-sira'
export default async function OgrenimDuzenlePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: idStr } = await params
  const id = Number(idStr)
  if (!Number.isFinite(id) || id <= 0) notFound()
  await requireBildirimAdminSayfa()

  const supabase = await createClient()
  const [{ data: row }, { data: ogrenimTurleri }] = await Promise.all([
    supabase
      .from('calisan_ogrenim')
      .select(
        'id, sicil_no, ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_tarihi, mezuniyet_yili, varsayilan, kadrosu_ile_ilgili, teknik_ogrenim, yok_universite_id, yok_akademik_birim_id, yok_program_id, ogrenim_suresi_yil, calisan(ad_soyad), yok_universite(adi), yok_akademik_birim(adi), yok_program(adi)',
      )
      .eq('id', id)
      .maybeSingle(),
    supabase.from('tanim_ogrenim').select('id, isim'),
  ])

  if (!row) notFound()

  const { data: ayrilan } = await supabase
    .from('personel_hareketleri')
    .select('id')
    .eq('sicil_no', row.sicil_no)
    .not('ayrilis_tarihi', 'is', null)
    .limit(1)

  if ((ayrilan?.length ?? 0) > 0) {
    return (
      <div>
        <div className="flex items-start justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-800">Öğrenim Düzenle</h1>
          <Link
            href="/bildirim/ogrenim"
            className="flex items-center gap-2 border border-slate-300 text-slate-700 text-sm px-4 py-2 rounded-lg hover:bg-slate-50"
          >
            ← Listeye dön
          </Link>
        </div>
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-4">
          Personel kurumdan ayrıldığı için öğrenim kaydı düzenlenemez.
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Öğrenim Düzenle</h1>
        <Link
          href="/bildirim/ogrenim"
          className="flex items-center gap-2 border border-slate-300 text-slate-700 text-sm px-4 py-2 rounded-lg hover:bg-slate-50"
        >
          ← Listeye dön
        </Link>
      </div>

      <OgrenimDuzenleClient
        kayit={{
          id: row.id,
          sicil_no: row.sicil_no,
          ad_soyad: (row.calisan as { ad_soyad: string | null } | null)?.ad_soyad ?? null,
          ogrenim_turu: row.ogrenim_turu,
          okul_adi: row.okul_adi,
          bolum: row.bolum,
          meslegi: row.meslegi,
          mezuniyet_tarihi: row.mezuniyet_tarihi,
          mezuniyet_yili: row.mezuniyet_yili,
          varsayilan: row.varsayilan ?? false,
          kadrosu_ile_ilgili: row.kadrosu_ile_ilgili ?? false,
          teknik_ogrenim: row.teknik_ogrenim ?? false,
          yok_universite_id: row.yok_universite_id,
          yok_akademik_birim_id: row.yok_akademik_birim_id,
          yok_program_id: row.yok_program_id,
          ogrenim_suresi_yil: row.ogrenim_suresi_yil,
          yok_universite_adi: (row.yok_universite as { adi: string } | null)?.adi ?? null,
          yok_akademik_birim_adi: (row.yok_akademik_birim as { adi: string } | null)?.adi ?? null,
          yok_program_adi: (row.yok_program as { adi: string } | null)?.adi ?? null,
        }}
        ogrenimTurleri={sortTanimOgrenimByIsim(
          (ogrenimTurleri ?? []) as { id: number; isim: string }[],
        )}
      />
    </div>
  )
}
