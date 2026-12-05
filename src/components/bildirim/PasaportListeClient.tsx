'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BildirimFormListeUstCubuk } from '@/components/bildirim/BildirimFormListeUstCubuk'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { IndirLink } from '@/components/ui/TabloIslemIkonlari'
import {
  AramaKutusu,
  BosListeCta,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import {
  PASAPORT_PERSONEL_DURUM_ETIKET,
  pasaportPersonelDurumNorm,
  type PasaportPersonelDurum,
} from '@/lib/pasaport-belge'
import { pasaportAuditDegerGoster, pasaportAuditDiffSatirlari } from '@/lib/pasaport-audit'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface PasaportListeKayit {
  id: number
  sicil_no: string | null
  ad_soyad: string
  mudurluk: string | null
  unvan: string | null
  personel_durum: PasaportPersonelDurum
}

type SiralamaAnahtar = 'ad_soyad' | 'mudurluk' | 'unvan' | 'durum'

interface Props {
  kayitlar: PasaportListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  yeniKayitGoster?: boolean
}

function durumEtiket(k: PasaportListeKayit): string {
  return PASAPORT_PERSONEL_DURUM_ETIKET[pasaportPersonelDurumNorm(k.personel_durum)]
}

function durumBadge(durum: PasaportPersonelDurum) {
  const etiket = PASAPORT_PERSONEL_DURUM_ETIKET[durum]
  if (durum === 'ayrilan') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
        {etiket}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
      {etiket}
    </span>
  )
}

export default function PasaportListeClient({
  kayitlar,
  auditLoglarByRefId,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const durumSecenekleri = useMemo(
    () => Array.from(new Set(kayitlar.map(durumEtiket))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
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
    const q = arama.toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      if (durumFiltre.length && !durumFiltre.includes(durumEtiket(k))) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.sicil_no ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.mudurluk ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.unvan ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'mudurluk') cmp = String(a.mudurluk ?? '').localeCompare(String(b.mudurluk ?? ''), 'tr')
      else if (siralama === 'unvan') cmp = String(a.unvan ?? '').localeCompare(String(b.unvan ?? ''), 'tr')
      else if (siralama === 'durum') cmp = durumEtiket(a).localeCompare(durumEtiket(b), 'tr')
      else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, durumFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'pasaport-islemleri',
      ['Ad Soyad', 'Sicil', 'Müdürlük', 'Unvan', 'Durum'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no ?? '',
        k.mudurluk ?? '',
        k.unvan ?? '',
        PASAPORT_PERSONEL_DURUM_ETIKET[pasaportPersonelDurumNorm(k.personel_durum)],
      ]),
    )
  }

  return (
    <>
      <BildirimFormListeUstCubuk
        baslik="Pasaport İşlemleri"
        aciklama="Yeşil pasaport başvuru formları. Geçmiş (saat), detay (göz) ve Word indirme işlemleri sütunundadır."
        yeniHref="/bildirim/pasaport/yeni"
        yeniEtiket="Form Oluştur"
        yeniGoster={yeniKayitGoster}
        onExcel={excelIndir}
      />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, müdürlük veya unvan ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'mudurluk'} yon={yon} onClick={() => siralamaDegistir('mudurluk')}>
            Müdürlük
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'unvan'} yon={yon} onClick={() => siralamaDegistir('unvan')}>
            Unvan
          </SiralanabilirTh>
          <FiltrelenebilirTh
            className="w-28"
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => {
              setDurumFiltre(v)
              setSayfa(1)
            }}
          >
            <button
              type="button"
              onClick={() => siralamaDegistir('durum')}
              className={`inline-flex items-center gap-1 hover:text-slate-800 ${siralama === 'durum' ? 'text-slate-800' : ''}`}
              title="Sırala"
            >
              <span>Durum</span>
              <span className="text-[10px] leading-none" aria-hidden>
                {siralama === 'durum' ? (yon === 'asc' ? '▲' : '▼') : '↕'}
              </span>
            </button>
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin="Henüz form oluşturulmadı."
              dugme={
                yeniKayitGoster ? (
                  <YeniKayitDugmesi etiket="Form Oluştur" href="/bildirim/pasaport/yeni" yeniSekme />
                ) : undefined
              }
            />
          ) : null}
          {sayfaSatirlari.map((k, idx) => {
            const refId = String(k.id)
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            const durum = pasaportPersonelDurumNorm(k.personel_durum)
            return (
              <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                <td className="px-4 py-3 text-slate-800">
                  <span className="font-medium">{k.ad_soyad}</span>
                  {k.sicil_no ? (
                    <span className="text-slate-500 font-mono text-xs ml-2">{k.sicil_no}</span>
                  ) : null}
                </td>
                <td className="px-4 py-3 text-slate-600">{k.mudurluk || '—'}</td>
                <td className="px-4 py-3 text-slate-600">{k.unvan || '—'}</td>
                <td className="px-4 py-3">{durumBadge(durum)}</td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: auditLoglar.length,
                    onClick: () => setGecmisRefId(refId),
                    title: 'İşlem geçmişi',
                  }}
                  detay={{ href: `/bildirim/pasaport/${k.id}`, title: 'Detay', yeniSekme: true }}
                  ek={
                    <IndirLink href={`/api/bildirim/pasaport/word?id=${k.id}`} title="Word İndir" />
                  }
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
        baslik="Pasaport Formu Geçmişi"
        diffSatirlari={pasaportAuditDiffSatirlari}
        degerGoster={pasaportAuditDegerGoster}
      />
    </>
  )
}