'use client'

import { useMemo, useState } from 'react'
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
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

export interface ToplamRaporluSatir {
  siraNo: number
  sicil_no: string
  ad_soyad: string
  rapor_gun: number
}

interface Props {
  yil: number
  baslangicStr: string
  bitisStr: string
  satirlar: ToplamRaporluSatir[]
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'rapor_gun'

function tarihTr(s: string) {
  if (!s) return '—'
  const d = new Date(s)
  return isNaN(d.getTime()) ? s : d.toLocaleDateString('tr-TR')
}

export default function ToplamRaporluMemurlarClient({ yil, baslangicStr, bitisStr, satirlar }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('rapor_gun')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const aciklama = `Statü: Zabıta Müdürlüğü personeli. İzin türü: Cari yılda en az 1 gün Rapor veya Heyet Raporu almış olanlar. Cari yıl: ${yil} (${tarihTr(baslangicStr)} – ${tarihTr(bitisStr)}).`

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'rapor_gun' ? 'desc' : 'asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = satirlar.filter(r => {
      if (!q) return true
      return (
        r.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        r.ad_soyad.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'rapor_gun') cmp = a.rapor_gun - b.rapor_gun
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      `toplam-raporlu-memurlar-${yil}`,
      ['Sicil No', 'Adı Soyadı', 'Toplam Rapor/Heyet Günü'],
      filtreli.map(r => [r.sicil_no, r.ad_soyad, String(r.rapor_gun)]),
    )
  }

  const bosMetin =
    satirlar.length === 0
      ? `Cari yılda (${yil}) en az 1 gün Rapor veya Heyet Raporu alan Zabıta Müdürlüğü personeli bulunamadı.`
      : arama.trim()
        ? 'Aramaya uyan kayıt yok.'
        : 'Kayıt bulunamadı.'

  return (
    <div className="space-y-4">
      <SayfaBasligi baslik="Toplam Raporlu Memurlar" aciklama={aciklama}>
        <GeriDugmesi hedef="Kesintiler" href="/kesintiler" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <SaltOkunurBandi />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Sicil no veya ad soyad ara…"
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
          <SiralanabilirTh
            hiza="right"
            className="w-40"
            aktif={siralama === 'rapor_gun'}
            yon={yon}
            onClick={() => siralamaDegistir('rapor_gun')}
          >
            Toplam Rapor/Heyet Günü
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={4} metin={bosMetin} />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={r.sicil_no} className="hover:bg-slate-50 transition-colors">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                <td className="px-3 py-2.5 font-medium text-slate-800">{r.ad_soyad}</td>
                <td className="px-3 py-2.5 text-right font-bold text-indigo-600 tabular-nums">{r.rapor_gun}</td>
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