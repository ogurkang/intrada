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
  HIZMET_BIRLESTIRME_PERSONEL_DURUM_ETIKET,
  hizmetBirlestirmePersonelDurumNorm,
  type HizmetBirlestirmePersonelDurum,
} from '@/lib/hizmet-birlestirme-belge'
import {
  hizmetBirlestirmeAuditDegerGoster,
  hizmetBirlestirmeAuditDiffSatirlari,
} from '@/lib/hizmet-birlestirme-audit'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface HizmetBirlestirmeListeKayit {
  id: number
  sicil_no: string | null
  ad_soyad: string
  tckn: string | null
  personel_durum: HizmetBirlestirmePersonelDurum
}

interface Props {
  kayitlar: HizmetBirlestirmeListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  yeniKayitGoster?: boolean
}

function durumBadge(durum: HizmetBirlestirmePersonelDurum) {
  const etiket = HIZMET_BIRLESTIRME_PERSONEL_DURUM_ETIKET[durum]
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

export default function HizmetBirlestirmeListeClient({
  kayitlar,
  auditLoglarByRefId,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<'ad_soyad' | 'tckn'>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)

  const durumSecenekleri = useMemo(
    () =>
      Array.from(
        new Set(
          kayitlar.map(k =>
            HIZMET_BIRLESTIRME_PERSONEL_DURUM_ETIKET[hizmetBirlestirmePersonelDurumNorm(k.personel_durum)],
          ),
        ),
      ).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null })

  const siralamaDegistir = (anahtar: 'ad_soyad' | 'tckn') => {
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
      const etiket =
        HIZMET_BIRLESTIRME_PERSONEL_DURUM_ETIKET[hizmetBirlestirmePersonelDurumNorm(k.personel_durum)]
      if (durumFiltre.length && !durumFiltre.includes(etiket)) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.sicil_no ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.tckn ?? '').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      const cmp =
        siralama === 'tckn'
          ? String(a.tckn ?? '').localeCompare(String(b.tckn ?? ''), 'tr', { numeric: true })
          : a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, durumFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'hizmet-birlestirme',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Durum'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no ?? '',
        k.tckn ?? '',
        HIZMET_BIRLESTIRME_PERSONEL_DURUM_ETIKET[hizmetBirlestirmePersonelDurumNorm(k.personel_durum)],
      ]),
    )
  }

  return (
    <>
      <BildirimFormListeUstCubuk
        baslik="Hizmet Birleştirme İşlemleri"
        aciklama="SGK hizmet birleştirme dilekçe formları listesi."
        yeniHref="/bildirim/hizmet-birlestirme/yeni"
        yeniGoster={yeniKayitGoster}
        onExcel={excelIndir}
      />

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya T.C. kimlik no ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'tckn'} yon={yon} onClick={() => siralamaDegistir('tckn')}>
            T.C. Kimlik No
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
            Durum
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={5}
              metin="Henüz form oluşturulmadı."
              dugme={
                yeniKayitGoster ? (
                  <YeniKayitDugmesi etiket="Form Oluştur" href="/bildirim/hizmet-birlestirme/yeni" yeniSekme />
                ) : undefined
              }
            />
          ) : null}
          {sayfaSatirlari.map((k, idx) => {
            const refId = String(k.id)
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            const durum = hizmetBirlestirmePersonelDurumNorm(k.personel_durum)
            return (
              <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                <td className="px-4 py-3 text-slate-800">
                  <span className="font-medium">{k.ad_soyad}</span>
                  {k.sicil_no ? (
                    <span className="text-slate-500 font-mono text-xs ml-2">{k.sicil_no}</span>
                  ) : null}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                <td className="px-4 py-3">{durumBadge(durum)}</td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: auditLoglar.length,
                    onClick: () => setGecmisRefId(refId),
                    title: 'İşlem geçmişi',
                  }}
                  detay={{ href: `/bildirim/hizmet-birlestirme/${k.id}`, title: 'Detay', yeniSekme: true }}
                  ek={
                    <IndirLink
                      href={`/api/bildirim/hizmet-birlestirme/word?id=${k.id}`}
                      title="Word İndir"
                    />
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
        baslik="Hizmet Birleştirme Formu Geçmişi"
        diffSatirlari={hizmetBirlestirmeAuditDiffSatirlari}
        degerGoster={hizmetBirlestirmeAuditDegerGoster}
      />
    </>
  )
}