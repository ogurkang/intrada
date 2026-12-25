'use client'

import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { AileBilgisi, Cocuk } from './AileClient'
import { baslikYazimBlur, baslikYazimControlledChange, baslikYazimInput } from '@/lib/tr-baslik-yazim-dom'

const MEDENI_HAL_TABAN = ['Evli', 'Bekar'] as const
const IS_DURUMU = ['Çalışıyor', 'Çalışmıyor', 'Emekli', 'Serbest Meslek', 'Diğer']

interface Props {
  kayit: AileBilgisi
  onKaydet: (fd: FormData) => Promise<{ hata?: string }>
}

function normalizeCocuk(c: Cocuk): Cocuk {
  const cinsiyet = c.cinsiyet === 'Erkek' ? 'E' : (c.cinsiyet === 'Kız' || c.cinsiyet === 'Kadın') ? 'K' : c.cinsiyet
  return { ...c, cinsiyet: cinsiyet ?? '', baba_adi: c.baba_adi ?? '', ana_adi: c.ana_adi ?? '' }
}

export default function AileDuzenleClient({ kayit, onKaydet }: Props) {
  const router = useRouter()
  /** Sadece Evli / Bekar; eski kayıtta farklı değer varsa seçim boş başlar */
  const medeniDefault =
    kayit.medeni_hal === 'Evli' || kayit.medeni_hal === 'Bekar' ? kayit.medeni_hal : ''
  const [cocuklar, setCocuklar] = useState<Cocuk[]>(
    (kayit.cocuklar_json ?? []).map(normalizeCocuk)
  )
  const [hata, setHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [isPending, startTransition] = useTransition()

  function cocukEkle() {
    setCocuklar(prev => [...prev, { ad_soyad: '', tckn: '', dogum_tarihi: '', cinsiyet: '', baba_adi: '', ana_adi: '' }])
  }
  function cocukGuncelle(idx: number, alan: keyof Cocuk, deger: string) {
    setCocuklar(prev => prev.map((c, i) => i === idx ? { ...c, [alan]: deger } : c))
  }
  function cocukSil(idx: number) {
    setCocuklar(prev => prev.filter((_, i) => i !== idx))
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setHata(null)
    const fd = new FormData(e.currentTarget)
    fd.set('cocuklar_json', JSON.stringify(cocuklar.filter(c => (c.ad_soyad ?? '').trim())))
    startTransition(async () => {
      const res = await onKaydet(fd)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) setHata(res.hata)
      else {
        router.refresh()
        router.push(`/bildirim/aile/${kayit.id}`)
      }
    })
  }

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-5">
      <input type="hidden" name="sicil_no" value={kayit.sicil_no} />
      <div className="px-3 py-2 bg-slate-50 rounded-lg text-sm">
        <span className="text-slate-500">Personel: </span>
        <span className="font-medium">{kayit.ad_soyad ?? kayit.sicil_no}</span>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Medeni Hal</label>
        <select name="medeni_hal" defaultValue={medeniDefault}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
          <option value="">— Seçiniz —</option>
          {MEDENI_HAL_TABAN.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>

      <div className="border border-slate-200 rounded-lg p-4 space-y-3">
        <p className="text-sm font-semibold text-slate-700">Eş Bilgileri</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-600 mb-1">Ad Soyad</label>
            <input name="esin_ad_soyad" defaultValue={kayit.esin_ad_soyad ?? ''} onInput={baslikYazimInput} onBlur={baslikYazimBlur}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500" />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">TCKN</label>
            <input name="esin_tckn" defaultValue={kayit.esin_tckn ?? ''} maxLength={11}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 font-mono" />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">İş Durumu</label>
            <select name="is_durumu" defaultValue={kayit.is_durumu ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
              <option value="">— Seçiniz —</option>
              {IS_DURUMU.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">Gelir Durumu</label>
            <select name="gelir_durumu" defaultValue={kayit.gelir_durumu ?? ''}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 bg-white">
              <option value="">— Seçiniz —</option>
              <option value="Geliri Var">Geliri Var</option>
              <option value="Geliri Yok">Geliri Yok</option>
            </select>
          </div>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700">Çocuklar ({cocuklar.length})</p>
          <button type="button" onClick={cocukEkle}
            className="text-xs font-medium text-slate-600 border border-slate-300 px-2.5 py-1 rounded-lg hover:bg-slate-50 transition-colors">
            + Çocuk Ekle
          </button>
        </div>
        {cocuklar.length === 0 && (
          <p className="text-xs text-slate-400 text-center py-2">Çocuk kaydı yok</p>
        )}
        {cocuklar.map((c, i) => (
          <div key={i} className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Ad Soyad</label>
              <input value={c.ad_soyad}
                onChange={e => baslikYazimControlledChange(e, v => cocukGuncelle(i, 'ad_soyad', v))}
                placeholder="Ad soyad" required
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-400" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">TCKN</label>
              <input value={c.tckn ?? ''} onChange={e => cocukGuncelle(i, 'tckn', e.target.value.replace(/\D/g, '').slice(0, 11))}
                placeholder="11 hane" maxLength={11}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-slate-400" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Doğum Tarihi</label>
              <input type="date" min="1950-01-01" value={c.dogum_tarihi ?? ''} onChange={e => cocukGuncelle(i, 'dogum_tarihi', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-400" />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Cinsiyet</label>
              <select value={c.cinsiyet ?? ''} onChange={e => cocukGuncelle(i, 'cinsiyet', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-400 bg-white">
                <option value="">—</option>
                <option value="E">E (Erkek)</option>
                <option value="K">K (Kadın)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Baba Adı</label>
              <input value={c.baba_adi ?? ''}
                onChange={e => baslikYazimControlledChange(e, v => cocukGuncelle(i, 'baba_adi', v))}
                placeholder="Baba adı"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-400" />
            </div>
            <div className="flex items-end gap-1">
              <div className="flex-1">
                <label className="block text-xs text-slate-500 mb-1">Ana Adı</label>
                <input value={c.ana_adi ?? ''}
                  onChange={e => baslikYazimControlledChange(e, v => cocukGuncelle(i, 'ana_adi', v))}
                  placeholder="Anne adı"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-slate-400" />
              </div>
              <button type="button" onClick={() => cocukSil(i)}
                className="mb-0.5 p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      {hata && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{hata}</p>}
      <div className="flex justify-end gap-3 pt-1">
        <Link href={`/bildirim/aile/${kayit.id}`}
          className="px-4 py-2 text-sm font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">İptal</Link>
        <button type="submit" disabled={isPending}
          className="px-4 py-2 text-sm font-medium text-white bg-slate-800 rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50">
          {isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </form>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
