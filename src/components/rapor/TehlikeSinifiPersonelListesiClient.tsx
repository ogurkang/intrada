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
import type { TehlikeSinifi } from '@/lib/rapor-tehlike-sinifi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface TehlikePersonelSatir {
  sicil_no: string
  ad_soyad: string
  mudurluk: string
  konum: string
  tehlike_sinifi: TehlikeSinifi
}

const AYLAR = ['YILLIK', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

type SiralamaAnahtar = 'tehlike_sinifi' | 'sicil_no' | 'ad_soyad' | 'mudurluk' | 'konum'

interface Props {
  yil: number
  periyot: string
  label: string
  minYil: number
  maxYil: number
  satirlar: TehlikePersonelSatir[]
  seciliTehlikeler: TehlikeSinifi[]
}

export default function TehlikeSinifiPersonelListesiClient({
  yil,
  periyot,
  label,
  minYil,
  maxYil,
  satirlar,
  seciliTehlikeler,
}: Props) {
  const router = useRouter()
  const [tehlikeFiltre, setTehlikeFiltre] = useState<TehlikeSinifi[]>(seciliTehlikeler)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('tehlike_sinifi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const basePath = '/rapor/tehlikeli-sinif-personel-listesi'

  const tehlikeQ = seciliTehlikeler.length ? `&t=${encodeURIComponent(seciliTehlikeler.join(','))}` : ''

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${basePath}?y=${y}&p=${periyot}${tehlikeQ}`)
    },
    [router, periyot, tehlikeQ],
  )

  const sekmeGit = useCallback(
    (pv: string) => {
      router.push(`${basePath}?y=${yil}&p=${pv}${tehlikeQ}`)
    },
    [router, yil, tehlikeQ],
  )

  const tehlikeSecenekleri: TehlikeSinifi[] = ['Az Tehlikeli', 'Tehlikeli', 'Çok Tehlikeli']

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let rows = satirlar
    if (tehlikeFiltre.length) {
      const set = new Set(tehlikeFiltre)
      rows = rows.filter(r => set.has(r.tehlike_sinifi))
    }
    if (q) {
      rows = rows.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    const sira: Record<TehlikeSinifi, number> = { 'Az Tehlikeli': 1, Tehlikeli: 2, 'Çok Tehlikeli': 3 }
    return [...rows].sort((a, b) => {
      let cmp = 0
      if (siralama === 'tehlike_sinifi') cmp = sira[a.tehlike_sinifi] - sira[b.tehlike_sinifi]
      else cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, tehlikeFiltre, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref = `/api/rapor/tehlikeli-sinif-personel-listesi/excel?y=${yil}&p=${periyot}${tehlikeQ}`

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik="Tehlike Sınıfına Göre Personel Listesi">
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi href={excelHref} etiket={`Excel (${label})`} />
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
        <nav className="flex gap-0 min-w-max">
          {AYLAR.map((a, i) => {
            const pv = i === 0 ? 'yillik' : String(i)
            const aktif = pv === periyot
            return (
              <button
                key={a}
                type="button"
                onClick={() => sekmeGit(pv)}
                className={`px-3 py-2 text-sm border-b-2 -mb-px ${
                  aktif ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-600'
                }`}
              >
                {a}
              </button>
            )
          })}
        </nav>
      </div>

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
          <FiltrelenebilirTh
            secenekler={tehlikeSecenekleri}
            secili={tehlikeFiltre}
            onChange={v => {
              setTehlikeFiltre(v as TehlikeSinifi[])
              setSayfa(1)
            }}
            sirala={{ aktif: siralama === 'tehlike_sinifi', yon, onClick: () => siralamaDegistir('tehlike_sinifi') }}
          >
            Tehlike Sınıfı
          </FiltrelenebilirTh>
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'mudurluk'} yon={yon} onClick={() => siralamaDegistir('mudurluk')}>
            Müdürlük
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'konum'} yon={yon} onClick={() => siralamaDegistir('konum')}>
            Konum
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody>
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={6} metin="Kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={`${r.sicil_no}-${i}`} className="border-b border-slate-100">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 text-slate-800">{r.tehlike_sinifi}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.sicil_no}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.mudurluk}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.konum}</td>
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
    </div>
  )
}