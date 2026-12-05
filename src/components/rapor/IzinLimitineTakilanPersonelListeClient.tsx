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
import type { IzinLimitineTakilanPersonelSatir } from '@/lib/rapor-izin-limitine-takilan-personel-liste'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface IzinLimitineTakilanPersonelTabVerisi {
  periyot: RaporPeriyot
  label: string
  sonGunuEtiket: string
  satirlar: IzinLimitineTakilanPersonelSatir[]
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  tabs: IzinLimitineTakilanPersonelTabVerisi[]
  tumMudurlukler: string[]
  initialMudurlukler: string[]
  raporBasePath: string
  excelBasePath: string
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'mudurluk' | 'kullanilan_izin'

function satirRenk(kullanilan: number) {
  const oran = Math.max(0, Math.min(1, kullanilan / 50))
  const g = Math.round(255 - (255 - 202) * oran)
  const b = Math.round(255 - (255 - 202) * oran)
  return `rgb(255, ${g}, ${b})`
}

export default function IzinLimitineTakilanPersonelListeClient({
  yil,
  minYil,
  maxYil,
  tabs,
  tumMudurlukler,
  initialMudurlukler,
  raporBasePath,
  excelBasePath,
}: Props) {
  const router = useRouter()
  const [sekmeIndex, setSekmeIndex] = useState(0)
  const [mudurlukFiltreler, setMudurlukFiltreler] = useState<string[]>(initialMudurlukler)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('kullanilan_izin')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const aktif = tabs[sekmeIndex]

  useListeOtomatikYenile(router)

  const yilDegistir = useCallback(
    (y: number) => {
      const mud = mudurlukFiltreler.join(',')
      const q = mud ? `?y=${y}&m=${encodeURIComponent(mud)}` : `?y=${y}`
      router.push(`${raporBasePath}${q}`)
    },
    [router, raporBasePath, mudurlukFiltreler],
  )

  const excelMudurluk = mudurlukFiltreler.length ? `&m=${encodeURIComponent(mudurlukFiltreler.join(','))}` : ''

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'kullanilan_izin' ? 'desc' : 'asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    if (!aktif) return [] as IzinLimitineTakilanPersonelSatir[]
    let list = aktif.satirlar
    if (mudurlukFiltreler.length > 0) {
      const seciliSet = new Set(mudurlukFiltreler)
      list = list.filter(r => seciliSet.has(r.mudurluk))
    }
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (q) {
      list = list.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'kullanilan_izin') cmp = a.kullanilan_izin - b.kullanilan_izin
      else if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'mudurluk') cmp = a.mudurluk.localeCompare(b.mudurluk, 'tr')
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [aktif, mudurlukFiltreler, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref =
    aktif &&
    `${excelBasePath}?y=${yil}&p=${aktif.periyot === 'yillik' ? 'yillik' : aktif.periyot}${excelMudurluk}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="İzin Limitine Takılan Personel Listesi"
        aciklama="Kullanılan izin süresi 50 güne yaklaştıkça satır rengi kırmızı tona döner."
      >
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
            placeholder="Sicil, ad veya müdürlük ara…"
          />

          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh
                className="w-32"
                aktif={siralama === 'sicil_no'}
                yon={yon}
                onClick={() => siralamaDegistir('sicil_no')}
              >
                Sicil No
              </SiralanabilirTh>
              <SiralanabilirTh
                className="min-w-[220px]"
                aktif={siralama === 'ad_soyad'}
                yon={yon}
                onClick={() => siralamaDegistir('ad_soyad')}
              >
                Adı Soyadı
              </SiralanabilirTh>
              <FiltrelenebilirTh
                className="min-w-[260px]"
                secenekler={tumMudurlukler}
                secili={mudurlukFiltreler}
                onChange={v => {
                  setMudurlukFiltreler(v)
                  setSayfa(1)
                }}
                sirala={{ aktif: siralama === 'mudurluk', yon, onClick: () => siralamaDegistir('mudurluk') }}
              >
                Müdürlüğü
              </FiltrelenebilirTh>
              <SiralanabilirTh
                hiza="right"
                className="w-36"
                aktif={siralama === 'kullanilan_izin'}
                yon={yon}
                onClick={() => siralamaDegistir('kullanilan_izin')}
              >
                Kullanılan İzin
              </SiralanabilirTh>
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={5} metin="Kayıt bulunamadı." />
              ) : (
                sayfaSatirlari.map((row, i) => (
                  <tr
                    key={`${row.sicil_no}-${row.mudurluk}-${i}`}
                    style={{ backgroundColor: satirRenk(row.kullanilan_izin) }}
                  >
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-700">
                      {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{row.sicil_no}</td>
                    <td className="px-4 py-2.5 text-slate-800">{row.ad_soyad}</td>
                    <td className="px-4 py-2.5 text-slate-700">{row.mudurluk}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-slate-800">
                      {row.kullanilan_izin}
                    </td>
                  </tr>
                ))
              )}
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