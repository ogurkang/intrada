'use client'

import { useMemo, useState, useTransition } from 'react'
import {
  AlanEtiketi,
  DurumBandi,
  FormAltCubugu,
  GeriDugmesi,
  SayfaBasligi,
} from '@/components/ui/ListeSayfasi'
import { kaydetSonrasiKapatVeYenile } from '@/lib/intrada-tab-sync'
import type { KunyeKayit } from '@/lib/tanim-kunye'

export interface KunyeMudurlukSatir {
  mudurluk_id: number
  mudurluk_adi: string
  sgk_sicil_no: string
}

interface Props {
  kunye: KunyeKayit
  mudurlukSatirlari: KunyeMudurlukSatir[]
  onKunyeKaydet: (fd: FormData) => Promise<{ hata?: string }>
  onSgkTopluKaydet: (fd: FormData) => Promise<{ hata?: string }>
}

const inputSinif =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-slate-800'

export default function KunyeFormClient({
  kunye,
  mudurlukSatirlari,
  onKunyeKaydet,
  onSgkTopluKaydet,
}: Props) {
  const [pending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [unvan, setUnvan] = useState(kunye.unvan)
  const [adres, setAdres] = useState(kunye.adres)
  const [tel, setTel] = useState(kunye.tel)
  const [faks, setFaks] = useState(kunye.faks)
  const [eposta, setEposta] = useState(kunye.eposta)
  const [sgkByMudurluk, setSgkByMudurluk] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {}
    for (const s of mudurlukSatirlari) map[s.mudurluk_id] = s.sgk_sicil_no
    return map
  })

  const siraliMudurlukler = useMemo(
    () => [...mudurlukSatirlari].sort((a, b) => a.mudurluk_adi.localeCompare(b.mudurluk_adi, 'tr')),
    [mudurlukSatirlari],
  )

  const doluSayisi = siraliMudurlukler.filter(m => (sgkByMudurluk[m.mudurluk_id] ?? '').trim()).length

  function gonder() {
    setHata(null)
    if (!unvan.trim()) {
      setHata('Unvan girilmelidir.')
      return
    }

    const fdKunye = new FormData()
    fdKunye.set('unvan', unvan)
    fdKunye.set('adres', adres)
    fdKunye.set('tel', tel)
    fdKunye.set('faks', faks)
    fdKunye.set('eposta', eposta)

    const satirlar = siraliMudurlukler.map(m => ({
      mudurluk_id: m.mudurluk_id,
      sgk_sicil_no: (sgkByMudurluk[m.mudurluk_id] ?? '').trim(),
    }))
    const fdSgk = new FormData()
    fdSgk.set('satirlar', JSON.stringify(satirlar))

    startTransition(async () => {
      const kunyeSonuc = await onKunyeKaydet(fdKunye)
      if (kunyeSonuc.hata) {
        setHata(kunyeSonuc.hata)
        return
      }
      const sgkSonuc = await onSgkTopluKaydet(fdSgk)
      if (sgkSonuc.hata) {
        setHata(sgkSonuc.hata)
        return
      }
      kaydetSonrasiKapatVeYenile('kunye', '/tanimlar/kunye')
    })
  }

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik="Künye Bilgisi"
        aciklama="Kurum bilgileri tek kayıttır. Tüm müdürlükler listelenir; yalnızca SGK sicil numarası eksik olanları doldurun."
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
        <div>
          <h2 className="text-base font-semibold text-slate-800">Müdürlükler / SGK Sicil No</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {siraliMudurlukler.length} müdürlük · {doluSayisi} SGK numarası girilmiş. SGK boş bırakılan
            müdürlükler eşlemeden çıkarılır.
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                <th className="px-3 py-2 font-medium w-12">#</th>
                <th className="px-3 py-2 font-medium">Müdürlük</th>
                <th className="px-3 py-2 font-medium min-w-[14rem]">SGK Sicil No</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {siraliMudurlukler.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-slate-400">
                    Aktif müdürlük bulunamadı.
                  </td>
                </tr>
              ) : (
                siraliMudurlukler.map((m, i) => (
                  <tr key={m.mudurluk_id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2 text-slate-500 tabular-nums">{i + 1}</td>
                    <td className="px-3 py-2 text-slate-800">{m.mudurluk_adi}</td>
                    <td className="px-3 py-2">
                      <input
                        className={inputSinif}
                        value={sgkByMudurluk[m.mudurluk_id] ?? ''}
                        onChange={e =>
                          setSgkByMudurluk(once => ({ ...once, [m.mudurluk_id]: e.target.value }))
                        }
                        placeholder="SGK sicil no (opsiyonel)"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <FormAltCubugu
        vazgec={{ href: '/tanimlar/kunye' }}
        kaydet={gonder}
        kaydetEtiket="Kaydet"
        kaydediliyor={pending}
      />
    </div>
  )
}
