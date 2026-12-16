'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { IndirLink } from '@/components/ui/TabloIslemIkonlari'
import { BildirimFormListeUstCubuk } from '@/components/bildirim/BildirimFormListeUstCubuk'
import {
  AramaKutusu,
  BosListeCta,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { aylikIzinAuditDegerGoster, aylikIzinAuditDiffSatirlari } from '@/lib/aylik-izin-audit'
import { aylikIzinTarihGoster } from '@/lib/aylik-izin-belge'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface AylikIzinListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  unvan: string
  mudurluk: string
  baslangic_tarihi: string
  bitis_tarihi: string
}

type SiralamaAnahtar = 'ad_soyad' | 'unvan' | 'baslangic_tarihi'

interface Props {
  kayitlar: AylikIzinListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  yeniKayitGoster?: boolean
}

const BASLIK = 'Aylıksız İzin Bildirimi'
const ACIKLAMA =
  '657 SK m.108 aylıksız izin talep formları aşağıda listelenir. Word belgesi indirerek dilekçe çıktısı alabilirsiniz.'
const YENI_HREF = '/bildirim/aylik-izin/yeni'

export default function AylikIzinListeClient({
  kayitlar,
  auditLoglarByRefId,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [unvanFiltre, setUnvanFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('baslangic_tarihi')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const unvanSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.unvan.trim() || '—'))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )

  const yeniCtaDugme = yeniKayitGoster ? (
    <YeniKayitDugmesi etiket="Form Oluştur" href={YENI_HREF} yeniSekme />
  ) : undefined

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
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      const unvan = k.unvan.trim() || '—'
      if (unvanFiltre.length && !unvanFiltre.includes(unvan)) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(k.tckn ?? '').includes(q) ||
        k.unvan.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'unvan') cmp = a.unvan.localeCompare(b.unvan, 'tr')
      else cmp = a.baslangic_tarihi.localeCompare(b.baslangic_tarihi)
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, unvanFiltre])

  function excelIndir() {
    listeCsvIndir(
      'ayliksiz-izin',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Unvan', 'İzin Başlangıç', 'İzin Bitiş'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no,
        k.tckn ?? '',
        k.unvan,
        aylikIzinTarihGoster(k.baslangic_tarihi),
        aylikIzinTarihGoster(k.bitis_tarihi),
      ]),
    )
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
  const colSpan = 6

  return (
    <>
      <BildirimFormListeUstCubuk
        baslik={BASLIK}
        aciklama={ACIKLAMA}
        yeniHref={YENI_HREF}
        yeniGoster={yeniKayitGoster}
        onExcel={excelIndir}
      />

      {!yeniKayitGoster ? <SaltOkunurBandi /> : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, TCKN veya unvan ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <FiltrelenebilirTh
            secenekler={unvanSecenekleri}
            secili={unvanFiltre}
            onChange={v => {
              setUnvanFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: siralama === 'unvan', yon, onClick: () => siralamaDegistir('unvan') }}
          >
            Unvan
          </FiltrelenebilirTh>
          <SiralanabilirTh
            aktif={siralama === 'baslangic_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('baslangic_tarihi')}
          >
            İzin Tarihleri
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta colSpan={colSpan} metin="Henüz bildirim oluşturulmadı." dugme={yeniCtaDugme} />
          ) : (
            sayfaSatirlari.map((k, idx) => {
              const refId = String(k.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              const sira = (guvenliSayfa - 1) * sayfaBoyutu + idx + 1
              return (
                <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-slate-500 tabular-nums">{sira}</td>
                  <td className="px-4 py-3 text-slate-800">
                    <span className="font-medium">{k.ad_soyad}</span>
                    <span className="text-slate-500 font-mono text-xs ml-2">{k.sicil_no}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{k.unvan}</td>
                  <td className="px-4 py-3 text-slate-700 tabular-nums text-xs">
                    {aylikIzinTarihGoster(k.baslangic_tarihi)} – {aylikIzinTarihGoster(k.bitis_tarihi)}
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    detay={{ href: `/bildirim/aylik-izin/${k.id}`, title: 'Detay' }}
                    ek={
                      <IndirLink href={`/api/bildirim/aylik-izin/word?id=${k.id}`} title="Word İndir" />
                    }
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
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Aylıksız İzin Talebi Geçmişi"
        diffSatirlari={aylikIzinAuditDiffSatirlari}
        degerGoster={aylikIzinAuditDegerGoster}
      />
    </>
  )
}