'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { OgrenimSatirInput } from '@/app/(dashboard)/bildirim/ogrenim/actions'
import { ogrenimSatirlariEkle } from '@/app/(dashboard)/bildirim/ogrenim/actions'
import OgrenimIsaretAciklama from '@/components/bildirim/OgrenimIsaretAciklama'
import YokOgrenimKademeliSecim, {
  atlasDuzeyFiltre,
  bosYokSecim,
  lisansustuMu,
  type YokOgrenimSecim,
} from '@/components/bildirim/YokOgrenimKademeliSecim'
import { broadcastIntradaRefresh } from '@/lib/intrada-tab-sync'
import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { baslikYazimControlledChange } from '@/lib/tr-baslik-yazim-dom'

type Satir = OgrenimSatirInput & { yok: YokOgrenimSecim }

function bosSatir(ogrenimTurleri: { isim: string }[]): Satir {
  return {
    ogrenim_turu: ogrenimTurleri[0]?.isim ?? '',
    okul_adi: null,
    bolum: null,
    mezuniyet_tarihi: null,
    meslegi: null,
    varsayilan: false,
    kadrosu_ile_ilgili: false,
    teknik_ogrenim: false,
    yok: bosYokSecim(),
  }
}

interface Props {
  personeller: { sicil_no: string; ad_soyad: string }[]
  ogrenimTurleri: { id: number; isim: string }[]
  initialSicil?: string
  onboarding?: boolean
}

export default function OgrenimYeniClient({
  personeller,
  ogrenimTurleri,
  initialSicil = '',
  onboarding = false,
}: Props) {
  const router = useRouter()
  const [sicilArama, setSicilArama] = useState('')
  const [secilenSicil, setSecilenSicil] = useState(() =>
    personeller.some(p => p.sicil_no === initialSicil) ? initialSicil : '',
  )
  const [aramaAcik, setAramaAcik] = useState(false)
  const [satirlar, setSatirlar] = useState<Satir[]>(() =>
    ogrenimTurleri.length ? [bosSatir(ogrenimTurleri)] : []
  )
  const [hata, setHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [isPending, startTransition] = useTransition()

  const filtreliPersonel = personeller
    .filter(
      (p) =>
        !sicilArama.trim() ||
        p.sicil_no.includes(sicilArama) ||
        p.ad_soyad.toLocaleLowerCase('tr-TR').includes(sicilArama.toLocaleLowerCase('tr-TR'))
    )
    .slice(0, 8)

  const secilen = personeller.find((p) => p.sicil_no === secilenSicil)

  function satirEkle() {
    setSatirlar((s) => [...s, bosSatir(ogrenimTurleri)])
  }

  function satirSil(idx: number) {
    setSatirlar((s) => (s.length <= 1 ? s : s.filter((_, i) => i !== idx)))
  }

  function satirDegistir(idx: number, patch: Partial<Satir>) {
    setSatirlar((s) => s.map((row, i) => (i === idx ? { ...row, ...patch } : row)))
  }

  function kaydet() {
    setHata(null)
    if (!secilenSicil.trim()) {
      setHata('Personel seçin.')
      return
    }
    const dolu = satirlar.filter((s) => (s.ogrenim_turu ?? '').trim() || (s.okul_adi ?? '').trim())
    if (!dolu.length) {
      setHata('En az bir satırda öğrenim türü veya okul bilgisi girin.')
      return
    }
    if (onboarding && dolu.filter(s => s.varsayilan).length !== 1) {
      setHata('Kazanç hesabı için öğrenim kayıtlarından tam olarak birini Varsayılan seçin.')
      return
    }
    startTransition(async () => {
      const payload = dolu.map(({ yok, ...rest }) => ({
        ...rest,
        yok_universite_id: yok.yok_universite_id,
        yok_akademik_birim_id: yok.yok_akademik_birim_id,
        yok_program_id: yok.yok_program_id,
        ogrenim_suresi_yil: yok.ogrenim_suresi_yil,
        okul_adi: yok.okul_adi ?? rest.okul_adi,
        bolum: yok.bolum ?? rest.bolum,
        ogrenim_turu: yok.ogrenim_turu_onerisi || rest.ogrenim_turu,
      }))
      const res = await ogrenimSatirlariEkle(secilenSicil, payload)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) setHata(res.hata)
      else {
        broadcastIntradaRefresh('ogrenim')
        if (onboarding) {
          router.push(`/personel/${encodeURIComponent(secilenSicil)}/hazirlik`)
          return
        }
        if (typeof window !== 'undefined' && window.opener) {
          try {
            window.opener.postMessage({ source: 'intrada-ogrenim-yeni', type: 'refresh' }, window.location.origin)
          } catch {
            window.opener.postMessage({ source: 'intrada-ogrenim-yeni', type: 'refresh' }, '*')
          }
        }
        if (typeof window !== 'undefined') window.close()
      }
    })
  }

  if (!ogrenimTurleri.length) {
    return (
      <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-4">
        Tanımlarda öğrenim türü yok. Önce Tanımlar → Öğrenim ekranından tür ekleyin.
      </p>
    )
  }

  return (
    <>
    <div className="space-y-6">
      {hata && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div>}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">Personel</label>
        {secilen ? (
          <div className="flex items-center justify-between p-3 border border-green-300 bg-green-50 rounded-lg">
            <div>
              <span className="font-medium text-slate-800">{secilen.ad_soyad}</span>
              <span className="text-xs text-slate-500 ml-2 font-mono">{secilen.sicil_no}</span>
            </div>
            <button type="button" onClick={() => setSecilenSicil('')} className="text-xs text-slate-600 hover:text-slate-900">
              Değiştir
            </button>
          </div>
        ) : (
          <div>
            <div className="relative max-w-md">
              <input
                placeholder="İsim veya sicil ara…"
                value={sicilArama}
                onChange={(e) => {
                  setSicilArama(e.target.value)
                  setAramaAcik(true)
                }}
                onFocus={() => setAramaAcik(true)}
                onBlur={() => setTimeout(() => setAramaAcik(false), 200)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              {aramaAcik && filtreliPersonel.length > 0 && (
                <ul className="absolute z-10 left-0 right-0 mt-1 border border-slate-200 rounded-lg max-h-48 overflow-y-auto divide-y divide-slate-100 bg-white shadow-lg">
                  {filtreliPersonel.map((p) => (
                    <li key={p.sicil_no}>
                      <button
                        type="button"
                        className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                        onMouseDown={() => {
                          setSecilenSicil(p.sicil_no)
                          setSicilArama('')
                          setAramaAcik(false)
                        }}
                      >
                        {p.ad_soyad} <span className="text-slate-400 font-mono text-xs ml-1">{p.sicil_no}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-600">Tek satır veya birden çok satır ekleyin. Kayıtta sekme kapanır.</p>
        <button
          type="button"
          onClick={satirEkle}
          className="text-sm font-medium border border-slate-300 rounded-lg px-3 py-1.5 hover:bg-slate-50"
        >
          + Satır ekle
        </button>
      </div>

      <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
        {satirlar.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50/80"
          >
            <label className="text-xs text-slate-600 md:col-span-2 xl:col-span-3">
              Öğrenim türü
              <select
                className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm bg-white"
                value={row.ogrenim_turu}
                onChange={(e) => {
                  const tur = e.target.value
                  satirDegistir(idx, {
                    ogrenim_turu: tur,
                    yok: bosYokSecim(),
                    okul_adi: null,
                    bolum: null,
                    ogrenim_suresi_yil: null,
                    yok_universite_id: null,
                    yok_akademik_birim_id: null,
                    yok_program_id: null,
                  })
                }}
              >
                {ogrenimTurleri.map((t) => (
                  <option key={t.id} value={t.isim}>
                    {t.isim}
                  </option>
                ))}
              </select>
            </label>
            <div className="md:col-span-2 xl:col-span-3">
              <YokOgrenimKademeliSecim
                key={`yok-${idx}-${row.ogrenim_turu}`}
                value={row.yok}
                ogrenimTuru={row.ogrenim_turu}
                disabled={isPending}
                onChange={yok => {
                  satirDegistir(idx, {
                    yok,
                    okul_adi: yok.okul_adi ?? null,
                    bolum: yok.bolum ?? null,
                    ogrenim_turu: yok.ogrenim_turu_onerisi || row.ogrenim_turu,
                    ogrenim_suresi_yil: yok.ogrenim_suresi_yil,
                    yok_universite_id: yok.yok_universite_id,
                    yok_akademik_birim_id: yok.yok_akademik_birim_id,
                    yok_program_id: yok.yok_program_id,
                  })
                }}
              />
            </div>
            {(() => {
              const modu = atlasDuzeyFiltre(row.ogrenim_turu)
              const ls = lisansustuMu(modu)
              const katalogTam =
                Boolean(row.yok.yok_universite_id) &&
                (ls ? Boolean(row.yok.bolum || row.yok.enstitu_adi) : Boolean(row.yok.yok_program_id))
              if (katalogTam) {
                return (
                  <div className="text-xs text-slate-600 md:col-span-2 space-y-0.5">
                    <p>
                      Okul: <span className="font-medium text-slate-800">{row.okul_adi ?? '—'}</span>
                    </p>
                    <p>
                      Bölüm / program:{' '}
                      <span className="font-medium text-slate-800">{row.bolum ?? '—'}</span>
                    </p>
                  </div>
                )
              }
              // Lisansüstü: enstitü/program YÖK kutusunda; önlisans/lisans program seçilince yukarıdaki özet
              if (ls && row.yok.yok_universite_id) return null
              if (row.yok.yok_program_id && row.yok.yok_universite_id) return null
              return (
                <>
                  <label className="text-xs text-slate-600">
                    Okul adı
                    <input
                      className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
                      value={row.okul_adi ?? ''}
                      onChange={e =>
                        baslikYazimControlledChange(e, v => satirDegistir(idx, { okul_adi: v || null }))
                      }
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Bölüm
                    <input
                      className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
                      value={row.bolum ?? ''}
                      onChange={e =>
                        baslikYazimControlledChange(e, v => satirDegistir(idx, { bolum: v || null }))
                      }
                    />
                  </label>
                </>
              )
            })()}
            <label className="text-xs text-slate-600">
              Mesleği
              <input
                className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
                value={row.meslegi ?? ''}
                onChange={(e) => baslikYazimControlledChange(e, v => satirDegistir(idx, { meslegi: v || null }))}
              />
            </label>
            <label className="text-xs text-slate-600">
              Mezuniyet Tarihi
              <input
                type="date" min="1950-01-01"
                className="mt-1 w-full border rounded-lg px-2 py-1.5 text-sm"
                value={(row.mezuniyet_tarihi ?? '').toString().slice(0, 10)}
                onChange={(e) => satirDegistir(idx, { mezuniyet_tarihi: e.target.value || null })}
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 mt-6 md:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                checked={row.varsayilan}
                onChange={(e) => satirDegistir(idx, { varsayilan: e.target.checked })}
              />
              Varsayılan öğrenim
              <OgrenimIsaretAciklama tur="varsayilan" />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 mt-6 md:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                checked={row.kadrosu_ile_ilgili}
                onChange={(e) => satirDegistir(idx, { kadrosu_ile_ilgili: e.target.checked })}
              />
              Kadrosu ile ilgili
              <OgrenimIsaretAciklama tur="kadrosu_ile_ilgili" />
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700 mt-6 md:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                checked={row.teknik_ogrenim}
                onChange={(e) => satirDegistir(idx, { teknik_ogrenim: e.target.checked })}
              />
              Teknik Öğrenim
              <OgrenimIsaretAciklama tur="teknik_ogrenim" />
            </label>
            <div className="flex items-end justify-end md:col-span-2 xl:col-span-3">
              <button type="button" onClick={() => satirSil(idx)} className="text-sm text-red-600" disabled={satirlar.length <= 1}>
                Satırı sil
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={isPending || !secilenSicil}
          onClick={kaydet}
          className="px-5 py-2.5 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
        >
          {isPending ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
