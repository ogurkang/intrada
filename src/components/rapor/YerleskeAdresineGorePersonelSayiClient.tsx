'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AramaKutusu,
  ExcelDugmesi,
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
import type { YerleskePersonelSayiSatir } from '@/lib/rapor-yerleske-adresine-gore-personel-sayi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface YerleskePersonelSayiTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: YerleskePersonelSayiSatir[]
  gelenler: string[]
  ayrilanlar: string[]
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: YerleskePersonelSayiTabVerisi[]
  raporBasePath?: string
  excelBasePath?: string
  baslik?: string
  aciklama?: string
}

type SiralamaAnahtar = 'mudurluk' | 'yerleske' | 'konum' | 'adabel' | 'belediye' | 'toplam'

export default function YerleskeAdresineGorePersonelSayiClient({
  yil,
  minYil,
  maxYil,
  tabs,
  raporBasePath = '/rapor/yerleske-adresine-gore-personel-sayi',
  excelBasePath = '/api/rapor/yerleske-adresine-gore-personel-sayi/excel',
  baslik = 'Yerleşke Adresine Göre Personel Sayısı',
  aciklama = 'Müdürlük–yerleşke eşlemesine göre aktif personel sayıları.',
}: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('mudurluk')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${raporBasePath}?y=${y}`)
    },
    [router, raporBasePath],
  )

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'mudurluk' || anahtar === 'yerleske' || anahtar === 'konum' ? 'asc' : 'desc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    if (!aktif) return [] as YerleskePersonelSayiSatir[]
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = aktif.satirlar.filter(r => {
      if (!q) return true
      return (
        r.mudurlukAdi.toLocaleLowerCase('tr-TR').includes(q) ||
        r.yerleskeAdi.toLocaleLowerCase('tr-TR').includes(q) ||
        (r.konum || '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'adabel') cmp = a.adabel - b.adabel
      else if (siralama === 'belediye') cmp = a.belediye - b.belediye
      else if (siralama === 'toplam') cmp = a.toplam - b.toplam
      else if (siralama === 'yerleske') cmp = a.yerleskeAdi.localeCompare(b.yerleskeAdi, 'tr')
      else if (siralama === 'konum') cmp = (a.konum || '').localeCompare(b.konum || '', 'tr')
      else cmp = a.mudurlukAdi.localeCompare(b.mudurlukAdi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, arama, siralama, yon])

  const toplamlar = useMemo(() => {
    let toplamAdabel = 0
    let toplamBelediye = 0
    let toplamGenel = 0
    for (const s of filtreli) {
      toplamAdabel += s.adabel
      toplamBelediye += s.belediye
      toplamGenel += s.toplam
    }
    return { toplamAdabel, toplamBelediye, toplamGenel }
  }, [filtreli])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `${excelBasePath}?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}`

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik={baslik} aciklama={aciklama}>
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        {excelHref ? (
          <ExcelDugmesi href={excelHref} etiket={aktif ? `Excel (${aktif.label})` : 'Excel İndir'} />
        ) : (
          <ExcelDugmesi href={excelBasePath} disabled />
        )}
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
          <div className="space-y-1">
            <p className="text-xs text-slate-500">
              Anlık görüntü tarihi: <strong className="text-slate-700">{aktif.sonGunuEtiket}</strong>
            </p>
            <p className="text-xs font-semibold text-slate-700">ADABEL&apos;de çalışanlar hariç</p>
          </div>

          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder="Müdürlük, yerleşke veya konum ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'mudurluk'} yon={yon} onClick={() => siralamaDegistir('mudurluk')}>
                Müdürlük Adı
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'yerleske'} yon={yon} onClick={() => siralamaDegistir('yerleske')}>
                Yerleşke Adı
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-20"
                aktif={siralama === 'konum'}
                yon={yon}
                onClick={() => siralamaDegistir('konum')}
              >
                Konum
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-36"
                aktif={siralama === 'adabel'}
                yon={yon}
                onClick={() => siralamaDegistir('adabel')}
              >
                ADABEL Personel Sayısı
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-40"
                aktif={siralama === 'belediye'}
                yon={yon}
                onClick={() => siralamaDegistir('belediye')}
              >
                Belediye Personel Sayısı
              </SiralanabilirTh>
              <SiralanabilirTh
                hiza="center"
                className="w-24"
                aktif={siralama === 'toplam'}
                yon={yon}
                onClick={() => siralamaDegistir('toplam')}
              >
                Toplam
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody>
              {sayfaSatirlari.map((row, i) => (
                <tr key={`${row.mudurlukId}-${row.yerleskeId}-${i}`} className="border-b border-slate-100">
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-2.5 text-slate-800">{row.mudurlukAdi}</td>
                  <td className="px-4 py-2.5 text-slate-800">{row.yerleskeAdi}</td>
                  <td className="px-3 py-2.5 text-center text-slate-700">{row.konum || '—'}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.adabel}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{row.belediye}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums font-medium text-slate-900">{row.toplam}</td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-semibold border-t-2 border-slate-200">
                <td className="px-3 py-3 text-center text-slate-500">—</td>
                <td className="px-4 py-3 text-slate-900" colSpan={3}>
                  Toplam
                </td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.toplamAdabel}</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.toplamBelediye}</td>
                <td className="px-3 py-3 text-center tabular-nums text-slate-900">{toplamlar.toplamGenel}</td>
              </tr>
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

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Gelenler:</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {aktif.gelenler.length > 0 ? aktif.gelenler.join(', ') : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Ayrılanlar:</h3>
              <p className="text-sm text-slate-700 leading-relaxed">
                {aktif.ayrilanlar.length > 0 ? aktif.ayrilanlar.join(', ') : '—'}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}