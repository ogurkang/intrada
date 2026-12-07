import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import {
  GeriDugmesi,
  IkincilDugme,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import {
  SAGLIK_HASTALIKLAR,
  SAGLIK_TARAMASI_BASLIK,
  SAGLIK_YAKINMALAR,
  saglikEvetHayirYazi,
  saglikTaramasiFormOku,
  saglikTarihGoster,
} from '@/lib/saglik-taramasi'

interface Props {
  params: Promise<{ id: string }>
}

export default async function SaglikTaramasiDetayPage({ params }: Props) {
  const { id: idStr } = await params
  const id = parseInt(idStr, 10)
  if (!Number.isFinite(id)) notFound()

  const supabase = await createClient()
  const { data: kayit } = await supabase
    .from('saglik_taramasi_bildirimleri')
    .select('id, sicil_no, ad_soyad, tckn, rapor_tarihi, form_json, created_at, created_by_email')
    .eq('id', id)
    .maybeSingle()

  if (!kayit) notFound()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }

  if (!isAdminLike(access)) {
    if (access.mode !== 'kullanici') notFound()
    if (String(access.sicilNo).trim() !== String(kayit.sicil_no ?? '').trim()) notFound()
  }

  const form = saglikTaramasiFormOku(kayit.form_json)
  const satirlar: { etiket: string; deger: string }[] = [
    { etiket: 'Personel', deger: `${kayit.ad_soyad} (${kayit.sicil_no})` },
    { etiket: 'T.C. Kimlik No', deger: kayit.tckn ?? '—' },
    { etiket: 'Doğum yeri / tarihi', deger: [form.dogum_yeri, saglikTarihGoster(form.dogum_tarihi)].filter(Boolean).join(' / ') || '—' },
    { etiket: 'Çalıştığı bölüm', deger: form.calistigi_bolum || '—' },
    { etiket: 'Yaptığı iş', deger: form.yaptigi_is || '—' },
    { etiket: 'Kan grubu', deger: form.kan_grubu || '—' },
    { etiket: 'Rapor tarihi', deger: kayit.rapor_tarihi ? saglikTarihGoster(String(kayit.rapor_tarihi)) : '—' },
    { etiket: 'İşyeri hekimi', deger: form.hekim_ad || '—' },
    { etiket: 'Oluşturan', deger: kayit.created_by_email ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik={kayit.ad_soyad}
        aciklama={`Sicil ${kayit.sicil_no} — ${SAGLIK_TARAMASI_BASLIK}`}
      >
        <GeriDugmesi hedef={SAGLIK_TARAMASI_BASLIK} href="/bildirim/saglik-taramasi" />
        <a
          href={`/api/bildirim/saglik-taramasi/word?id=${kayit.id}`}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-600"
        >
          Word İndir
        </a>
        <IkincilDugme href={`/bildirim/saglik-taramasi/${kayit.id}/duzenle`} yeniSekme>
          Düzenle
        </IkincilDugme>
      </SayfaBasligi>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden max-w-3xl">
        <table className="w-full text-sm">
          <tbody>
            {satirlar.map(s => (
              <tr key={s.etiket} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 font-medium text-slate-600 w-52 align-top">{s.etiket}</td>
                <td className="px-4 py-3 text-slate-800">{s.deger}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 max-w-3xl space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">Yakınmalar</h2>
        {SAGLIK_YAKINMALAR.map(madde => (
          <div key={madde.key} className="flex justify-between gap-3 text-sm">
            <span>{madde.etiket}</span>
            <span className="text-slate-600">{saglikEvetHayirYazi(form.yakinmalar[madde.key] ?? '')}</span>
          </div>
        ))}
        <h2 className="text-sm font-semibold text-slate-800 pt-2">Teşhisler</h2>
        {SAGLIK_HASTALIKLAR.map(madde => (
          <div key={madde.key} className="flex justify-between gap-3 text-sm">
            <span>{madde.etiket}</span>
            <span className="text-slate-600">{saglikEvetHayirYazi(form.hastaliklar[madde.key] ?? '')}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
