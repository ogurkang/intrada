'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BildirimFormListeUstCubuk } from '@/components/bildirim/BildirimFormListeUstCubuk'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { IndirLink } from '@/components/ui/TabloIslemIkonlari'
import {
  AramaKutusu,
  BosListeCta,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { mehilIzniAuditDegerGoster, mehilIzniAuditDiffSatirlari } from '@/lib/mehil-izni-audit'
import { mehilIzniTarihGoster } from '@/lib/mehil-izni-belge'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface MehilIzniListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  geldigi_kurum: string
  nakil_tarihi: string
  mehil_baslangic_tarihi: string
  mehil_bitis_tarihi: string
}

type SiralamaAnahtar = 'ad_soyad' | 'geldigi_kurum' | 'mehil_baslangic'

interface Props {
  kayitlar: MehilIzniListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  yeniKayitGoster?: boolean
}

export default function MehilIzniListeClient({
  kayitlar,
  auditLoglarByRefId,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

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
    const q = arama.toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(
      k =>
        !q ||
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.tckn ?? '').includes(q) ||
        k.geldigi_kurum.toLocaleLowerCase('tr-TR').includes(q),
    )
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'geldigi_kurum') cmp = a.geldigi_kurum.localeCompare(b.geldigi_kurum, 'tr')
      else if (siralama === 'mehil_baslangic') {
        cmp = a.mehil_baslangic_tarihi.localeCompare(b.mehil_baslangic_tarihi, 'tr')
      } else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'mehil-izni',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Geldiği Kurum', 'Mehil Aralığı'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no,
        k.tckn ?? '',
        k.geldigi_kurum,
        `${mehilIzniTarihGoster(k.mehil_baslangic_tarihi)} – ${mehilIzniTarihGoster(k.mehil_bitis_tarihi)}`,
      ]),
    )
  }

  return (
    <>
      <BildirimFormListeUstCubuk
        baslik="Mehil İzni Bildirimi"
        aciklama="Mehil izni bildirim formları ve Word çıktıları."
        yeniHref="/bildirim/mehil-izni/yeni"
        yeniGoster={yeniKayitGoster}
        onExcel={excelIndir}
      />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, T.C. kimlik veya kurum ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <SiralanabilirTh
            aktif={siralama === 'geldigi_kurum'}
            yon={yon}
            onClick={() => siralamaDegistir('geldigi_kurum')}
          >
            Geldiği Kurum
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'mehil_baslangic'}
            yon={yon}
            onClick={() => siralamaDegistir('mehil_baslangic')}
          >
            Mehil Aralığı
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin="Henüz bildirim oluşturulmadı."
              dugme={
                yeniKayitGoster ? (
                  <YeniKayitDugmesi etiket="Form Oluştur" href="/bildirim/mehil-izni/yeni" yeniSekme />
                ) : undefined
              }
            />
          ) : null}
          {sayfaSatirlari.map((k, idx) => {
            const refId = String(k.id)
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            const aralik = `${mehilIzniTarihGoster(k.mehil_baslangic_tarihi)} – ${mehilIzniTarihGoster(k.mehil_bitis_tarihi)}`
            return (
              <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                <td className="px-4 py-3 text-slate-800">
                  <span className="font-medium">{k.ad_soyad}</span>
                  <span className="text-slate-500 font-mono text-xs ml-2">{k.sicil_no}</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                <td className="px-4 py-3 text-slate-700 max-w-[200px] truncate" title={k.geldigi_kurum}>
                  {k.geldigi_kurum}
                </td>
                <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">{aralik}</td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: auditLoglar.length,
                    onClick: () => setGecmisRefId(refId),
                    title: 'İşlem geçmişi',
                  }}
                  detay={{ href: `/bildirim/mehil-izni/${k.id}`, title: 'Detay', yeniSekme: true }}
                  ek={<IndirLink href={`/api/bildirim/mehil-izni/word?id=${k.id}`} title="Word İndir" />}
                />
              </tr>
            )
          })}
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
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Mehil İzni Bildirimi Geçmişi"
        diffSatirlari={mehilIzniAuditDiffSatirlari}
        degerGoster={mehilIzniAuditDegerGoster}
      />
    </>
  )
}