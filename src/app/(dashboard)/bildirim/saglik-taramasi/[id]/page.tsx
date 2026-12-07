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
  soyDurumYazi,
  type SaglikAliskanlik,
  type SaglikTaramasiForm,
  type SaglikUygunluk,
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

function uygunlukYazi(v: SaglikUygunluk): string {
  if (v === 'uygun') return 'Uygundur'
  if (v === 'uygun_degil') return 'Uygun değildir'
  return '—'
}

function BilgiKarti({
  baslik,
  satirlar,
}: {
  baslik: string
  satirlar: { etiket: string; deger: string }[]
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <h2 className="text-sm font-semibold text-slate-800">{baslik}</h2>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {satirlar.map(s => (
            <tr key={s.etiket} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-2.5 font-medium text-slate-600 w-44 align-top">{s.etiket}</td>
              <td className="px-4 py-2.5 text-slate-800 whitespace-pre-wrap">{s.deger}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function IsaretTablo({
  baslik,
  satirlar,
}: {
  baslik: string
  satirlar: { etiket: string; cevap: string; aciklama?: string }[]
}) {
  const aciklamaVar = satirlar.some(s => s.aciklama !== undefined)
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
        <h2 className="text-sm font-semibold text-slate-800">{baslik}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-slate-600">
              <th className="px-4 py-2 font-medium">Madde</th>
              <th className="px-4 py-2 font-medium w-28">Cevap</th>
              {aciklamaVar ? <th className="px-4 py-2 font-medium">Açıklama</th> : null}
            </tr>
          </thead>
          <tbody>
            {satirlar.map(s => (
              <tr key={s.etiket} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2.5 text-slate-800 align-top">{s.etiket}</td>
                <td className="px-4 py-2.5 text-slate-700 align-top">{s.cevap}</td>
                {aciklamaVar ? (
                  <td className="px-4 py-2.5 text-slate-700 align-top whitespace-pre-wrap">
                    {s.aciklama ?? '—'}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }

  if (!isAdminLike(access)) {
    if (access.mode !== 'kullanici') notFound()
    if (String(access.sicilNo).trim() !== String(kayit.sicil_no ?? '').trim()) notFound()
  }

  const form = saglikTaramasiFormOku(kayit.form_json)
  const oncekiIsler = form.onceki_isler.filter(
    s => s.is_kolu.trim() || s.yaptigi_is.trim() || s.giris_cikis.trim(),
  )

  const kimlikSatirlari = [
    { etiket: 'Personel', deger: `${kayit.ad_soyad} (${kayit.sicil_no})` },
    { etiket: 'T.C. Kimlik No', deger: deger(kayit.tckn) },
    { etiket: 'Doğum yeri / tarihi', deger: [form.dogum_yeri, saglikTarihGoster(form.dogum_tarihi)].filter(Boolean).join(' / ') || '—' },
    { etiket: 'Cinsiyet', deger: deger(form.cinsiyet) },
    { etiket: 'Eğitim durumu', deger: deger(form.egitim) },
    { etiket: 'Medeni durum', deger: deger(form.medeni) },
    { etiket: 'Çocuk sayısı', deger: deger(form.cocuk_sayisi) },
    { etiket: 'Ev adresi', deger: deger(form.ev_adresi) },
    { etiket: 'Telefon', deger: deger(form.tel) },
    { etiket: 'Meslek', deger: deger(form.meslek) },
    { etiket: 'Yaptığı iş', deger: deger(form.yaptigi_is) },
    { etiket: 'Çalıştığı bölüm', deger: deger(form.calistigi_bolum) },
    { etiket: 'Kan grubu', deger: deger(form.kan_grubu) },
    { etiket: 'Oluşturan', deger: deger(kayit.created_by_email) },
  ]

  const isyeriSatirlari = [
    { etiket: 'Unvan', deger: deger(form.isyeri_unvan) },
    { etiket: 'SGK Sicil No', deger: deger(form.isyeri_sgk) },
    { etiket: 'Adres', deger: deger(form.isyeri_adres) },
    { etiket: 'Telefon', deger: deger(form.isyeri_tel) },
    { etiket: 'Faks', deger: deger(form.isyeri_faks) },
    { etiket: 'E-posta', deger: deger(form.isyeri_eposta) },
  ]

  const ozgecmisSatirlari = [
    { etiket: 'Konjenital/kronik hastalık', deger: secimYazi(form.konjenital) },
    { etiket: 'Tetanoz', deger: secimYazi(form.tetanoz) },
    { etiket: 'Hepatit', deger: secimYazi(form.hepatit) },
    { etiket: 'Bağışıklama diğer', deger: secimYazi(form.bagisik_diger) },
    { etiket: 'Anne', deger: deger(soyDurumYazi(form.soy_anne)) },
    { etiket: 'Baba', deger: deger(soyDurumYazi(form.soy_baba)) },
    { etiket: 'Kardeş sayısı', deger: deger(form.soy_kardes) },
    { etiket: 'Çocuk sayısı', deger: deger(form.soy_cocuk) },
  ]

  const anamnezTam = [
    { etiket: '3. Hastanede yattınız mı?', cevap: saglikEvetHayirYazi(form.hastane), aciklama: form.hastane === 'evet' ? deger(form.hastane_tani) : '—' },
    { etiket: '4. Ameliyat oldunuz mu?', cevap: saglikEvetHayirYazi(form.ameliyat), aciklama: form.ameliyat === 'evet' ? deger(form.ameliyat_neden) : '—' },
    { etiket: '5. İş kazası geçirdiniz mi?', cevap: saglikEvetHayirYazi(form.is_kazasi), aciklama: form.is_kazasi === 'evet' ? deger(form.is_kazasi_ne) : '—' },
    { etiket: '6. Meslek hastalığı şüphesiyle tetkik/muayene?', cevap: saglikEvetHayirYazi(form.meslek_hastaligi), aciklama: form.meslek_hastaligi === 'evet' ? deger(form.meslek_hastaligi_sonuc) : '—' },
    { etiket: '7. Maluliyet aldınız mı?', cevap: saglikEvetHayirYazi(form.maluliyet), aciklama: form.maluliyet === 'evet' ? deger(form.maluliyet_neden) : '—' },
    { etiket: '8. Şu anda tedavi görüyor musunuz?', cevap: saglikEvetHayirYazi(form.tedavi), aciklama: form.tedavi === 'evet' ? deger(form.tedavi_nedir) : '—' },
    { etiket: '9. Sigara içiyor musunuz?', cevap: aliskanlikYazi(form, 'sigara'), aciklama: '—' },
    { etiket: '10. Alkol alıyor musunuz?', cevap: aliskanlikYazi(form, 'alkol'), aciklama: '—' },
  ]

  const fizikSatirlari = [
    { etiket: 'Göz', deger: deger(form.fizik_goz) },
    { etiket: 'Kulak-Burun-Boğaz', deger: deger(form.fizik_kbb) },
    { etiket: 'Deri', deger: deger(form.fizik_deri) },
    { etiket: 'Kardiyovasküler sistem', deger: deger(form.fizik_kardiyo) },
    { etiket: 'Solunum sistemi', deger: deger(form.fizik_solunum) },
    { etiket: 'Sindirim sistemi', deger: deger(form.fizik_sindirim) },
    { etiket: 'Ürogenital sistem', deger: deger(form.fizik_urogenital) },
    { etiket: 'Kas-iskelet sistemi', deger: deger(form.fizik_kas) },
    { etiket: 'Nörolojik muayene', deger: deger(form.fizik_noro) },
    { etiket: 'Psikiyatrik muayene', deger: deger(form.fizik_psikiyatri) },
    { etiket: 'Diğer', deger: deger(form.fizik_diger) },
    { etiket: 'TA / Nabız', deger: [form.ta && `${form.ta} mmHg`, form.nabiz && `${form.nabiz} /dk`].filter(Boolean).join(' · ') || '—' },
    { etiket: 'Boy / Kilo / VKİ', deger: [form.boy && `Boy: ${form.boy}`, form.kilo && `Kilo: ${form.kilo}`, form.vki && `VKİ: ${form.vki}`].filter(Boolean).join(' · ') || '—' },
  ]

  const labSatirlari = [
    { etiket: 'Kan', deger: deger(form.lab_kan) },
    { etiket: 'İdrar', deger: deger(form.lab_idrar) },
    { etiket: 'Radyolojik analizler', deger: deger(form.lab_radyoloji) },
    { etiket: 'Odyometre', deger: deger(form.lab_odyometre) },
    { etiket: 'SFT', deger: deger(form.lab_sft) },
    { etiket: 'Psikolojik testler', deger: deger(form.lab_psikolojik) },
    { etiket: 'Diğer', deger: deger(form.lab_diger) },
  ]

  const kanaatSatirlari = [
    { etiket: 'Çalışmaya elverişli olduğu iş', deger: deger(form.kanaat_elverisli_is) },
    { etiket: 'Şartlı uygunluk', deger: deger(form.kanaat_sart) },
    { etiket: 'Vardiyalı çalışma', deger: uygunlukYazi(form.vardiya) },
    { etiket: 'Yüksekte çalışma', deger: uygunlukYazi(form.yuksek) },
    { etiket: 'Rapor tarihi', deger: kayit.rapor_tarihi ? saglikTarihGoster(String(kayit.rapor_tarihi)) : deger(saglikTarihGoster(form.rapor_tarihi)) },
    { etiket: 'İşyeri hekimi', deger: deger(form.hekim_ad) },
    { etiket: 'Diploma no', deger: deger(form.hekim_diploma) },
    { etiket: 'Belge no', deger: deger(form.hekim_belge) },
  ]

  const beyanSatirlari = [
    { etiket: 'Beyan', deger: form.beyan_kabul ? 'Kabul edildi' : 'Kabul edilmedi' },
    { etiket: 'Beyan tarihi', deger: deger(saglikTarihGoster(form.beyan_tarihi)) },
    { etiket: 'Çalışanın adı soyadı', deger: deger(form.ad_soyad) },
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

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          <BilgiKarti baslik="Personel ve kimlik" satirlar={kimlikSatirlari} />
          <BilgiKarti baslik="İşyeri" satirlar={isyeriSatirlari} />
          <BilgiKarti baslik="Özgeçmiş / soy geçmişi" satirlar={ozgecmisSatirlari} />
          <BilgiKarti baslik="Muayene beyanı" satirlar={beyanSatirlari} />
        </div>

        <div className="space-y-6">
          <IsaretTablo
            baslik="1. Yakınmalar"
            satirlar={SAGLIK_YAKINMALAR.map(madde => ({
              etiket: madde.etiket,
              cevap: saglikEvetHayirYazi(form.yakinmalar[madde.key] ?? ''),
            }))}
          />
          <IsaretTablo
            baslik="2. Teşhisler"
            satirlar={SAGLIK_HASTALIKLAR.map(madde => ({
              etiket: madde.etiket,
              cevap: saglikEvetHayirYazi(form.hastaliklar[madde.key] ?? ''),
            }))}
          />
          <IsaretTablo baslik="3–10. Tıbbi anamnez" satirlar={anamnezTam} />
        </div>
      </div>

      {oncekiIsler.length > 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
            <h2 className="text-sm font-semibold text-slate-800">Daha önce çalıştığı yerler</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-slate-600">
                  <th className="px-4 py-2 font-medium">İş kolu</th>
                  <th className="px-4 py-2 font-medium">Yaptığı iş</th>
                  <th className="px-4 py-2 font-medium">Giriş–çıkış</th>
                </tr>
              </thead>
              <tbody>
                {oncekiIsler.map((satir, i) => (
                  <tr key={i} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-2.5">{deger(satir.is_kolu)}</td>
                    <td className="px-4 py-2.5">{deger(satir.yaptigi_is)}</td>
                    <td className="px-4 py-2.5">{deger(satir.giris_cikis)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <BilgiKarti baslik="Fizik muayene sonuçları" satirlar={fizikSatirlari} />
        <BilgiKarti baslik="Laboratuvar bulguları" satirlar={labSatirlari} />
      </div>

      <BilgiKarti baslik="Hekim kanaati" satirlar={kanaatSatirlari} />
    </div>
  )
}
