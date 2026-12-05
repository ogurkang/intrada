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
import type { TasinirGoreviListeSatir } from '@/lib/rapor-tasinir-gorevi-liste'
import { TASINIR_GOREVI_OPTIONS } from '@/lib/tasinir-gorevi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

const AYLAR = [
  'YILLIK',
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
]

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'tasinir_gorevi' | 'gorev_unvani' | 'gorev_mudurlugu'

interface Props {
  yil: number
  periyot: string
  minYil: number
  maxYil: number
  satirlar: TasinirGoreviListeSatir[]
  seciliGorev: string
}

function gorevQuery(g: string): string {
  return g ? `&g=${encodeURIComponent(g)}` : ''
}

export default function TasinirGoreviOlanPersonelListeClient({
  yil,
  periyot,
  minYil,
  maxYil,
  satirlar,
  seciliGorev: initialGorev,
}: Props) {
  const router = useRouter()
  const [gorevFiltre, setGorevFiltre] = useState<string[]>(initialGorev ? [initialGorev] : [])
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('tasinir_gorevi')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const raporPath = '/rapor/tasinir-gorevi-olan-personel-liste'

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${raporPath}?y=${y}&p=${periyot}${gorevQuery(initialGorev)}`)
    },
    [router, periyot, initialGorev],
  )

  const sekmeGit = useCallback(
    (pv: string) => {
      router.push(`${raporPath}?y=${yil}&p=${pv}${gorevQuery(initialGorev)}`)
    },
    [router, yil, initialGorev],
  )

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const gorevSecenekleri = useMemo(
    () => [...TASINIR_GOREVI_OPTIONS].sort((a, b) => a.localeCompare(b, 'tr')),
    [],
  )

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    let rows = satirlar
    if (gorevFiltre.length) {
      const set = new Set(gorevFiltre)
      rows = rows.filter(r => set.has(r.tasinir_gorevi))
    }
    if (q) {
      rows = rows.filter(
        r =>
          r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          r.tasinir_gorevi.toLocaleLowerCase('tr-TR').includes(q) ||
          r.gorev_unvani.toLocaleLowerCase('tr-TR').includes(q) ||
          r.gorev_mudurlugu.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...rows].sort((a, b) => {
      let cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      if (cmp === 0) cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, gorevFiltre, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref = `/api/rapor/tasinir-gorevi-olan-personel-liste/excel?y=${yil}&p=${periyot}${gorevQuery(initialGorev)}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Taşınır Görevi Olan Personel Listesi"
        aciklama="Görevlendirme Bilgileri’nde Taşınır Görevi dolu olan aktif kadro personeli. YILLIK ve aylık sekmeler diğer raporlarla aynı anlık görüntü tarihini kullanır."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi href={excelHref} />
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
          {AYLAR.map((a, i) => {
            const pv = i === 0 ? 'yillik' : String(i)
            const aktif = pv === periyot
            return (
              <button
                key={a}
                type="button"
                onClick={() => sekmeGit(pv)}
                className={`px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                  aktif
                    ? 'border-teal-600 text-teal-800 bg-teal-50/50'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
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
        placeholder="Sicil, ad, görev, unvan veya müdürlük ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            className="w-28"
            aktif={siralama === 'sicil_no'}
            yon={yon}
            onClick={() => siralamaDegistir('sicil_no')}
          >
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={gorevSecenekleri}
            secili={gorevFiltre}
            onChange={v => {
              setGorevFiltre(v)
              setSayfa(1)
              const g = v.length === 1 ? v[0]! : ''
              router.push(`${raporPath}?y=${yil}&p=${periyot}${gorevQuery(g)}`)
            }}
            sirala={{
              aktif: siralama === 'tasinir_gorevi',
              yon,
              onClick: () => siralamaDegistir('tasinir_gorevi'),
            }}
          >
            Taşınır Görevi
          </FiltrelenebilirTh>
          <SiralanabilirTh
            aktif={siralama === 'gorev_unvani'}
            yon={yon}
            onClick={() => siralamaDegistir('gorev_unvani')}
          >
            Unvan
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'gorev_mudurlugu'}
            yon={yon}
            onClick={() => siralamaDegistir('gorev_mudurlugu')}
          >
            Müdürlük
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={6} metin="Bu dönemde taşınır görevi olan aktif personel bulunamadı." />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={`${r.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.tasinir_gorevi}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.gorev_unvani}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.gorev_mudurlugu}</td>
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