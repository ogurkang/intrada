'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, useTransition } from 'react'
import PersonelAramaSecim from '@/components/bildirim/PersonelAramaSecim'
import Modal from '@/components/ui/Modal'
import {
  AlanEtiketi,
  FormAltCubugu,
  GeriDugmesi,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import type { BildirimFormPersonel } from '@/lib/bildirim-form-personel'
import {
  SAGLIK_HASTALIKLAR,
  SAGLIK_TARAMASI_BASLIK,
  SAGLIK_TARAMASI_BELGE_BASLIK,
  SAGLIK_TARAMASI_BIRIM,
  SAGLIK_TARAMASI_KURUM,
  SAGLIK_TARAMASI_SUBE,
  SAGLIK_YAKINMALAR,
  bosOncekiIs,
  bugunIsoTarih,
  saglikTaramasiZorunluEksikler,
  saglikTarihGoster,
  soyDurumNorm,
  type SaglikAliskanlik,
  type SaglikEvetHayir,
  type SaglikTaramasiForm,
} from '@/lib/saglik-taramasi'
import { SAGLIK_SALT_OKUNUR_ALANLAR } from '@/lib/saglik-taramasi-on-doldur'
import { saglikTaramasiOnDoldur } from '@/app/(dashboard)/bildirim/saglik-taramasi/actions'

type Sonuc = { hata?: string; ok?: boolean; id?: number }

interface Props {
  personeller: BildirimFormPersonel[]
  sabitSicil?: string
  baslangic: SaglikTaramasiForm
  kayitId?: number
  onKaydet: (fd: FormData) => Promise<Sonuc>
}

const inputSinif =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-800'

/** Personel seçimindeki salt okunur kutu ile aynı görünüm — imleç yok. */
function SaltOkunurDeger({ deger }: { deger: string }) {
  return (
    <div className="w-full min-h-[42px] px-3 flex items-center border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-800 select-text">
      {deger.trim() || '—'}
    </div>
  )
}

function Alan({
  etiket,
  children,
  zorunlu,
}: {
  etiket: string
  children: React.ReactNode
  zorunlu?: boolean
}) {
  return (
    <div className="block">
      <AlanEtiketi zorunlu={zorunlu}>{etiket}</AlanEtiketi>
      <div className="mt-1">{children}</div>
    </div>
  )
}

function EvetHayirSecim({
  deger,
  onChange,
}: {
  deger: SaglikEvetHayir
  onChange: (v: SaglikEvetHayir) => void
}) {
  return (
    <div className="flex gap-3 text-sm">
      {(['hayir', 'evet'] as const).map(secenek => (
        <label key={secenek} className="inline-flex items-center gap-1">
          <input type="radio" checked={deger === secenek} onChange={() => onChange(secenek)} />
          {secenek === 'hayir' ? 'Hayır' : 'Evet'}
        </label>
      ))}
    </div>
  )
}

function SayiAdim({
  deger,
  onChange,
}: {
  deger: string
  onChange: (v: string) => void
}) {
  return (
    <input
      type="number"
      min={0}
      step={1}
      inputMode="numeric"
      className={inputSinif}
      value={deger}
      onChange={e => {
        const v = e.target.value
        if (v === '') {
          onChange('')
          return
        }
        if (!/^\d+$/.test(v)) return
        onChange(String(Number(v)))
      }}
    />
  )
}

/** Mal bildirimindeki Accordion ile aynı davranış. */
function Accordion({
  title,
  acik,
  onClick,
  children,
}: {
  title: string
  acik: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
      <button
        type="button"
        onClick={onClick}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 text-left text-sm font-semibold text-slate-800"
      >
        {title}
        <svg
          className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${acik ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {acik ? <div className="p-4 border-t border-slate-100 space-y-4">{children}</div> : null}
    </div>
  )
}

export default function SaglikTaramasiFormClient({
  personeller,
  sabitSicil,
  baslangic,
  kayitId,
  onKaydet,
}: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [eksikAlanlar, setEksikAlanlar] = useState<string[]>([])
  const [seciliSicil, setSeciliSicil] = useState(sabitSicil ?? '')
  const [form, setForm] = useState<SaglikTaramasiForm>(() => ({
    ...baslangic,
    beyan_tarihi: bugunIsoTarih(),
    soy_anne: soyDurumNorm(baslangic.soy_anne),
    soy_baba: soyDurumNorm(baslangic.soy_baba),
  }))
  const beyanRef = useRef<HTMLElement>(null)
  const ozgecmisRef = useRef<HTMLElement>(null)
  const anamnezRef = useRef<HTMLElement>(null)
  // Salt okunur bölümler varsayılan kapalı — veri girişi alanları hemen görünsün.
  const [acikIsyeri, setAcikIsyeri] = useState(false)
  const [acikCalisan, setAcikCalisan] = useState(false)

  function beyanEksikGoster(mesaj?: string) {
    setHata(mesaj ?? 'Muayene beyanı işaretlenmelidir. Kutu, Oluştur düğmesinin hemen üstündedir.')
    beyanRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const aramaOgeleri = useMemo(
    () => personeller.map(p => ({ sicil_no: p.sicil_no, ad_soyad: p.ad_soyad, alt: p.tckn ?? '' })),
    [personeller],
  )

  function beyanYaz(kabul: boolean) {
    yaz('beyan_kabul', kabul)
    if (kabul && hata?.includes('Muayene beyanı')) setHata(null)
  }

  function yaz<K extends keyof SaglikTaramasiForm>(alan: K, deger: SaglikTaramasiForm[K]) {
    setForm(once => ({ ...once, [alan]: deger }))
  }

  async function personelSec(sicil: string) {
    setSeciliSicil(sicil)
    setHata(null)
    if (!sicil) return
    const sonuc = await saglikTaramasiOnDoldur(sicil)
    if (sonuc.hata || !sonuc.form) {
      setHata(sonuc.hata ?? 'Personel bilgisi alınamadı.')
      return
    }
    setForm(once => {
      const sonraki = { ...once }
      for (const alan of SAGLIK_SALT_OKUNUR_ALANLAR) sonraki[alan] = sonuc.form![alan]
      if (!sonraki.beyan_tarihi) sonraki.beyan_tarihi = bugunIsoTarih()
      return sonraki
    })
  }

  function gonder() {
    setHata(null)
    setEksikAlanlar([])
    if (!seciliSicil) {
      setEksikAlanlar(['Personel seçimi'])
      return
    }
    const kayitFormu: SaglikTaramasiForm = {
      ...form,
      beyan_tarihi: bugunIsoTarih(),
      soy_anne: soyDurumNorm(form.soy_anne) || form.soy_anne,
      soy_baba: soyDurumNorm(form.soy_baba) || form.soy_baba,
    }
    const eksikler = saglikTaramasiZorunluEksikler(kayitFormu)
    if (eksikler.length > 0) {
      setEksikAlanlar(eksikler)
      if (eksikler.some(e => e.includes('Muayene beyanı'))) {
        beyanRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (eksikler.some(e => e.startsWith('Özgeçmiş') || e.startsWith('Soy geçmişi'))) {
        ozgecmisRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else if (
        eksikler.some(
          e => e.startsWith('Yakınma') || e.startsWith('Teşhis') || e.startsWith('Tıbbi anamnez'),
        )
      ) {
        anamnezRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      return
    }
    const fd = new FormData()
    fd.set('sicil_no', seciliSicil)
    fd.set('form_json', JSON.stringify(kayitFormu))
    startTransition(async () => {
      const sonuc = await onKaydet(fd)
      if (sonuc?.hata) {
        if (sonuc.hata.includes('Muayene beyanı')) beyanEksikGoster(sonuc.hata)
        else setEksikAlanlar([sonuc.hata])
        return
      }
      router.push(sonuc.id ? `/bildirim/saglik-taramasi/${sonuc.id}` : '/bildirim/saglik-taramasi')
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik={kayitId ? `${SAGLIK_TARAMASI_BASLIK} Düzenle` : `Yeni ${SAGLIK_TARAMASI_BASLIK}`}
        aciklama="İşyeri ve personel kayıtlarında bulunan alanlar salt okunurdur. Fizik muayene, laboratuvar ve kanaat sağlık çalışanı tarafından doldurulur."
      >
        <GeriDugmesi hedef={SAGLIK_TARAMASI_BASLIK} href="/bildirim/saglik-taramasi" />
      </SayfaBasligi>

      <div className="rounded-xl border border-slate-200 bg-white px-6 py-5">
        <p className="text-right text-sm font-bold text-slate-900">EK-2</p>
        <div className="mt-1 text-center">
          <p className="text-sm font-bold tracking-wide text-slate-900">{SAGLIK_TARAMASI_KURUM}</p>
          <p className="mt-1 text-sm text-slate-700">{SAGLIK_TARAMASI_BIRIM}</p>
          <p className="mt-0.5 text-sm text-slate-700">{SAGLIK_TARAMASI_SUBE}</p>
          <p className="mt-3 text-xl font-bold text-slate-900 sm:text-2xl">{SAGLIK_TARAMASI_BELGE_BASLIK}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <PersonelAramaSecim
          personeller={aramaOgeleri}
          value={seciliSicil}
          onChange={sicil => void personelSec(sicil)}
          readOnly={Boolean(sabitSicil) || Boolean(kayitId)}
        />
      </div>

      <Accordion title="İşyerinin" acik={acikIsyeri} onClick={() => setAcikIsyeri(v => !v)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Alan etiket="Unvanı"><SaltOkunurDeger deger={form.isyeri_unvan} /></Alan>
          <Alan etiket="SGK Sicil No"><SaltOkunurDeger deger={form.isyeri_sgk} /></Alan>
          <Alan etiket="Adresi"><SaltOkunurDeger deger={form.isyeri_adres} /></Alan>
          <Alan etiket="Tel No"><SaltOkunurDeger deger={form.isyeri_tel} /></Alan>
          <Alan etiket="Faks No"><SaltOkunurDeger deger={form.isyeri_faks} /></Alan>
          <Alan etiket="E-posta"><SaltOkunurDeger deger={form.isyeri_eposta} /></Alan>
        </div>
      </Accordion>

      <Accordion title="Çalışanın" acik={acikCalisan} onClick={() => setAcikCalisan(v => !v)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Alan etiket="Adı ve Soyadı"><SaltOkunurDeger deger={form.ad_soyad} /></Alan>
          <Alan etiket="T.C. Kimlik No"><SaltOkunurDeger deger={form.tckn} /></Alan>
          <Alan etiket="Doğum yeri"><SaltOkunurDeger deger={form.dogum_yeri} /></Alan>
          <Alan etiket="Doğum tarihi"><SaltOkunurDeger deger={form.dogum_tarihi} /></Alan>
          <Alan etiket="Cinsiyeti"><SaltOkunurDeger deger={form.cinsiyet} /></Alan>
          <Alan etiket="Eğitim durumu"><SaltOkunurDeger deger={form.egitim} /></Alan>
          <Alan etiket="Medeni durumu"><SaltOkunurDeger deger={form.medeni} /></Alan>
          <Alan etiket="Çocuk sayısı"><SaltOkunurDeger deger={form.cocuk_sayisi} /></Alan>
          <Alan etiket="Ev adresi"><SaltOkunurDeger deger={form.ev_adresi} /></Alan>
          <Alan etiket="Tel No"><SaltOkunurDeger deger={form.tel} /></Alan>
          <Alan etiket="Mesleği"><SaltOkunurDeger deger={form.meslek} /></Alan>
          <Alan etiket="Yaptığı iş"><SaltOkunurDeger deger={form.yaptigi_is} /></Alan>
          <Alan etiket="Çalıştığı bölüm"><SaltOkunurDeger deger={form.calistigi_bolum} /></Alan>
        </div>
      </Accordion>

      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-800">
            Daha önce çalıştığı yerler (Zorunlu Alan Değil)
          </h2>
          <button type="button" className="text-sm text-slate-700 underline" onClick={() => yaz('onceki_isler', [...form.onceki_isler, bosOncekiIs()])}>
            Satır ekle
          </button>
        </div>
        <div className="space-y-3">
          {form.onceki_isler.map((satir, indeks) => (
            <div key={indeks} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input className={inputSinif} placeholder="İş kolu" value={satir.is_kolu} onChange={e => {
                const sonraki = form.onceki_isler.slice()
                sonraki[indeks] = { ...satir, is_kolu: e.target.value }
                yaz('onceki_isler', sonraki)
              }} />
              <input className={inputSinif} placeholder="Yaptığı iş" value={satir.yaptigi_is} onChange={e => {
                const sonraki = form.onceki_isler.slice()
                sonraki[indeks] = { ...satir, yaptigi_is: e.target.value }
                yaz('onceki_isler', sonraki)
              }} />
              <input className={inputSinif} placeholder="Giriş-çıkış tarihi" value={satir.giris_cikis} onChange={e => {
                const sonraki = form.onceki_isler.slice()
                sonraki[indeks] = { ...satir, giris_cikis: e.target.value }
                yaz('onceki_isler', sonraki)
              }} />
            </div>
          ))}
        </div>
      </section>

      <section ref={ozgecmisRef} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-800">Özgeçmişi *</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Alan etiket="Kan grubu"><SaltOkunurDeger deger={form.kan_grubu} /></Alan>
          <Alan etiket="Konjenital/kronik hastalık" zorunlu><EvetHayirListe deger={form.konjenital} onChange={v => yaz('konjenital', v)} /></Alan>
          <Alan etiket="Tetanoz" zorunlu><EvetHayirListe deger={form.tetanoz} onChange={v => yaz('tetanoz', v)} /></Alan>
          <Alan etiket="Hepatit" zorunlu><EvetHayirListe deger={form.hepatit} onChange={v => yaz('hepatit', v)} /></Alan>
          <Alan etiket="Bağışıklama diğer" zorunlu><EvetHayirListe deger={form.bagisik_diger} onChange={v => yaz('bagisik_diger', v)} /></Alan>
        </div>
        <h2 className="text-base font-semibold text-slate-800 pt-2">Soy geçmişi *</h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2 text-left font-medium text-slate-700">Anne</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700">Baba</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700">Kardeş</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700">Çocuk</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="px-3 py-3 align-top">
                  <select className={inputSinif} value={soyDurumNorm(form.soy_anne)} onChange={e => yaz('soy_anne', e.target.value)}>
                    <option value="">Seçiniz</option>
                    <option value="sag">Sağ</option>
                    <option value="vefat">Vefat</option>
                  </select>
                </td>
                <td className="px-3 py-3 align-top">
                  <select className={inputSinif} value={soyDurumNorm(form.soy_baba)} onChange={e => yaz('soy_baba', e.target.value)}>
                    <option value="">Seçiniz</option>
                    <option value="sag">Sağ</option>
                    <option value="vefat">Vefat</option>
                  </select>
                </td>
                <td className="px-3 py-3 align-top">
                  <SayiAdim deger={form.soy_kardes} onChange={v => yaz('soy_kardes', v)} />
                </td>
                <td className="px-3 py-3 align-top">
                  <SayiAdim deger={form.soy_cocuk} onChange={v => yaz('soy_cocuk', v)} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section ref={anamnezRef} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-800">Tıbbi anamnez *</h2>
        <p className="text-sm text-slate-600">1. Aşağıdaki yakınmalardan herhangi birini yaşadınız mı?</p>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2 text-left font-medium text-slate-700">Yakınma</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700 w-44">Cevap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SAGLIK_YAKINMALAR.map(madde => (
                <tr key={madde.key}>
                  <td className="px-3 py-2.5 text-slate-800">{madde.etiket}</td>
                  <td className="px-3 py-2.5">
                    <EvetHayirSecim deger={form.yakinmalar[madde.key] ?? ''} onChange={v => yaz('yakinmalar', { ...form.yakinmalar, [madde.key]: v })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-sm text-slate-600 pt-2">2. Aşağıdaki hastalıklardan herhangi biri için teşhis konuldu mu?</p>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2 text-left font-medium text-slate-700">Hastalık</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700 w-44">Cevap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SAGLIK_HASTALIKLAR.map(madde => (
                <tr key={madde.key}>
                  <td className="px-3 py-2.5 text-slate-800">{madde.etiket}</td>
                  <td className="px-3 py-2.5">
                    <EvetHayirSecim deger={form.hastaliklar[madde.key] ?? ''} onChange={v => yaz('hastaliklar', { ...form.hastaliklar, [madde.key]: v })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2 text-left font-medium text-slate-700">Soru</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700 w-44">Cevap</th>
                <th className="px-3 py-2 text-left font-medium text-slate-700">Açıklama (Evet ise)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {([
                ['hastane', 'hastane_tani', '3. Hastanede yattınız mı?', 'Tanı'],
                ['ameliyat', 'ameliyat_neden', '4. Ameliyat oldunuz mu?', 'Neden'],
                ['is_kazasi', 'is_kazasi_ne', '5. İş kazası geçirdiniz mi?', 'Ne oldu'],
                ['meslek_hastaligi', 'meslek_hastaligi_sonuc', '6. Meslek hastalığı şüphesiyle tetkik veya muayene oldunuz mu?', 'Sonuç'],
                ['maluliyet', 'maluliyet_neden', '7. Maluliyet aldınız mı?', 'Nedeni ve oranı'],
                ['tedavi', 'tedavi_nedir', '8. Şu anda herhangi bir tedavi görüyor musunuz?', 'Nedir'],
              ] as const).map(([alan, aciklama, soru, etiket]) => (
                <tr key={alan}>
                  <td className="px-3 py-3 text-slate-800 align-top">{soru}</td>
                  <td className="px-3 py-3 align-top">
                    <EvetHayirSecim deger={form[alan]} onChange={v => yaz(alan, v)} />
                  </td>
                  <td className="px-3 py-3 align-top">
                    {form[alan] === 'evet' ? (
                      <input
                        className={inputSinif}
                        placeholder={etiket}
                        value={form[aciklama]}
                        onChange={e => yaz(aciklama, e.target.value)}
                      />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="px-3 py-3 text-slate-800 align-top">9. Sigara içiyor musunuz?</td>
                <td className="px-3 py-3 align-top">
                  <AlanAliskanlik deger={form.sigara} onChange={v => yaz('sigara', v)} />
                </td>
                <td className="px-3 py-3 align-top">
                  {form.sigara === 'birakmis' ? (
                    <div className="grid grid-cols-1 gap-2">
                      <input className={inputSinif} placeholder="Ne zaman bıraktı" value={form.sigara_birakma} onChange={e => yaz('sigara_birakma', e.target.value)} />
                      <input className={inputSinif} placeholder="Ne kadar süre içti" value={form.sigara_icme_suresi} onChange={e => yaz('sigara_icme_suresi', e.target.value)} />
                      <input className={inputSinif} placeholder="Günde kaç adet" value={form.sigara_adet} onChange={e => yaz('sigara_adet', e.target.value)} />
                    </div>
                  ) : form.sigara === 'evet' ? (
                    <div className="grid grid-cols-1 gap-2">
                      <input className={inputSinif} placeholder="Kaç yıldır" value={form.sigara_yil} onChange={e => yaz('sigara_yil', e.target.value)} />
                      <input className={inputSinif} placeholder="Günde kaç adet" value={form.sigara_gunluk} onChange={e => yaz('sigara_gunluk', e.target.value)} />
                    </div>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-3 text-slate-800 align-top">10. Alkol alıyor musunuz?</td>
                <td className="px-3 py-3 align-top">
                  <AlanAliskanlik deger={form.alkol} onChange={v => yaz('alkol', v)} />
                </td>
                <td className="px-3 py-3 align-top">
                  {form.alkol === 'birakmis' ? (
                    <div className="grid grid-cols-1 gap-2">
                      <input className={inputSinif} placeholder="Kaç yıl önce bıraktı" value={form.alkol_birakma} onChange={e => yaz('alkol_birakma', e.target.value)} />
                      <input className={inputSinif} placeholder="Kaç yıl içti" value={form.alkol_icme_suresi} onChange={e => yaz('alkol_icme_suresi', e.target.value)} />
                      <input className={inputSinif} placeholder="Sıklık" value={form.alkol_siklik} onChange={e => yaz('alkol_siklik', e.target.value)} />
                    </div>
                  ) : form.alkol === 'evet' ? (
                    <div className="grid grid-cols-1 gap-2">
                      <input className={inputSinif} placeholder="Kaç yıldır" value={form.alkol_yil} onChange={e => yaz('alkol_yil', e.target.value)} />
                      <input className={inputSinif} placeholder="Sıklık" value={form.alkol_siklik_evet} onChange={e => yaz('alkol_siklik_evet', e.target.value)} />
                    </div>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        ref={beyanRef}
        className={`bg-white rounded-xl border p-6 space-y-4 ${
          !form.beyan_kabul && hata?.includes('Muayene beyanı')
            ? 'border-red-400'
            : form.beyan_kabul
              ? 'border-emerald-300'
              : 'border-amber-300'
        }`}
      >
        <h2 className="text-base font-semibold text-slate-800">Muayene beyanı *</h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-4 text-slate-800" colSpan={3}>
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4"
                      checked={form.beyan_kabul}
                      onChange={e => beyanYaz(e.target.checked)}
                    />
                    <span>
                      İşe giriş/periyodik muayene olmayı kabul ettiğimi ve muayene sırasında verdiğim bilgilerin doğru ve
                      eksiksiz olduğunu beyan ederim. Özgeçmiş, tıbbi anamnez ve bu beyan doldurulmadan kayıt yapılamaz.
                    </span>
                  </label>
                </td>
              </tr>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-4 py-2 text-left font-medium text-slate-700 w-[40%]">Çalışanın Adı Soyadı</th>
                <th className="px-4 py-2 text-left font-medium text-slate-700 w-[35%]">İMZA</th>
                <th className="px-4 py-2 text-left font-medium text-slate-700 w-[25%]">Tarih</th>
              </tr>
              <tr>
                <td className="px-4 py-4 align-top">
                  <SaltOkunurDeger deger={form.ad_soyad} />
                </td>
                <td className="px-4 py-4 align-top">
                  <div className="min-h-[120px] w-full rounded-lg border border-dashed border-slate-300 bg-slate-50" aria-label="İmza alanı" />
                </td>
                <td className="px-4 py-4 align-top">
                  <SaltOkunurDeger deger={saglikTarihGoster(form.beyan_tarihi || bugunIsoTarih())} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {hata ? <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{hata}</div> : null}

      <FormAltCubugu
        vazgec={{ href: '/bildirim/saglik-taramasi' }}
        kaydet={gonder}
        kaydetEtiket={kayitId ? 'Kaydet' : 'Oluştur'}
        kaydediliyor={pending}
      />

      <Modal
        open={eksikAlanlar.length > 0}
        onClose={() => setEksikAlanlar([])}
        title="Eksik zorunlu alanlar"
        size="md"
      >
        <p className="text-sm text-slate-600 mb-3">
          Kaydetmeden önce aşağıdaki alanları doldurun:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-sm text-slate-800 max-h-[50vh] overflow-auto">
          {eksikAlanlar.map(alan => (
            <li key={alan}>{alan}</li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setEksikAlanlar([])}
            className="px-4 py-2 text-sm rounded-lg bg-slate-800 text-white hover:bg-slate-700"
          >
            Tamam
          </button>
        </div>
      </Modal>
    </div>
  )
}

function EvetHayirListe({
  deger,
  onChange,
}: {
  deger: string
  onChange: (v: string) => void
}) {
  const bilinen = deger === '' || deger === 'evet' || deger === 'hayir'
  return (
    <select className={inputSinif} value={deger} onChange={e => onChange(e.target.value)}>
      <option value="">Seçiniz</option>
      <option value="evet">Evet</option>
      <option value="hayir">Hayır</option>
      {!bilinen ? <option value={deger}>{deger}</option> : null}
    </select>
  )
}

function AlanAliskanlik({
  deger,
  onChange,
}: {
  deger: SaglikAliskanlik
  onChange: (v: SaglikAliskanlik) => void
}) {
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {([
        ['hayir', 'Hayır'],
        ['birakmis', 'Bırakmış'],
        ['evet', 'Evet'],
      ] as const).map(([secenek, etiket]) => (
        <label key={secenek} className="inline-flex items-center gap-1">
          <input type="radio" checked={deger === secenek} onChange={() => onChange(secenek)} />
          {etiket}
        </label>
      ))}
    </div>
  )
}
