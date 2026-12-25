import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import {
  YZC_GUNLER,
  yzcCalismaProgramiNormalize,
  yzcTarihGoster,
} from '@/lib/yari-zamanli-calisma-belge'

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

const NAV_BTN =
  'inline-flex items-center gap-1.5 rounded-lg bg-slate-800 text-white px-3.5 py-2 text-sm font-medium hover:bg-slate-700 transition-colors whitespace-nowrap'

export default async function YariZamanliCalismaDetayPage({ params }: Props) {
  const { id: idStr } = await params
  const id = parseInt(idStr, 10)
  if (!Number.isFinite(id)) notFound()

  const supabase = await createClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayit } = await (supabase as any)
    .from('yari_zamanli_calisma_bildirimleri')
    .select(
      'id, sicil_no, ad_soyad, tckn, unvan, mudurluk, cocuk_dogum_tarihi, yari_zamanli_baslangic_tarihi, normal_zamanli_donus_tarihi, calisma_programi, created_at, created_by_email',
    )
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

  const program = yzcCalismaProgramiNormalize(kayit.calisma_programi)
  const programOzeti = YZC_GUNLER.filter(g => (program[g]?.length ?? 0) > 0)
    .map(g => `${g}: ${(program[g] ?? []).join(', ')}`)
    .join(' · ')

  const satirlar: { etiket: string; deger: string }[] = [
    { etiket: 'Personel', deger: `${kayit.ad_soyad} (${kayit.sicil_no})` },
    { etiket: 'T.C. Kimlik No', deger: kayit.tckn ?? '—' },
    { etiket: 'Unvan', deger: kayit.unvan ?? '—' },
    { etiket: 'Görev Yaptığı Birim', deger: kayit.mudurluk ?? '—' },
    { etiket: 'Çocuğun Doğum Tarihi', deger: yzcTarihGoster(kayit.cocuk_dogum_tarihi) },
    {
      etiket: 'Yarı Zamanlı Dönem',
      deger: `${yzcTarihGoster(kayit.yari_zamanli_baslangic_tarihi)} – ${yzcTarihGoster(kayit.normal_zamanli_donus_tarihi)}`,
    },
    { etiket: 'Çalışma Programı', deger: programOzeti || '—' },
    { etiket: 'Oluşturulma', deger: tarihFormat(kayit.created_at) },
    { etiket: 'Oluşturan', deger: kayit.created_by_email ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-800">Yarı Zamanlı Çalışma Talebi Detayı</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link href="/bildirim/yari-zamanli-calisma" className={NAV_BTN}>
            &lt; Yarı Zamanlı Çalışma İşlemleri
          </Link>
          <Link
            href={`/bildirim/yari-zamanli-calisma/${kayit.id}/duzenle`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white text-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            Düzenle
          </Link>
          <a
            href={`/api/bildirim/yari-zamanli-calisma/pdf?id=${kayit.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-600 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            PDF İndir (Dilekçe + Ek)
          </a>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {satirlar.map(s => (
            <div key={s.etiket} className="border-b border-r border-slate-100 px-5 py-4 last:border-b-0">
              <div className="text-xs font-medium text-slate-500 mb-1">{s.etiket}</div>
              <div className="text-sm text-slate-800 break-words">{s.deger}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
