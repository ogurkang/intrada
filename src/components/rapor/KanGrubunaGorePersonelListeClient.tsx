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
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export const KAN_GRUPLARI = ['0 Rh+', '0 Rh-', 'A Rh+', 'A Rh-', 'B Rh+', 'B Rh-', 'AB Rh+', 'AB Rh-'] as const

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

export interface KanGrubuPersonelSatir {
  sicil_no: string
  ad_soyad: string
  telefon: string
  kan_grubu: string
}

interface Props {
  yil: number
  minYil: number
  maxYil: number
  periyot: string
  satirlar: KanGrubuPersonelSatir[]
  seciliKanlar: string[]
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'telefon' | 'kan_grubu'

function kanQuery(seciliKanlar: string[]) {
  return seciliKanlar.length ? `&k=${encodeURIComponent(seciliKanlar.join(','))}` : ''
}

export default function KanGrubunaGorePersonelListeClient({
  yil,
  minYil,
  maxYil,
  periyot,
  satirlar,
  seciliKanlar: initialKanlar,
}: Props) {
  const router = useRouter()
  const [kanFiltre, setKanFiltre] = useState<string[]>(initialKanlar)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const raporPath = '/rapor/kan-grubuna-gore-personel-liste'

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${raporPath}?y=${y}&p=${periyot}${kanQuery(kanFiltre)}`)
    },
    [router, periyot, kanFiltre],
  )

  const sekmeGit = useCallback(
    (pv: string) => {
      const k = kanFiltre.length ? `&k=${encodeURIComponent(kanFiltre.join(','))}` : ''
      router.push(`${raporPath}?y=${yil}&p=${pv}${k}`)
    },
    [router, yil, kanFiltre],
  )

  const kanSecenekleri = useMemo(() => {
    const fromData = [...new Set(satirlar.map(r => r.kan_grubu.trim() || '—'))]
    return [...new Set([...KAN_GRUPLARI, ...fromData])].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [satirlar])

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
    const list = satirlar.filter(r => {
      if (!q) return true
      return (
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        r.telefon.toLocaleLowerCase('tr-TR').includes(q) ||
        r.kan_grubu.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'telefon') cmp = a.telefon.localeCompare(b.telefon, 'tr')
      else if (siralama === 'kan_grubu') cmp = a.kan_grubu.localeCompare(b.kan_grubu, 'tr')
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref = `/api/rapor/kan-grubuna-gore-personel-liste/excel?y=${yil}&p=${periyot}${kanQuery(kanFiltre)}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Kan Grubuna Göre Personel Listesi"
        aciklama="Seçilen dönem sonu itibarıyla aktif personelin kan grubu bilgileri."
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
        placeholder="Sicil, ad, telefon veya kan grubu ara…"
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
          <SiralanabilirTh aktif={siralama === 'telefon'} yon={yon} onClick={() => siralamaDegistir('telefon')}>
            Telefon
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={kanSecenekleri}
            secili={kanFiltre}
            onChange={v => {
              setKanFiltre(v)
              setSayfa(1)
              const k = v.length ? `&k=${encodeURIComponent(v.join(','))}` : ''
              router.push(`${raporPath}?y=${yil}&p=${periyot}${k}`)
            }}
            sirala={{ aktif: siralama === 'kan_grubu', yon, onClick: () => siralamaDegistir('kan_grubu') }}
          >
            Kan Grubu
          </FiltrelenebilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={5} metin="Kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={`${r.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.telefon}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.kan_grubu}</td>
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