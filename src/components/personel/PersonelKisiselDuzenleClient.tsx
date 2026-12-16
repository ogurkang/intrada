'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Tables } from '@/types/database'
import { personelDetayHref } from '@/lib/personel-link'
import type { MahalleTanimSatir } from '@/lib/personel-adres'
import PersonelAdresAlanlari from '@/components/personel/PersonelAdresAlanlari'
import { ayliksizIzindenDon, ayliksizIzniUzat } from '@/app/(dashboard)/personel/[sicil_no]/actions'
import {
  GOREV_DURUMU_OPTIONS,
  GOREV_TURU_OPTIONS,
  gorevTuruAciklamaGoster,
  gorevTuruBitisGoster,
  gorevTuruTarihZorunlu,
  gorevTuruYemekHakkiGoster,
} from '@/lib/gorev-bilgileri'
import {
  askerlikSecenekleriCinsiyet,
  askerlikSuresiMetni,
  askerlikTarihGoster,
} from '@/lib/askerlik-suresi'
import { TASINIR_GOREVI_OPTIONS } from '@/lib/tasinir-gorevi'
import { thHizmetAlaniGosterMi } from '@/lib/th-hizmet-yili'
import { baslikYazimBlur, baslikYazimInput } from '@/lib/tr-baslik-yazim-dom'

type Calisan = Tables<'calisan'>
type CalisanGenisletilmis = Calisan & {
  gorev_turu_bitis_tarihi?: string | null
  gorev_turu_yemek_hakki?: boolean | null
  tasinir_gorevi?: string | null
}

export type PersonelDuzenleModu = 'kisisel' | 'gorevlendirme'

interface Props {
  calisan: CalisanGenisletilmis
  kaynak?: string
  /** kisisel: yalnızca temel+iletişim; gorevlendirme: görev/hizmet/taşınır */
  modu?: PersonelDuzenleModu
  hizmetKaynagi: {
    memuriyet_tarihi: string | null
    kuruma_giris_tarihi: string | null
    hizmet_suresi_yil: number
    hizmet_suresi_ay: number
    hizmet_suresi_gun: number
    kadro_derece_suresi_yil: number
    kadro_derece_suresi_ay: number
    kadro_derece_suresi_gun: number
  }
  onGuncelle: (sicil_no: string, fd: FormData) => Promise<{ hata?: string }>
  yerleskeSecenekleri?: { id: number; ad: string }[]
  seciliYerleskeId?: number | null
  mahalleKayitlari?: MahalleTanimSatir[]
  asilKadroTh?: boolean
  unvanSecenekleri?: { id: number; unvan_adi: string }[]
  /** İptal / kayıt sonrası dönüş (Görevlendirme Bildirimi) */
  iptalHref?: string
}

export default function PersonelKisiselDuzenleClient({
  calisan,
  kaynak,
  modu = 'kisisel',
  hizmetKaynagi,
  onGuncelle,
  yerleskeSecenekleri = [],
  seciliYerleskeId = null,
  mahalleKayitlari = [],
  asilKadroTh = false,
  unvanSecenekleri = [],
  iptalHref,
}: Props) {
  const router = useRouter()
  const [hata, setHata] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [gorevTuru, setGorevTuru] = useState(() => (calisan.gorev_turu?.trim() || 'Çalışan'))
  const [donuModalAcik, setDonuModalAcik] = useState(false)
  const [iseDonus, setIseDonus] = useState('')
  const [donuKayit, setDonuKayit] = useState(false)
  const [donuHata, setDonuHata] = useState<string | null>(null)
  const [uzatModalAcik, setUzatModalAcik] = useState(false)
  const [uzatBaslangic, setUzatBaslangic] = useState('')
  const [uzatBitis, setUzatBitis] = useState('')
  const [uzatKayit, setUzatKayit] = useState(false)
  const [uzatHata, setUzatHata] = useState<string | null>(null)
  const [cinsiyetState] = useState(calisan.cinsiyet ?? '')
  const [askerlikDurumu, setAskerlikDurumu] = useState(calisan.askerlik_durumu ?? '')
  const [askerlikBaslama, setAskerlikBaslama] = useState(
    (calisan as Calisan & { askerlik_baslama_tarihi?: string | null }).askerlik_baslama_tarihi?.slice(0, 10) ?? '',
  )
  const [askerlikTerhis, setAskerlikTerhis] = useState(
    (calisan as Calisan & { askerlik_terhis_tarihi?: string | null }).askerlik_terhis_tarihi?.slice(0, 10) ?? '',
  )
  const askerlikSecenekleri = askerlikSecenekleriCinsiyet(cinsiyetState)
  const askerlikTarihAcik = askerlikTarihGoster(askerlikDurumu)
  const askerlikSure = askerlikTarihAcik ? askerlikSuresiMetni(askerlikBaslama, askerlikTerhis) : ''
  const thHizmetGoster = thHizmetAlaniGosterMi(asilKadroTh, calisan.th_hizmet_baslangic)

  const gorevlendirmeModu = modu === 'gorevlendirme'
  const detayLink = iptalHref
    ?? personelDetayHref(calisan, {
      ...(kaynak ? { kaynak } : {}),
      ...(gorevlendirmeModu ? { sekme: 'gorevlendirme' } : {}),
    })
  const hizmetKilitli = gorevTuru === 'Aylıksız İzin'
  const iseDonGoster = gorevlendirmeModu && (calisan.gorev_turu ?? '').trim() === 'Aylıksız İzin'
  const onizleBitis = iseDonus
    ? (() => {
        const d = new Date(iseDonus)
        d.setDate(d.getDate() - 1)
        return d.toLocaleDateString('tr-TR')
      })()
    : null

  async function iseDon() {
    if (!iseDonus) {
      setDonuHata('İşe dönüş tarihi zorunludur.')
      return
    }
    setDonuKayit(true)
    setDonuHata(null)
    const sonuc = await ayliksizIzindenDon(calisan.sicil_no, iseDonus)
    setDonuKayit(false)
    if (sonuc.hata) {
      setDonuHata(sonuc.hata)
      return
    }
    setDonuModalAcik(false)
    setIseDonus('')
    router.push(iptalHref || '/bildirim/gorevlendirme')
    router.refresh()
  }

  async function izniUzat() {
    if (!uzatBaslangic || !uzatBitis) {
      setUzatHata('Yeni başlangıç ve bitiş tarihleri zorunludur.')
      return
    }
    if (uzatBitis < uzatBaslangic) {
      setUzatHata('Bitiş tarihi başlangıç tarihinden önce olamaz.')
      return
    }
    setUzatKayit(true)
    setUzatHata(null)
    const sonuc = await ayliksizIzniUzat(calisan.sicil_no, uzatBaslangic, uzatBitis)
    setUzatKayit(false)
    if (sonuc.hata) {
      setUzatHata(sonuc.hata)
      return
    }
    setUzatModalAcik(false)
    setUzatBaslangic('')
    setUzatBitis('')
    router.push(iptalHref || '/bildirim/gorevlendirme')
    router.refresh()
  }

  const gorevTarihGoster = gorevTuruBitisGoster(gorevTuru)
  const gorevTarihZorunlu = gorevTuruTarihZorunlu(gorevTuru)
  const gorevBitisGoster = gorevTuruBitisGoster(gorevTuru)
  const gorevAciklamaGoster = gorevTuruAciklamaGoster(gorevTuru)
  const gorevYemekHakkiGoster = gorevTuruYemekHakkiGoster(gorevTuru)

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const res = await onGuncelle(calisan.sicil_no, fd)
      if (res.hata) setHata(res.hata)
      else router.push(detayLink)
    })
  }

  const hk = hizmetKaynagi
  const baslik = gorevlendirmeModu
    ? `Görevlendirme Bilgilerini Düzenle — ${calisan.ad_soyad}`
    : `Kişisel Bilgileri Düzenle — ${calisan.ad_soyad}`

  return (
    <>
    <div>
      <div className="mb-6 flex items-center gap-4">
        <Link href={detayLink}
          className="text-sm font-medium text-slate-600 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50">
          ← İptal
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="hidden" name="duzenle_modu" value={modu} />

          {!gorevlendirmeModu && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Adı Soyadı *</label>
              <input name="ad_soyad" defaultValue={calisan.ad_soyad} required onInput={baslikYazimInput} onBlur={baslikYazimBlur}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">TCKN</label>
              <input name="tckn" defaultValue={calisan.tckn ?? ''} maxLength={11}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">SGK/SSK Sicil No</label>
              <input
                name="sgk_ssk_sicil_no"
                defaultValue={(calisan as Calisan & { sgk_ssk_sicil_no?: string | null }).sgk_ssk_sicil_no ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Doğum Tarihi</label>
              <input name="dogum_tarihi" type="date" defaultValue={calisan.dogum_tarihi ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Cinsiyet</label>
              <select name="cinsiyet" defaultValue={calisan.cinsiyet ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500">
                <option value="">—</option>
                <option value="Erkek">Erkek</option>
                <option value="Kadın">Kadın</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Kan Grubu</label>
              <select name="kan_grubu" defaultValue={calisan.kan_grubu ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500">
                <option value="">—</option>
                {['A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-', '0 Rh+', '0 Rh-'].map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Doğum Yeri</label>
              <input name="dogum_yeri" defaultValue={calisan.dogum_yeri ?? ''} onInput={baslikYazimInput} onBlur={baslikYazimBlur}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Anne Adı</label>
              <input name="anne_adi" defaultValue={calisan.anne_adi ?? ''} onInput={baslikYazimInput} onBlur={baslikYazimBlur}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Baba Adı</label>
              <input name="baba_adi" defaultValue={calisan.baba_adi ?? ''} onInput={baslikYazimInput} onBlur={baslikYazimBlur}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Askerlik</label>
              <select
                name="askerlik_durumu"
                value={askerlikDurumu}
                onChange={e => {
                  const d = e.target.value
                  setAskerlikDurumu(d)
                  if (!askerlikTarihGoster(d)) {
                    setAskerlikBaslama('')
                    setAskerlikTerhis('')
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
              >
                <option value="">— Seçin —</option>
                {askerlikSecenekleri.map(a => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            {askerlikTarihAcik && (
              <>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Başlama Tarihi</label>
                  <input
                    key={`askerlik-baslama-${askerlikDurumu}`}
                    name="askerlik_baslama_tarihi"
                    type="date"
                    defaultValue={askerlikBaslama}
                    onChange={e => setAskerlikBaslama(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Terhis Tarihi</label>
                  <input
                    key={`askerlik-terhis-${askerlikDurumu}`}
                    name="askerlik_terhis_tarihi"
                    type="date"
                    defaultValue={askerlikTerhis}
                    onChange={e => setAskerlikTerhis(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    Askerlik süresi: <span className="font-medium text-slate-800">{askerlikSure || '—'}</span>
                  </p>
                </div>
              </>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Telefon</label>
              <input name="telefon" defaultValue={calisan.telefon ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">E-posta</label>
              <input name="e_posta" type="email" defaultValue={calisan.e_posta ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Adres</label>
              <PersonelAdresAlanlari
                mahalleKayitlari={mahalleKayitlari}
                initialMahalleId={(calisan as Calisan & { mahalle_id?: number | null }).mahalle_id ?? null}
                initialAdresDetay={(calisan as Calisan & { adres_detay?: string | null }).adres_detay ?? null}
                legacyAdresi={calisan.adresi}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Yakını</label>
              <input name="yakini" defaultValue={calisan.yakini ?? ''} onInput={baslikYazimInput} onBlur={baslikYazimBlur}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Yakın Telefon</label>
              <input name="yakini_telefonu" defaultValue={calisan.yakini_telefonu ?? ''}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
            </div>
          </div>
          )}

          {gorevlendirmeModu && (
          <>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Görev Bilgileri</p>
            <p className="text-xs text-slate-500 mb-3">
              Norm kadro kaydından bağımsızdır; personel sicili ile taşınır. Kadro değişse de buradan güncellenir.
            </p>
            <div className="grid grid-cols-2 gap-4 mb-3">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev yeri</label>
                <input
                  name="gorev_yeri"
                  defaultValue={calisan.gorev_yeri ?? ''}
                  placeholder="Örn. şube, servis, birim"
                  onInput={baslikYazimInput}
                  onBlur={baslikYazimBlur}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Yerleşke adresi</label>
                {yerleskeSecenekleri.length === 0 ? (
                  <p className="text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    Görev müdürlüğü için tanımlı yerleşke yok.
                  </p>
                ) : (
                  <select
                    name="yerleske_adresi_id"
                    defaultValue={seciliYerleskeId ?? ''}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                  >
                    {yerleskeSecenekleri.map(y => (
                      <option key={y.id} value={y.id}>{y.ad}</option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev türü</label>
                <select
                  name="gorev_turu"
                  value={gorevTuru}
                  onChange={e => setGorevTuru(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  {GOREV_TURU_OPTIONS.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Görev türü tarihi{gorevTarihZorunlu && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                {!gorevTarihGoster && <input type="hidden" name="gorev_turu_tarihi" value="" />}
                {gorevTarihGoster ? (
                  <input
                    name="gorev_turu_tarihi"
                    type="date"
                    defaultValue={(calisan.gorev_turu_tarihi ?? '').toString().slice(0, 10)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
                {!gorevTarihGoster && (
                  <p className="text-[11px] text-slate-400 mt-1">Çalışan seçiliyken tarih girilmez.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev türü bitiş tarihi</label>
                {!gorevBitisGoster && <input type="hidden" name="gorev_turu_bitis_tarihi" value="" />}
                {gorevBitisGoster ? (
                  <input
                    name="gorev_turu_bitis_tarihi"
                    type="date"
                    defaultValue={(calisan.gorev_turu_bitis_tarihi ?? '').toString().slice(0, 10)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görevlendirme açıklaması</label>
                {!gorevAciklamaGoster && <input type="hidden" name="gorev_turu_aciklama" value="" />}
                {gorevAciklamaGoster ? (
                  <input
                    name="gorev_turu_aciklama"
                    type="text"
                    defaultValue={calisan.gorev_turu_aciklama ?? ''}
                    placeholder="Görevlendirilen birim / not"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                ) : (
                  <p className="text-sm text-slate-400 py-2 border border-dashed border-slate-200 rounded-lg px-3 bg-slate-50">
                    —
                  </p>
                )}
              </div>
              {!gorevYemekHakkiGoster && <input type="hidden" name="gorev_turu_yemek_hakki" value="" />}
              {gorevYemekHakkiGoster && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Yemek hakkı var mı?</label>
                  <select
                    name="gorev_turu_yemek_hakki"
                    defaultValue={
                      calisan.gorev_turu_yemek_hakki === true  ? 'evet'
                      : calisan.gorev_turu_yemek_hakki === false ? 'hayir'
                      : ''
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                  >
                    <option value="">— Seçin —</option>
                    <option value="evet">Evet</option>
                    <option value="hayir">Hayır</option>
                  </select>
                </div>
              )}
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Görev durumu</label>
                <select
                  name="gorev_durumu"
                  defaultValue={calisan.gorev_durumu ?? 'Diğer'}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  {GOREV_DURUMU_OPTIONS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Yürüttüğü unvan</label>
                <select
                  name="yuruttugu_unvan_id"
                  defaultValue={calisan.yuruttugu_unvan_id ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  <option value="">Seçiniz</option>
                  {unvanSecenekleri.map(u => (
                    <option key={u.id} value={u.id}>{u.unvan_adi}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Seçilirse SDS, bu unvanın kazanç tanımıyla kıyaslanır.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 mt-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Hizmet Bilgileri</p>
            <p className="text-xs text-slate-500 mb-3">
              Memuriyet ve kuruma giriş tarihleri ana kadro kaydıyla eşlenir (kadro varsa orada da güncellenir). Hizmet süresi 360 günlük yıl esasına göre (1 ay = 30 gün) girilir.
            </p>
            {hizmetKilitli && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3">
                Aylıksız izin seçili: hizmet süresi bu kayıt güncellenene kadar değiştirilmez (ilerleme durur). Görev türü veya tarihi değiştiğinde tekrar düzenlenebilir.
              </p>
            )}
            {iseDonGoster && (
              <div className="mb-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDonuModalAcik(true)
                    setDonuHata(null)
                    setIseDonus('')
                  }}
                  className="px-4 py-2 text-sm font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
                >
                  İşe Döndü
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUzatModalAcik(true)
                    setUzatHata(null)
                    setUzatBaslangic('')
                    setUzatBitis('')
                  }}
                  className="px-4 py-2 text-sm font-medium bg-slate-700 text-white rounded-lg hover:bg-slate-800 transition-colors"
                >
                  İzni Uzattı
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Memuriyete giriş</label>
                <input
                  name="memuriyet_tarihi"
                  type="date"
                  defaultValue={hk.memuriyet_tarihi?.slice(0, 10) ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Kuruma giriş</label>
                <input
                  name="kuruma_giris_tarihi"
                  type="date"
                  defaultValue={hk.kuruma_giris_tarihi?.slice(0, 10) ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
            </div>
            <p className="text-xs font-medium text-slate-600 mb-2">Hizmet süresi</p>
            <div className="grid grid-cols-3 gap-3 max-w-lg">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Yıl</label>
                <input
                  name="hizmet_suresi_yil"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.hizmet_suresi_yil}
                  disabled={hizmetKilitli}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Ay</label>
                <input
                  name="hizmet_suresi_ay"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.hizmet_suresi_ay}
                  disabled={hizmetKilitli}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Gün</label>
                <input
                  name="hizmet_suresi_gun"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.hizmet_suresi_gun}
                  disabled={hizmetKilitli}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-100"
                />
              </div>
            </div>
            <p className="text-xs font-medium text-slate-600 mb-2 mt-4">Kadro Derecesine Sayılan Süre (68/B)</p>
            <div className="grid grid-cols-3 gap-3 max-w-lg">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Yıl</label>
                <input
                  name="kadro_derece_suresi_yil"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.kadro_derece_suresi_yil}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Ay</label>
                <input
                  name="kadro_derece_suresi_ay"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.kadro_derece_suresi_ay}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Gün</label>
                <input
                  name="kadro_derece_suresi_gun"
                  type="number"
                  min={0}
                  step={1}
                  defaultValue={hk.kadro_derece_suresi_gun}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
              </div>
            </div>
            {thHizmetGoster && (
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Teknik Hizmet Yılı{asilKadroTh && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                  <input
                    name="th_hizmet_baslangic"
                    type="date"
                    defaultValue={(calisan.th_hizmet_baslangic ?? '').toString().slice(0, 10)}
                    required={asilKadroTh}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Asil TH kadroya geçiş tarihi. Yan ödeme −5 / +5 bu tarihe göre hesaplanır.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-5 mt-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Taşınır Görevi</p>
            <p className="text-xs text-slate-500 mb-3">
              Taşınır Mal Yönetmeliği kapsamındaki görevlendirme. Boş bırakılabilir.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Taşınır görevi</label>
                <select
                  name="tasinir_gorevi"
                  defaultValue={calisan.tasinir_gorevi ?? ''}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500"
                >
                  <option value="">Seçiniz</option>
                  {TASINIR_GOREVI_OPTIONS.map(o => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          </>
          )}

          {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <Link href={detayLink}
              className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50">İptal</Link>
            <button type="submit" disabled={isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 disabled:opacity-50">
              {isPending ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>

    {donuModalAcik && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-800">İşe Dönüş Tarihi</h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">İşe başladığı gün</label>
            <input
              type="date"
              value={iseDonus}
              onChange={e => setIseDonus(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          {onizleBitis && (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Sisteme kaydedilecek aylıksız izin bitiş tarihi:{' '}
              <span className="font-medium text-slate-700">{onizleBitis}</span>
            </p>
          )}
          <div className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 space-y-1">
            <p className="font-semibold">Aylık Yemek (+1 Kuralı)</p>
            <p>
              Girilen tarih personelin işe başladığı gündür. Sisteme bu tarihten bir önceki gün aylıksız
              iznin bitiş tarihi olarak kaydedilir. Dönüş bugün veya daha önceyse görev türü Çalışan olur;
              aylık yemek hakkı işe dönüş gününden itibaren hesaplanır.
            </p>
          </div>
          {donuHata && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{donuHata}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDonuModalAcik(false)}
              disabled={donuKayit}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={iseDon}
              disabled={donuKayit || !iseDonus}
              className="px-4 py-2 text-sm font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50"
            >
              {donuKayit ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </div>
      </div>
    )}

    {uzatModalAcik && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-800">Aylıksız İzni Uzat</h3>
          {(calisan.gorev_turu_tarihi || calisan.gorev_turu_bitis_tarihi) && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Mevcut dönem arşive alınır:{' '}
              <span className="font-medium text-slate-800">
                {(calisan.gorev_turu_tarihi ?? '').toString().slice(0, 10) || '—'}
                {' – '}
                {(calisan.gorev_turu_bitis_tarihi ?? '').toString().slice(0, 10) || '—'}
              </span>
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Yeni başlangıç</label>
              <input
                type="date"
                value={uzatBaslangic}
                onChange={e => setUzatBaslangic(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Yeni bitiş</label>
              <input
                type="date"
                value={uzatBitis}
                onChange={e => setUzatBitis(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              />
            </div>
          </div>
          <p className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
            Biten dönemin üzerine yazılmaz. Önceki tarih aralığı arşivlenir; personelde yalnızca yeni
            başlangıç ve bitiş kalır. Görev türü Aylıksız İzin olarak devam eder.
          </p>
          {uzatHata && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{uzatHata}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUzatModalAcik(false)}
              disabled={uzatKayit}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={izniUzat}
              disabled={uzatKayit || !uzatBaslangic || !uzatBitis}
              className="px-4 py-2 text-sm font-medium bg-slate-700 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {uzatKayit ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  )
}
