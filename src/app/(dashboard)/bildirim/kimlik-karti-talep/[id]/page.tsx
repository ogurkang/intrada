import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import {
  KIMLIK_KARTI_TALEP_BIRIM,
  KIMLIK_KARTI_TALEP_MAKAM,
  kimlikKartiTalepBelgeAlanlari,
  kimlikKartiTalepTarihFormat,
} from '@/lib/kimlik-karti-talep-belge'

interface Props {
  params: Promise<{ id: string }>
}

function tarihFormat(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default async function KimlikKartiTalepDetayPage({ params }: Props) {
  const { id: idStr } = await params
  const id = parseInt(idStr, 10)
  if (!Number.isFinite(id)) notFound()

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayit } = await (supabase as any)
    .from('kimlik_karti_talep_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, unvan, mudurluk, created_at, created_by_email')
    .eq('id', id)
    .maybeSingle()

  if (!kayit) notFound()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)

  if (!bildirimYoneticiMi(access)) {
    if (access.mode !== 'kullanici') notFound()
    if (String(access.sicilNo).trim() !== String(kayit.sicil_no ?? '').trim()) notFound()
  }

  const tarih = kayit.created_at
    ? kimlikKartiTalepTarihFormat(new Date(kayit.created_at))
    : kimlikKartiTalepTarihFormat()
  const alanlar = kimlikKartiTalepBelgeAlanlari(kayit, tarih)

  const satirlar: { etiket: string; deger: string }[] = [
    { etiket: 'Personel', deger: `${kayit.ad_soyad} (${kayit.sicil_no})` },
    { etiket: 'T.C. Kimlik No', deger: kayit.tckn ?? '—' },
    { etiket: 'Unvan', deger: kayit.unvan ?? '—' },
    { etiket: 'Müdürlük', deger: kayit.mudurluk ?? '—' },
    { etiket: 'İşlem tarihi', deger: tarihFormat(kayit.created_at) },
    { etiket: 'Oluşturan', deger: kayit.created_by_email ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <Link
            href="/bildirim/kimlik-karti-talep"
            className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 mb-2"
          >
            ← Kimlik Kartı Talep Bildirimi
          </Link>
          <h1 className="text-2xl font-bold text-slate-800">Kimlik Kartı Talep Detayı</h1>
        </div>
        <a
          href={`/api/bildirim/kimlik-karti-talep/word?id=${kayit.id}`}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-600 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Word İndir
        </a>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <tbody>
              {satirlar.map(s => (
                <tr key={s.etiket} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-600 w-44 align-top">{s.etiket}</td>
                  <td className="px-4 py-3 text-slate-800">{s.deger}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Belge Önizleme</h2>
          <div className="text-sm text-slate-800 space-y-4 font-serif leading-relaxed">
            <div className="text-right text-slate-600">{alanlar.tarih}</div>
            <div className="text-center font-bold">{KIMLIK_KARTI_TALEP_MAKAM}</div>
            <div className="text-center text-slate-600">{KIMLIK_KARTI_TALEP_BIRIM}</div>
            <p className="text-justify indent-8">{alanlar.metin}</p>
            <div className="pt-8 border-t border-dashed border-slate-300">
              <div className="flex justify-end text-right">
                <div>
                  <div className="font-mono text-xs">{alanlar.tckn}</div>
                  <div className="font-bold mt-1">{alanlar.ad_soyad.toLocaleUpperCase('tr-TR')}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
