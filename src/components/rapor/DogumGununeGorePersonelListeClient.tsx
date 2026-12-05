'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AramaKutusu,
  BosListeCta,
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
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface DogumGunuPersonelSatir {
  sicil_no: string
  ad_soyad: string
  dogum_gunu: string
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'dogum_gunu'

interface Props {
  yil: number
  ay: number
  minYil: number
  maxYil: number
  satirlar: DogumGunuPersonelSatir[]
}

export default function DogumGununeGorePersonelListeClient({ yil, ay, minYil, maxYil, satirlar }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`/rapor/dogum-gunune-gore-personel-liste?y=${y}&m=${ay}`)
    },
    [router, ay],
  )

  const sekmeGit = useCallback(
    (m: number) => {
      router.push(`/rapor/dogum-gunune-gore-personel-liste?y=${yil}&m=${m}`)
    },
    [router, yil],
  )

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
        r.dogum_gunu.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'dogum_gunu') cmp = a.dogum_gunu.localeCompare(b.dogum_gunu, 'tr')
      else if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const excelHref = `/api/rapor/dogum-gunune-gore-personel-liste/excel?y=${yil}&m=${ay}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Doğum Gününe Göre Personel Listesi"
        aciklama="Seçili ayda doğan aktif personeller listelenir."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi href={excelHref} etiket={`Excel (${AYLAR[ay - 1]})`} />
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
        <nav className="flex gap-0 min-w-max" aria-label="Aylık sekmeler">
          {AYLAR.map((a, i) => {
            const m = i + 1
            const aktif = m === ay
            return (
              <button
                key={a}
                type="button"
                onClick={() => sekmeGit(m)}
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
        placeholder="Sicil veya ad ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')} className="w-36">
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'dogum_gunu'}
            yon={yon}
            onClick={() => siralamaDegistir('dogum_gunu')}
            className="w-32"
          >
            Doğum Günü
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={4} metin="Seçili ay için kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={`${r.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                <td className="px-4 py-2.5 text-slate-800">{r.ad_soyad}</td>
                <td className="px-4 py-2.5 text-slate-700">{r.dogum_gunu}</td>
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