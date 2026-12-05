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
} from '@/components/ui/ListeSayfasi'
import { listeYazdir } from '@/lib/liste-ekran-aktar'
import type { YoneticiOgrenimListeSatir } from '@/lib/rapor-yonetici-ogrenim-durum-liste'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type SiralamaAnahtar =
  | 'sicil_no'
  | 'ad_soyad'
  | 'gorev_unvani'
  | 'ogrenim_turu'
  | 'okul_adi'
  | 'mezuniyet_tarihi'
  | 'meslegi'
  | 'varsayilan'

interface Props {
  satirlar: YoneticiOgrenimListeSatir[]
  hata?: string
}

export default function YoneticiOgrenimDurumListeClient({ satirlar, hata }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  useListeOtomatikYenile(router)

  const siraBySicil = useMemo(() => {
    const map = new Map<string, number>()
    let sira = 0
    for (const r of satirlar) {
      if (!map.has(r.sicil_no)) {
        sira += 1
        map.set(r.sicil_no, sira)
      }
    }
    return map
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
        r.gorev_unvani.toLocaleLowerCase('tr-TR').includes(q) ||
        r.ogrenim_turu.toLocaleLowerCase('tr-TR').includes(q) ||
        r.okul_adi.toLocaleLowerCase('tr-TR').includes(q) ||
        r.mezuniyet_tarihi.toLocaleLowerCase('tr-TR').includes(q) ||
        r.meslegi.toLocaleLowerCase('tr-TR').includes(q) ||
        r.varsayilan.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = a[siralama].localeCompare(b[siralama], 'tr', { numeric: siralama === 'sicil_no' })
      if (cmp === 0) cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      return yon === 'asc' ? cmp : -cmp
    })
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  return (
    <div className="space-y-4">
      {hata ? (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          Veri yüklenirken hata: {hata}
        </div>
      ) : null}

      <SayfaBasligi
        baslik="Yönetici Öğrenim Durum Listesi"
        aciklama="Kadro veya görev unvanında Müdür ifadesi geçen (asil/vekil fark etmeksizin) aktif personellerin öğrenim bilgilerinin tümü listelenir."
      >
        <GeriDugmesi hedef="Rapor Yönetimi" href="/rapor" />
        <ExcelDugmesi href="/api/rapor/yonetici-ogrenim-durum-liste/excel" />
        <PdfDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <SaltOkunurBandi />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Sicil, ad, unvan veya öğrenim bilgisi ara…"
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
            className="min-w-[180px]"
            aktif={siralama === 'gorev_unvani'}
            yon={yon}
            onClick={() => siralamaDegistir('gorev_unvani')}
          >
            Görev Unvanı
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ogrenim_turu'} yon={yon} onClick={() => siralamaDegistir('ogrenim_turu')}>
            Öğrenim Türü
          </SiralanabilirTh>
          <SiralanabilirTh
            className="min-w-[240px]"
            aktif={siralama === 'okul_adi'}
            yon={yon}
            onClick={() => siralamaDegistir('okul_adi')}
          >
            Okul / Akademik Birim / Bölüm
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'mezuniyet_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('mezuniyet_tarihi')}
          >
            Mezuniyet Tarihi
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'meslegi'} yon={yon} onClick={() => siralamaDegistir('meslegi')}>
            Mesleği
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'varsayilan'} yon={yon} onClick={() => siralamaDegistir('varsayilan')}>
            Varsayılan
          </SiralanabilirTh>
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta colSpan={9} metin="Kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={`${r.sicil_no}-${i}`} className="hover:bg-slate-50/80">
                <td className="px-3 py-2.5 text-center tabular-nums text-slate-600">
                  {siraBySicil.get(r.sicil_no) ?? (guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-700">{r.sicil_no}</td>
                <td className="px-3 py-2.5 text-slate-900 font-medium">{r.ad_soyad}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.gorev_unvani}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.ogrenim_turu}</td>
                <td className="px-3 py-2.5 text-slate-800 whitespace-normal break-words">{r.okul_adi}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.mezuniyet_tarihi}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.meslegi}</td>
                <td className="px-3 py-2.5 text-slate-800">{r.varsayilan}</td>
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