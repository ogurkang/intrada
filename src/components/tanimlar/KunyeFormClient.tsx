'use client'

import { useState, useTransition } from 'react'
import {
  AlanEtiketi,
  DurumBandi,
  FormAltCubugu,
  GeriDugmesi,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import { kaydetSonrasiKapatVeYenile } from '@/lib/intrada-tab-sync'
import type { KunyeKayit, KunyeSgkKayit } from '@/lib/tanim-kunye'

interface MudurlukSecenek {
  id: number
  mudurluk_adi: string
}

type SgkSatir = {
  key: string
  id?: number
  sgk_sicil_no: string
  mudurluk_id: string
}

interface Props {
  kunye: KunyeKayit
  mudurlukler: MudurlukSecenek[]
  /** Düzenle modunda tek SGK; yeni modunda boş başlar */
  baslangicSgk: KunyeSgkKayit | null
  /** Başka SGK kayıtlarında kullanılan müdürlük → sgk id */
  kullanilanMudurluk: Record<number, number>
  onKunyeKaydet: (fd: FormData) => Promise<{ hata?: string }>
  onSgkKaydet: (fd: FormData) => Promise<{ hata?: string }>
}

const inputSinif =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-800'

function bosSgkSatir(): SgkSatir {
  return { key: `yeni-${Math.random().toString(36).slice(2)}`, sgk_sicil_no: '', mudurluk_id: '' }
}

export default function KunyeFormClient({
  kunye,
  mudurlukler,
  baslangicSgk,
  kullanilanMudurluk,
  onKunyeKaydet,
  onSgkKaydet,
}: Props) {
  const duzenle = baslangicSgk != null
  const [pending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [unvan, setUnvan] = useState(kunye.unvan)
  const [adres, setAdres] = useState(kunye.adres)
  const [tel, setTel] = useState(kunye.tel)
  const [faks, setFaks] = useState(kunye.faks)
  const [eposta, setEposta] = useState(kunye.eposta)
  const [sgkSatirlari, setSgkSatirlari] = useState<SgkSatir[]>(() => {
    if (baslangicSgk) {
      return [
        {
          key: `kayit-${baslangicSgk.id}`,
          id: baslangicSgk.id,
          sgk_sicil_no: baslangicSgk.sgk_sicil_no,
          mudurluk_id: baslangicSgk.mudurlukler[0] ? String(baslangicSgk.mudurlukler[0].id) : '',
        },
      ]
    }
    return [bosSgkSatir()]
  })

  function satirGuncelle(key: string, patch: Partial<SgkSatir>) {
    setSgkSatirlari(once => once.map(s => (s.key === key ? { ...s, ...patch } : s)))
  }

  function gonder() {
    setHata(null)
    const fdKunye = new FormData()
    fdKunye.set('unvan', unvan)
    fdKunye.set('adres', adres)
    fdKunye.set('tel', tel)
    fdKunye.set('faks', faks)
    fdKunye.set('eposta', eposta)

    const doluSatirlar = sgkSatirlari
      .map(s => ({
        ...s,
        sgk_sicil_no: s.sgk_sicil_no.trim(),
        mudurluk_id: s.mudurluk_id.trim(),
      }))
      .filter(s => s.sgk_sicil_no || s.mudurluk_id)

    for (const satir of doluSatirlar) {
      if (!satir.sgk_sicil_no) {
        setHata('SGK sicil numarası boş bırakılamaz. Satırı silin veya numarayı girin.')
        return
      }
      if (!satir.mudurluk_id) {
        setHata('SGK sicil numarası için müdürlük seçilmelidir.')
        return
      }
    }

    const mudurlukTekrar = new Set<string>()
    for (const satir of doluSatirlar) {
      if (mudurlukTekrar.has(satir.mudurluk_id)) {
        setHata('Aynı müdürlük birden fazla satırda seçilemez.')
        return
      }
      mudurlukTekrar.add(satir.mudurluk_id)
    }

    startTransition(async () => {
      const kunyeSonuc = await onKunyeKaydet(fdKunye)
      if (kunyeSonuc.hata) {
        setHata(kunyeSonuc.hata)
        return
      }

      for (const satir of doluSatirlar) {
        const fdSgk = new FormData()
        if (satir.id) fdSgk.set('id', String(satir.id))
        fdSgk.set('sgk_sicil_no', satir.sgk_sicil_no)
        fdSgk.set('mudurluk_id', satir.mudurluk_id)
        const sgkSonuc = await onSgkKaydet(fdSgk)
        if (sgkSonuc.hata) {
          setHata(sgkSonuc.hata)
          return
        }
      }

      kaydetSonrasiKapatVeYenile('kunye', '/tanimlar/kunye')
    })
  }

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik={duzenle ? 'Künye Bilgisi Düzenle' : 'Yeni Künye Bilgisi'}
        aciklama="Kurum bilgileri üstte; SGK sicil numarası ve müdürlük eşlemesi altta satır satır girilir."
      >
        <GeriDugmesi hedef="Künye" href="/tanimlar/kunye" />
      </SayfaBasligi>

      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}

      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-800">Kurum bilgileri</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <AlanEtiketi zorunlu>Unvan</AlanEtiketi>
            <input className={inputSinif} value={unvan} onChange={e => setUnvan(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <AlanEtiketi>Adresi</AlanEtiketi>
            <input className={inputSinif} value={adres} onChange={e => setAdres(e.target.value)} />
          </div>
          <div>
            <AlanEtiketi>Tel No</AlanEtiketi>
            <input className={inputSinif} value={tel} onChange={e => setTel(e.target.value)} />
          </div>
          <div>
            <AlanEtiketi>Faks No</AlanEtiketi>
            <input className={inputSinif} value={faks} onChange={e => setFaks(e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <AlanEtiketi>E-posta</AlanEtiketi>
            <input className={inputSinif} value={eposta} onChange={e => setEposta(e.target.value)} />
          </div>
        </div>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-800">SGK Sicil No / Müdürlük</h2>
            <p className="text-xs text-slate-500 mt-0.5">İsteğe bağlı. Her satır bir müdürlüğe bir SGK sicil numarası bağlar.</p>
          </div>
          {!duzenle ? (
            <button
              type="button"
              className="text-sm text-slate-700 underline"
              onClick={() => setSgkSatirlari(once => [...once, bosSgkSatir()])}
            >
              Satır ekle
            </button>
          ) : null}
        </div>

        <div className="space-y-3">
          {sgkSatirlari.map((satir, indeks) => (
            <div
              key={satir.key}
              className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-3 items-end rounded-lg border border-slate-200 p-3"
            >
              <div>
                <AlanEtiketi>SGK Sicil No</AlanEtiketi>
                <input
                  className={inputSinif}
                  value={satir.sgk_sicil_no}
                  onChange={e => satirGuncelle(satir.key, { sgk_sicil_no: e.target.value })}
                  placeholder="Örn. 1234567890"
                />
              </div>
              <div>
                <AlanEtiketi>Müdürlük</AlanEtiketi>
                <select
                  className={inputSinif}
                  value={satir.mudurluk_id}
                  onChange={e => satirGuncelle(satir.key, { mudurluk_id: e.target.value })}
                >
                  <option value="">Seçiniz</option>
                  {mudurlukler.map(m => {
                    const sahibi = kullanilanMudurluk[m.id]
                    const baskaKayit = sahibi != null && (satir.id == null || sahibi !== satir.id)
                    const buFormdaBaska = sgkSatirlari.some(
                      s => s.key !== satir.key && s.mudurluk_id === String(m.id),
                    )
                    return (
                      <option key={m.id} value={m.id} disabled={baskaKayit || buFormdaBaska}>
                        {m.mudurluk_adi}
                        {baskaKayit ? ' (başka SGK siciline bağlı)' : buFormdaBaska ? ' (bu formda seçili)' : ''}
                      </option>
                    )
                  })}
                </select>
              </div>
              {!duzenle && sgkSatirlari.length > 1 ? (
                <button
                  type="button"
                  className="px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg"
                  onClick={() => setSgkSatirlari(once => once.filter(s => s.key !== satir.key))}
                >
                  Sil
                </button>
              ) : (
                <span className="hidden md:block text-xs text-slate-400 pb-2">{indeks + 1}. satır</span>
              )}
            </div>
          ))}
        </div>
      </section>

      <FormAltCubugu
        vazgec={{ href: '/tanimlar/kunye' }}
        kaydet={gonder}
        kaydetEtiket={duzenle ? 'Güncelle' : 'Kaydet'}
        kaydediliyor={pending}
      />
    </div>
  )
}
