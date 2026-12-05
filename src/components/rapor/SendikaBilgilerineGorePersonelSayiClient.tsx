'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FiltrelenebilirTh,
  GeriDugmesi,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SaltOkunurBandi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import type { RaporPeriyot } from '@/lib/rapor-statuye-gore-cinsiyet'
import type { SendikaPersonelSayiSatir } from '@/lib/rapor-sendika-bilgileri'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface SendikaPersonelSayiTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: SendikaPersonelSayiSatir[]
}

type SiralamaAnahtar = 'statu' | 'kisa_ad' | 'uzun_ad' | 'sayi'

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: SendikaPersonelSayiTabVerisi[]
}

export default function SendikaBilgilerineGorePersonelSayiClient({ yil, minYil, maxYil, tabs }: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [arama, setArama] = useState('')
  const [statuFiltre, setStatuFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sayi')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`/rapor/sendika-bilgilerine-gore-personel-sayi?y=${y}`)
    },
    [router],
  )

  const statuSecenekleri = useMemo(() => {
    if (!aktif) return []
    return [...new Set(aktif.satirlar.map(r => r.statu.trim() || '—'))].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [aktif])

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'sayi' ? 'desc' : 'asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    if (!aktif) return []
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = aktif.satirlar.filter(r => {
      const statu = r.statu.trim() || '—'
      if (statuFiltre.length && !statuFiltre.includes(statu)) return false
      if (!q) return true
      return (
        r.kisa_ad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.uzun_ad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.statu.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sayi') cmp = a.sayi - b.sayi
      else if (siralama === 'kisa_ad') cmp = a.kisa_ad.localeCompare(b.kisa_ad, 'tr')
      else if (siralama === 'uzun_ad') cmp = a.uzun_ad.localeCompare(b.uzun_ad, 'tr')
      else cmp = a.statu.localeCompare(b.statu, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, statuFiltre, siralama, yon])

  const toplam = useMemo(() => filtreli.reduce((a, s) => a + s.sayi, 0), [filtreli])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `/api/rapor/sendika-bilgilerine-gore-personel-sayi/excel?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Sendika Bilgilerine Göre Personel Sayısı"
        aciklama="Sendika başına personel sayısı. Üyeliği olmayanlar Sendikasız satırında sayılır."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        {excelHref ? <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} /> : null}
        <PdfDugmesi onClick={listeYazdir} />
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          Yıl
          <select
            value={yil}
            onChange={e => yilDegistir(Number(e.target.value))}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            {Array.from({ length: maxYil - minYil + 1 }, (_, i) => minYil + i).map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </SayfaBasligi>

      <SaltOkunurBandi />

      <div className="border-b border-slate-200 overflow-x-auto">
        <nav className="flex gap-0 min-w-max" aria-label="Dönem sekmeleri">
          {tabs.map((t, i) => (
            <button
              key={`${t.label}-${i}`}
              type="button"
              onClick={() => {
                setSekmeIndex(i)
                setSayfa(1)
                setArama('')
                setStatuFiltre([])
              }}
              className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                sekmeIndex === i
                  ? 'border-teal-600 text-teal-800 bg-teal-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {aktif && (
        <>
          <p className="text-xs text-slate-500">
            Anlık görüntü tarihi: <strong className="text-slate-700">{aktif.sonGunuEtiket}</strong>
          </p>

          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder="Sendika adı veya statü ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <FiltrelenebilirTh
                className="w-28"
                secenekler={statuSecenekleri}
                secili={statuFiltre}
                onChange={v => {
                  setStatuFiltre(v)
                  setSayfa(1)
                }}
                sirala={{ aktif: siralama === 'statu', yon, onClick: () => siralamaDegistir('statu') }}
              >
                Statü
              </FiltrelenebilirTh>
              <SiralanabilirTh aktif={siralama === 'kisa_ad'} yon={yon} onClick={() => siralamaDegistir('kisa_ad')} className="w-40">
                Kısa Ad
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'uzun_ad'} yon={yon} onClick={() => siralamaDegistir('uzun_ad')}>
                Uzun Ad
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-28"
                aktif={siralama === 'sayi'}
                yon={yon}
                onClick={() => siralamaDegistir('sayi')}
              >
                Personel Sayısı
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={5} metin="Kayıt bulunamadı." />
              ) : (
                sayfaSatirlari.map((row, i) => (
                  <tr key={row.sendika_id} className="hover:bg-slate-50/80">
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{row.statu}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{row.kisa_ad}</td>
                    <td className="px-4 py-2.5 text-slate-600">{row.uzun_ad}</td>
                    <td className="px-4 py-2.5 text-center tabular-nums font-medium text-slate-900">{row.sayi}</td>
                  </tr>
                ))
              )}
              {sayfaSatirlari.length > 0 ? (
                <tr className="bg-slate-100 font-semibold border-t-2 border-slate-200">
                  <td className="px-3 py-3 text-center text-slate-500">—</td>
                  <td className="px-4 py-3 text-slate-900" colSpan={3}>
                    Toplam (filtrelenmiş)
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-slate-900">{toplam}</td>
                </tr>
              ) : null}
            </tbody>
          </ListeKarti>

          {filtreli.length > 0 ? (
            <Sayfalama
              sayfa={guvenliSayfa}
              toplamSayfa={toplamSayfa}
              sayfaBoyutu={sayfaBoyutu}
              toplamKayit={filtreli.length}
              onSayfa={setSayfa}
              onBoyut={n => {
                setSayfaBoyutu(n)
                setSayfa(1)
              }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}