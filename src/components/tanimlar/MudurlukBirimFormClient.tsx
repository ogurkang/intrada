'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  AlanEtiketi,
  FormAltCubugu,
  IkincilDugme,
} from '@/components/ui/ListeSayfasi'
import TanimEkleListeGeriLink from '@/components/tanimlar/TanimEkleListeGeriLink'
import {
  mudurlukBirimGuncelle,
  mudurlukBirimTopluEkle,
  type MudurlukBirimTopluSatir,
} from '@/app/(dashboard)/tanimlar/mudurluk-birimleri/actions'
import { kaydetSonrasiKapatVeYenile } from '@/lib/intrada-tab-sync'
import type { MudurlukBirimMudurlukSecenek } from '@/lib/tanim-mudurluk-birim'

type Satir = {
  key: string
  birim_adi: string
  mudurluk_id: number | ''
  yerleske_adresi_idler: number[]
}

function bosSatir(): Satir {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    birim_adi: '',
    mudurluk_id: '',
    yerleske_adresi_idler: [],
  }
}

type Props =
  | {
      mod: 'ekle'
      mudurlukler: MudurlukBirimMudurlukSecenek[]
      saltOkunur?: boolean
    }
  | {
      mod: 'duzenle' | 'goruntule'
      mudurlukler: MudurlukBirimMudurlukSecenek[]
      kayitId: number
      baslangic: MudurlukBirimTopluSatir
      saltOkunur?: boolean
    }

export default function MudurlukBirimFormClient(props: Props) {
  const saltOkunur = props.saltOkunur === true || props.mod === 'goruntule'
  const [isPending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [satirlar, setSatirlar] = useState<Satir[]>(() => {
    if (props.mod === 'ekle') return [bosSatir(), bosSatir()]
    return [
      {
        key: 'tek',
        birim_adi: props.baslangic.birim_adi,
        mudurluk_id: props.baslangic.mudurluk_id,
        yerleske_adresi_idler: [...props.baslangic.yerleske_adresi_idler],
      },
    ]
  })

  const mudById = useMemo(
    () => new Map(props.mudurlukler.map(m => [m.id, m] as const)),
    [props.mudurlukler],
  )

  function satirDegistir(idx: number, patch: Partial<Satir>) {
    setSatirlar(prev =>
      prev.map((s, i) => {
        if (i !== idx) return s
        const next = { ...s, ...patch }
        if (patch.mudurluk_id !== undefined && patch.mudurluk_id !== s.mudurluk_id) {
          next.yerleske_adresi_idler = []
        }
        return next
      }),
    )
  }

  function yerleskeToggle(idx: number, yerleskeId: number, checked: boolean) {
    setSatirlar(prev =>
      prev.map((s, i) => {
        if (i !== idx) return s
        const set = new Set(s.yerleske_adresi_idler)
        if (checked) set.add(yerleskeId)
        else set.delete(yerleskeId)
        return { ...s, yerleske_adresi_idler: [...set] }
      }),
    )
  }

  function kaydet() {
    setHata(null)
    if (props.mod === 'ekle') {
      const payload: MudurlukBirimTopluSatir[] = []
      for (const s of satirlar) {
        const birim_adi = s.birim_adi.trim()
        if (!birim_adi && s.mudurluk_id === '' && !s.yerleske_adresi_idler.length) continue
        if (!birim_adi) {
          setHata('Birim adı zorunludur.')
          return
        }
        if (s.mudurluk_id === '') {
          setHata('Bağlı müdürlük seçilmelidir.')
          return
        }
        if (!s.yerleske_adresi_idler.length) {
          setHata(`«${birim_adi}» için en az bir yerleşke seçin.`)
          return
        }
        payload.push({
          birim_adi,
          mudurluk_id: Number(s.mudurluk_id),
          yerleske_adresi_idler: s.yerleske_adresi_idler,
        })
      }
      if (!payload.length) {
        setHata('En az bir birim satırı doldurulmalıdır.')
        return
      }
      startTransition(async () => {
        const res = await mudurlukBirimTopluEkle(payload)
        if (res.hata) setHata(res.hata)
        else kaydetSonrasiKapatVeYenile('mudurluk-birimleri', '/tanimlar/mudurluk-birimleri')
      })
      return
    }

    const s = satirlar[0]
    if (!s.birim_adi.trim()) {
      setHata('Birim adı zorunludur.')
      return
    }
    if (s.mudurluk_id === '') {
      setHata('Bağlı müdürlük seçilmelidir.')
      return
    }
    if (!s.yerleske_adresi_idler.length) {
      setHata('En az bir yerleşke seçilmelidir.')
      return
    }
    startTransition(async () => {
      const res = await mudurlukBirimGuncelle(props.kayitId, {
        birim_adi: s.birim_adi.trim(),
        mudurluk_id: Number(s.mudurluk_id),
        yerleske_adresi_idler: s.yerleske_adresi_idler,
      })
      if (res.hata) setHata(res.hata)
      else kaydetSonrasiKapatVeYenile('mudurluk-birimleri', '/tanimlar/mudurluk-birimleri')
    })
  }

  const baslik =
    props.mod === 'ekle' ? 'Birim Ekle' : props.mod === 'duzenle' ? 'Birim Düzenle' : 'Birim Görüntüle'
  const aciklama =
    props.mod === 'ekle'
      ? 'Birden fazla birim ekleyebilirsiniz. Kaydet sonrası sekme kapanır; liste yenilenir (ilk kaydedilen üstte).'
      : props.mod === 'goruntule'
        ? 'Salt okunur görünüm.'
        : 'Birim bilgilerini güncelleyin. Kaydet sonrası sekme kapanır.'

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">{aciklama}</p>
        </div>
        <TanimEkleListeGeriLink href="/tanimlar/mudurluk-birimleri" label="Müdürlük Birimleri listesi" />
      </div>

      {hata ? (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {hata}
        </div>
      ) : null}

      <div className="space-y-4">
        {satirlar.map((satir, idx) => {
          const mud = satir.mudurluk_id === '' ? null : mudById.get(Number(satir.mudurluk_id))
          const yerleskeler = mud?.yerleskeler ?? []
          return (
            <section
              key={satir.key}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
            >
              {props.mod === 'ekle' ? (
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-700">Birim {idx + 1}</h2>
                  {satirlar.length > 1 && !saltOkunur ? (
                    <button
                      type="button"
                      onClick={() => setSatirlar(prev => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-medium text-red-600 hover:text-red-800"
                    >
                      Satırı kaldır
                    </button>
                  ) : null}
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <AlanEtiketi htmlFor={`birim-${satir.key}`} zorunlu>
                    Birim Adı
                  </AlanEtiketi>
                  <input
                    id={`birim-${satir.key}`}
                    type="text"
                    disabled={saltOkunur}
                    value={satir.birim_adi}
                    onChange={e => satirDegistir(idx, { birim_adi: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    placeholder="Birim adı"
                  />
                </div>
                <div>
                  <AlanEtiketi htmlFor={`mud-${satir.key}`} zorunlu>
                    Bağlı Müdürlük
                  </AlanEtiketi>
                  <select
                    id={`mud-${satir.key}`}
                    disabled={saltOkunur}
                    value={satir.mudurluk_id === '' ? '' : String(satir.mudurluk_id)}
                    onChange={e =>
                      satirDegistir(idx, {
                        mudurluk_id: e.target.value ? Number(e.target.value) : '',
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                  >
                    <option value="">Seçiniz…</option>
                    {props.mudurlukler.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.mudurluk_adi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <AlanEtiketi zorunlu>Yerleşke</AlanEtiketi>
                {!mud ? (
                  <p className="mt-2 text-sm text-slate-500">Önce bağlı müdürlük seçin.</p>
                ) : yerleskeler.length === 0 ? (
                  <p className="mt-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Bu müdürlüğe bağlı yerleşke tanımı yok. Önce Müdürlük tanımlarından yerleşke
                    eşlemesi yapın.
                  </p>
                ) : (
                  <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {yerleskeler.map(y => {
                      const checked = satir.yerleske_adresi_idler.includes(y.id)
                      return (
                        <label
                          key={y.id}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                            checked
                              ? 'border-teal-600 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-white text-slate-700'
                          } ${saltOkunur ? 'opacity-80' : 'cursor-pointer hover:bg-slate-50'}`}
                        >
                          <input
                            type="checkbox"
                            disabled={saltOkunur}
                            checked={checked}
                            onChange={e => yerleskeToggle(idx, y.id, e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          {y.yerleske_adi}
                        </label>
                      )
                    })}
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>

      {props.mod === 'ekle' && !saltOkunur ? (
        <div className="mt-4">
          <IkincilDugme onClick={() => setSatirlar(prev => [...prev, bosSatir()])}>
            + Birim satırı ekle
          </IkincilDugme>
        </div>
      ) : null}

      {!saltOkunur ? (
        <FormAltCubugu
          vazgec={{ href: '/tanimlar/mudurluk-birimleri' }}
          kaydet={kaydet}
          kaydetEtiket="Kaydet"
          kaydediliyor={isPending}
        />
      ) : null}
    </div>
  )
}
