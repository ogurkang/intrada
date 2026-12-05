'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FiltrelenebilirTh,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { personelDetayHref } from '@/lib/personel-link'
import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
} from '@/lib/tanim-generic-audit'
import { trNormalize } from '@/lib/turkce-search'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

const gorevlendirmeDiff = tanimGenericAuditDiffSatirlari({
  gorev_yeri: 'Görev Yeri',
  gorev_turu: 'Görev Türü',
  gorev_durumu: 'Durum',
})

type Satir = {
  sicil_no: string
  public_id: string
  ad_soyad: string
  tckn: string | null
  gorev_yeri: string | null
  gorev_turu: string | null
  gorev_durumu: string | null
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'gorev_yeri'

export default function GorevlendirmeBildirimClient({ data }: { data: Satir[] }) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gorevTuruFiltre, setGorevTuruFiltre] = useState<string[]>([])
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])

  const gorevTuruSecenekleri = useMemo(
    () =>
      Array.from(new Set(data.map(p => (p.gorev_turu?.trim() || '—')))).sort((a, b) => a.localeCompare(b, 'tr')),
    [data],
  )

  const durumSecenekleri = useMemo(
    () =>
      Array.from(new Set(data.map(p => (p.gorev_durumu?.trim() || '—')))).sort((a, b) => a.localeCompare(b, 'tr')),
    [data],
  )

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null })

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    const list = data.filter(p => {
      const tur = p.gorev_turu?.trim() || '—'
      const durum = p.gorev_durumu?.trim() || '—'
      if (gorevTuruFiltre.length && !gorevTuruFiltre.includes(tur)) return false
      if (durumFiltre.length && !durumFiltre.includes(durum)) return false
      if (!q) return true
      return (
        trNormalize(p.ad_soyad).includes(q) ||
        trNormalize(p.sicil_no).includes(q) ||
        trNormalize(p.gorev_yeri ?? '').includes(q) ||
        String(p.tckn ?? '').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else cmp = String(a.gorev_yeri ?? '').localeCompare(String(b.gorev_yeri ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [data, arama, siralama, yon, gorevTuruFiltre, durumFiltre])

  function excelIndir() {
    listeCsvIndir(
      'gorevlendirme-bildirimi',
      ['Sicil', 'Ad Soyad', 'T.C. Kimlik No', 'Görev Yeri', 'Görev Türü', 'Durum'],
      filtreli.map(p => [
        p.sicil_no,
        p.ad_soyad,
        p.tckn ?? '',
        p.gorev_yeri ?? '',
        p.gorev_turu ?? '',
        p.gorev_durumu ?? '',
      ]),
    )
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  return (
    <div>
      <SayfaBasligi
        baslik="Görevlendirme Bildirimi"
        aciklama="Görev ve hizmet bilgileri bu ekrandan güncellenir. Personel kartındaki Görevlendirme sekmesi salt okunurdur."
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, görev yeri veya TCKN ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'gorev_yeri'} yon={yon} onClick={() => siralamaDegistir('gorev_yeri')}>
            Görev Yeri
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={gorevTuruSecenekleri}
            secili={gorevTuruFiltre}
            onChange={v => {
              setGorevTuruFiltre(v)
              setSayfa(1)
            }}
          >
            Görev Türü
          </FiltrelenebilirTh>
          <FiltrelenebilirTh
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => {
              setDurumFiltre(v)
              setSayfa(1)
            }}
          >
            Durum
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta colSpan={7} metin="Kayıt yok." />
          ) : (
            sayfaSatirlari.map((p, idx) => {
              const sira = (guvenliSayfa - 1) * sayfaBoyutu + idx + 1
              return (
                <tr key={p.sicil_no} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-500 tabular-nums">{sira}</td>
                  <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={personelDetayHref(p, { sekme: 'gorevlendirme' })}
                      className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                    >
                      {p.ad_soyad}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_yeri || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_turu || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.gorev_durumu || '—'}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: 0,
                      onClick: () => setGecmisRefId(p.sicil_no),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{
                      href: `/bildirim/gorevlendirme/${encodeURIComponent(p.sicil_no)}`,
                      title: 'Değiştir',
                    }}
                    detay={{
                      href: personelDetayHref(p, { sekme: 'gorevlendirme' }),
                      title: 'Personel kartı',
                    }}
                  />
                </tr>
              )
            })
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="Görevlendirme Geçmişi"
        diffSatirlari={gorevlendirmeDiff}
        degerGoster={tanimGenericAuditDegerGoster}
      />
    </div>
  )
}