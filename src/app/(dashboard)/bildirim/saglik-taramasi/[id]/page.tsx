import { bildirimSayfaErisimAl, bildirimYoneticiMi } from '@/lib/bildirim-erisim'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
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
  soyDurumYazi,
  type SaglikAliskanlik,
  type SaglikTaramasiForm,
} from '@/lib/saglik-taramasi'

interface Props {
  params: Promise<{ id: string }>
}

function deger(v: string | null | undefined): string {
  const s = String(v ?? '').trim()
  return s || '—'
}

function secimYazi(v: string): string {
  if (v === 'evet' || v === 'hayir') return saglikEvetHayirYazi(v)
  return deger(v)
}

function aliskanlikYazi(form: SaglikTaramasiForm, tur: 'sigara' | 'alkol'): string {
  const durum: SaglikAliskanlik = tur === 'sigara' ? form.sigara : form.alkol
  if (durum === 'hayir') return 'Hayır'
  if (tur === 'sigara' && durum === 'birakmis') {
    return [
      'Bırakmış',
      form.sigara_birakma && `${form.sigara_birakma} önce`,
      form.sigara_icme_suresi && `${form.sigara_icme_suresi} içmiş`,
      form.sigara_adet && `${form.sigara_adet} adet/gün`,
    ].filter(Boolean).join(' · ')
  }
  if (tur === 'sigara' && durum === 'evet') {
    return [
      'Evet',
      form.sigara_yil && `${form.sigara_yil} yıldır`,
      form.sigara_gunluk && `${form.sigara_gunluk} adet/gün`,
    ].filter(Boolean).join(' · ')
  }
  if (tur === 'alkol' && durum === 'birakmis') {
    return [
      'Bırakmış',
      form.alkol_birakma && `${form.alkol_birakma} yıl önce`,
      form.alkol_icme_suresi && `${form.alkol_icme_suresi} yıl içmiş`,
      form.alkol_siklik,
    ].filter(Boolean).join(' · ')
  }
  if (tur === 'alkol' && durum === 'evet') {
    return [
      'Evet',
      form.alkol_yil && `${form.alkol_yil} yıldır`,
      form.alkol_siklik_evet,
    ].filter(Boolean).join(' · ')
  }
  return '—'
}

function Bolum({
  sira,
  baslik,
  children,
}: {
  sira: number
  baslik: string
  children: ReactNode
}) {
  return (
    <section className="w-full bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-100 bg-slate-50">
        <h2 className="text-sm font-semibold text-slate-800">
          {sira}. {baslik}
        </h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

function YatayAlanlar({
  alanlar,
}: {
  alanlar: { etiket: string; deger: string }[]
}) {
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-4">
      {alanlar.map(a => (
        <div key={a.etiket} className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{a.etiket}</dt>
          <dd className="mt-1 text-sm text-slate-800 whitespace-pre-wrap break-words">{a.deger}</dd>
        </div>
      ))}
    </dl>
  )
}

function CevapTablo({
  satirlar,
  aciklamaGoster = false,
}: {
  satirlar: { etiket: string; cevap: string; aciklama?: string }[]
  aciklamaGoster?: boolean
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
            <th className="px-4 py-2 font-medium">Madde</th>
            <th className="px-4 py-2 font-medium w-36">Cevap</th>
            {aciklamaGoster ? <th className="px-4 py-2 font-medium">Açıklama</th> : null}
          </tr>
        </thead>
        <tbody>
          {satirlar.map(s => (
            <tr key={s.etiket} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-2.5 text-slate-800 align-top">{s.etiket}</td>
              <td className="px-4 py-2.5 text-slate-700 align-top">{s.cevap}</td>
              {aciklamaGoster ? (
                <td className="px-4 py-2.5 text-slate-700 align-top whitespace-pre-wrap">
                  {s.aciklama ?? '—'}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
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
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)

  if (!bildirimYoneticiMi(access)) {
    if (access.mode !== 'kullanici') notFound()
    if (String(access.sicilNo).trim() !== String(kayit.sicil_no ?? '').trim()) notFound()
  }

  const form = saglikTaramasiFormOku(kayit.form_json)

  const isyeriAlanlari = [
    { etiket: 'Unvan', deger: deger(form.isyeri_unvan) },
    { etiket: 'SGK Sicil No', deger: deger(form.isyeri_sgk) },
    { etiket: 'Adres', deger: deger(form.isyeri_adres) },
    { etiket: 'Telefon', deger: deger(form.isyeri_tel) },
    { etiket: 'Faks', deger: deger(form.isyeri_faks) },
    { etiket: 'E-posta', deger: deger(form.isyeri_eposta) },
  ]

  const kimlikAlanlari = [
    { etiket: 'Adı ve soyadı', deger: deger(form.ad_soyad || kayit.ad_soyad) },
    { etiket: 'Sicil no', deger: deger(kayit.sicil_no) },
    { etiket: 'T.C. Kimlik No', deger: deger(kayit.tckn || form.tckn) },
    { etiket: 'Doğum yeri', deger: deger(form.dogum_yeri) },
    { etiket: 'Doğum tarihi', deger: deger(saglikTarihGoster(form.dogum_tarihi)) },
    { etiket: 'Cinsiyet', deger: deger(form.cinsiyet) },
    { etiket: 'Eğitim durumu', deger: deger(form.egitim) },
    { etiket: 'Medeni durum', deger: deger(form.medeni) },
    { etiket: 'Çocuk sayısı', deger: deger(form.cocuk_sayisi) },
    { etiket: 'Ev adresi', deger: deger(form.ev_adresi) },
    { etiket: 'Telefon', deger: deger(form.tel) },
    { etiket: 'Meslek', deger: deger(form.meslek) },
    { etiket: 'Yaptığı iş', deger: deger(form.yaptigi_is) },
    { etiket: 'Çalıştığı bölüm', deger: deger(form.calistigi_bolum) },
  ]

  const ozgecmisAlanlari = [
    { etiket: 'Kan grubu', deger: deger(form.kan_grubu) },
    { etiket: 'Konjenital/kronik hastalık', deger: secimYazi(form.konjenital) },
    { etiket: 'Tetanoz', deger: secimYazi(form.tetanoz) },
    { etiket: 'Hepatit', deger: secimYazi(form.hepatit) },
    { etiket: 'Bağışıklama diğer', deger: secimYazi(form.bagisik_diger) },
    { etiket: 'Anne', deger: deger(soyDurumYazi(form.soy_anne)) },
    { etiket: 'Baba', deger: deger(soyDurumYazi(form.soy_baba)) },
    { etiket: 'Kardeş sayısı', deger: deger(form.soy_kardes) },
    { etiket: 'Çocuk sayısı', deger: deger(form.soy_cocuk) },
  ]

  const anamnezSorular = [
    { etiket: '3. Hastanede yattınız mı?', cevap: saglikEvetHayirYazi(form.hastane), aciklama: form.hastane === 'evet' ? deger(form.hastane_tani) : '—' },
    { etiket: '4. Ameliyat oldunuz mu?', cevap: saglikEvetHayirYazi(form.ameliyat), aciklama: form.ameliyat === 'evet' ? deger(form.ameliyat_neden) : '—' },
    { etiket: '5. İş kazası geçirdiniz mi?', cevap: saglikEvetHayirYazi(form.is_kazasi), aciklama: form.is_kazasi === 'evet' ? deger(form.is_kazasi_ne) : '—' },
    { etiket: '6. Meslek hastalığı şüphesiyle tetkik/muayene?', cevap: saglikEvetHayirYazi(form.meslek_hastaligi), aciklama: form.meslek_hastaligi === 'evet' ? deger(form.meslek_hastaligi_sonuc) : '—' },
    { etiket: '7. Maluliyet aldınız mı?', cevap: saglikEvetHayirYazi(form.maluliyet), aciklama: form.maluliyet === 'evet' ? deger(form.maluliyet_neden) : '—' },
    { etiket: '8. Şu anda tedavi görüyor musunuz?', cevap: saglikEvetHayirYazi(form.tedavi), aciklama: form.tedavi === 'evet' ? deger(form.tedavi_nedir) : '—' },
    { etiket: '9. Sigara içiyor musunuz?', cevap: aliskanlikYazi(form, 'sigara'), aciklama: '—' },
    { etiket: '10. Alkol alıyor musunuz?', cevap: aliskanlikYazi(form, 'alkol'), aciklama: '—' },
  ]

  const beyanAlanlari = [
    { etiket: 'Beyan', deger: form.beyan_kabul ? 'Kabul edildi' : 'Kabul edilmedi' },
    { etiket: 'Beyan tarihi', deger: deger(saglikTarihGoster(form.beyan_tarihi)) },
    { etiket: 'Çalışanın adı soyadı', deger: deger(form.ad_soyad || kayit.ad_soyad) },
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

      <div className="w-full space-y-6">
        <Bolum sira={1} baslik="İş Yeri Bilgileri">
          <YatayAlanlar alanlar={isyeriAlanlari} />
        </Bolum>

        <Bolum sira={2} baslik="Çalışanın Personel ve Kimlik Bilgileri">
          <YatayAlanlar alanlar={kimlikAlanlari} />
        </Bolum>

        <Bolum sira={3} baslik="Özgeçmişi ve Soy Geçmişi">
          <YatayAlanlar alanlar={ozgecmisAlanlari} />
        </Bolum>

        <Bolum sira={4} baslik="Tıbbi Anamnez">
          <div className="space-y-5">
            <CevapTablo
              satirlar={SAGLIK_YAKINMALAR.map(madde => ({
                etiket: madde.etiket,
                cevap: saglikEvetHayirYazi(form.yakinmalar[madde.key] ?? ''),
              }))}
            />
            <CevapTablo
              satirlar={SAGLIK_HASTALIKLAR.map(madde => ({
                etiket: madde.etiket,
                cevap: saglikEvetHayirYazi(form.hastaliklar[madde.key] ?? ''),
              }))}
            />
            <CevapTablo satirlar={anamnezSorular} aciklamaGoster />
          </div>
        </Bolum>

        <Bolum sira={5} baslik="Muayene Beyanı">
          <YatayAlanlar alanlar={beyanAlanlari} />
        </Bolum>
      </div>
    </div>
  )
}
