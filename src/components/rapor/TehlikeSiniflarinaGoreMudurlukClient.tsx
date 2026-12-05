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
  SiralanabilirTh,
  SiralamaYon,
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import type { TehlikeSinifi } from '@/lib/rapor-tehlike-sinifi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface TehlikeSinifMudurlukOzetSatir {
  tehlike_sinifi: TehlikeSinifi
  mudurluk_sayisi: number
}

const AYLAR = ['YILLIK', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

type SiralamaAnahtar = 'tehlike_sinifi' | 'mudurluk_sayisi'

const TEHLIKE_SIRA: Record<TehlikeSinifi, number> = { 'Az Tehlikeli': 1, Tehlikeli: 2, 'Çok Tehlikeli': 3 }

interface Props {
  yil: number
  periyot: string
  label: string
  minYil: number
  maxYil: number
  satirlar: TehlikeSinifMudurlukOzetSatir[]
}

export default function TehlikeSiniflarinaGoreMudurlukClient({ yil, periyot, label, minYil, maxYil, satirlar }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('tehlike_sinifi')
  const [yon, setYon] = useState<SiralamaYon>('asc')

  useListeOtomatikYenile(router)

  const basePath = '/rapor/tehlike-siniflarina-gore-mudurluk'

  const yilDegistir = useCallback(
    (y: number) => {
      router.push(`${basePath}?y=${y}&p=${periyot}`)
    },
    [router, periyot],
  )

  const sekmeGit = useCallback(
    (pv: string) => {
      router.push(`${basePath}?y=${yil}&p=${pv}`)
    },
    [router, yil],
  )

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'mudurluk_sayisi' ? 'desc' : 'asc')
    }
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = satirlar.filter(r => {
      if (!q) return true
      return r.tehlike_sinifi.toLocaleLowerCase('tr-TR').includes(q)
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'mudurluk_sayisi') cmp = a.mudurluk_sayisi - b.mudurluk_sayisi
      else cmp = TEHLIKE_SIRA[a.tehlike_sinifi] - TEHLIKE_SIRA[b.tehlike_sinifi]
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const genelToplam = useMemo(() => filtreli.reduce((a, s) => a + s.mudurluk_sayisi, 0), [filtreli])

  const excelHref = `/api/rapor/tehlike-siniflarina-gore-mudurluk/excel?y=${yil}&p=${periyot}`

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Tehlike Sınıflarına Göre Müdürlük Raporu"
        aciklama="Tehlike sınıfına göre müdürlük adedi özeti."
      >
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
        onChange={setArama}
        placeholder="Tehlike sınıfı ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiralanabilirTh
            aktif={siralama === 'tehlike_sinifi'}
            yon={yon}
            onClick={() => siralamaDegistir('tehlike_sinifi')}
          >
            Tehlike Sınıfı
          </SiralanabilirTh>
          <SiralanabilirTh
            className="text-center w-40"
            aktif={siralama === 'mudurluk_sayisi'}
            yon={yon}
            onClick={() => siralamaDegistir('mudurluk_sayisi')}
          >
            Müdürlük Sayısı
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.map((r, i) => (
            <tr key={`${r.tehlike_sinifi}-${i}`} className="hover:bg-slate-50/80">
              <td className="px-4 py-2.5 text-slate-800 font-medium">{r.tehlike_sinifi}</td>
              <td className="px-3 py-2.5 text-center tabular-nums text-slate-800">{r.mudurluk_sayisi}</td>
            </tr>
          ))}
          <tr className="bg-slate-100 font-semibold border-t-2 border-slate-200">
            <td className="px-4 py-3 text-slate-900">Toplam</td>
            <td className="px-3 py-3 text-center tabular-nums text-slate-900">{genelToplam}</td>
          </tr>
        </tbody>
      </ListeKarti>
    </div>
  )
}