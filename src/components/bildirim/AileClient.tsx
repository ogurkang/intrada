'use client'

import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import DashboardAnaSayfaLink from '@/components/ui/DashboardAnaSayfaLink'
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
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { aileAuditDegerGoster, aileAuditDiffSatirlari } from '@/lib/aile-audit'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface Cocuk {
  ad_soyad: string
  tckn?: string
  dogum_tarihi?: string
  cinsiyet?: string
  baba_adi?: string
  ana_adi?: string
}

export interface AileBilgisi {
  id: number
  sicil_no: string
  ad_soyad?: string | null
  medeni_hal: string | null
  esin_ad_soyad: string | null
  esin_tckn: string | null
  is_durumu: string | null
  gelir_durumu: string | null
  cocuklar_json: Cocuk[]
  kayit_zamani: string
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'medeni_hal'

interface Props {
  kayitlar: AileBilgisi[]
  onSil: (id: number) => Promise<{ hata?: string }>
  kullaniciModu?: boolean
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

export default function AileClient({
  kayitlar,
  onSil,
  kullaniciModu = false,
  auditLoglarByRefId = {},
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<AileBilgisi | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [medeniHalFiltre, setMedeniHalFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)

  const medeniHalSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.medeni_hal?.trim() || '—'))).sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [kayitlar],
  )

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silinecek != null })

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      setSayfa(1)
      return
    }
    setSiralama(anahtar)
    setYon('asc')
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      const hal = k.medeni_hal?.trim() || '—'
      if (medeniHalFiltre.length && !medeniHalFiltre.includes(hal)) return false
      if (!q) return true
      return (
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'medeni_hal') {
        cmp = String(a.medeni_hal ?? '—').localeCompare(String(b.medeni_hal ?? '—'), 'tr')
      } else cmp = String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, medeniHalFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function silOnay() {
    if (!silinecek) return
    const id = silinecek.id
    startTransition(async () => {
      const r = await onSil(id)
      if (bildirimIslemTamamlanamadiMi(r) || r.hata) setIslemTamamlanamadiAcik(true)
      else {
        setSilinecek(null)
        router.refresh()
      }
    })
  }

  const colSpan = 7

  function excelIndir() {
    listeCsvIndir(
      'aile-bildirimi',
      ['Sicil No', 'Ad Soyad', 'Medeni Hal', 'Eş Adı', 'Çocuk Sayısı'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad ?? '',
        k.medeni_hal ?? '',
        k.esin_ad_soyad ?? '',
        String(k.cocuklar_json?.length ?? 0),
      ]),
    )
  }

  return (
    <>
    <div>
      <SayfaBasligi baslik="Aile Bildirimi" aciklama="Medeni hal, eş ve çocuk bilgileri">
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        {kullaniciModu ? <DashboardAnaSayfaLink /> : null}
        <YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/aile/yeni" yeniSekme />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad veya sicil no ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            className="w-32"
            aktif={siralama === 'sicil_no'}
            yon={yon}
            onClick={() => siralamaDegistir('sicil_no')}
          >
            Sicil No
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <FiltrelenebilirTh
            className="w-28"
            secenekler={medeniHalSecenekleri}
            secili={medeniHalFiltre}
            onChange={v => {
              setMedeniHalFiltre(v)
              setSayfa(1)
            }}
          >
            <button
              type="button"
              onClick={() => siralamaDegistir('medeni_hal')}
              className={`inline-flex items-center gap-1 hover:text-slate-800 ${siralama === 'medeni_hal' ? 'text-slate-800' : ''}`}
              title="Sırala"
            >
              <span>Medeni Hal</span>
              <span className="text-[10px] leading-none" aria-hidden>
                {siralama === 'medeni_hal' ? (yon === 'asc' ? '▲' : '▼') : '↕'}
              </span>
            </button>
          </FiltrelenebilirTh>
          <Th>Eş Adı</Th>
          <Th hiza="center" className="w-20">
            Çocuk
          </Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin="Kayıt bulunamadı."
              dugme={<YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/aile/yeni" yeniSekme />}
            />
          ) : null}
          {sayfaSatirlari.map((k, idx) => {
            const refId = k.sicil_no
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            return (
              <tr
                key={k.id}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => router.push(`/bildirim/aile/${k.id}`)}
              >
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{k.sicil_no}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{k.ad_soyad ?? '—'}</td>
                <td className="px-4 py-3">
                  {k.medeni_hal ? (
                    <span className="inline-flex px-2 py-0.5 bg-green-50 text-green-700 rounded text-xs font-medium">
                      {k.medeni_hal}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-slate-600">{k.esin_ad_soyad ?? '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs font-bold ${
                      (k.cocuklar_json?.length ?? 0) > 0 ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {k.cocuklar_json?.length ?? 0}
                  </span>
                </td>
                <IslemlerHucresi
                  gecmis={
                    kullaniciModu
                      ? undefined
                      : {
                          sayi: auditLoglar.length,
                          onClick: () => setGecmisRefId(refId),
                          title: 'Aile bildirimi değişiklik geçmişi',
                        }
                  }
                  duzenle={{ href: `/bildirim/aile/${k.id}/duzenle`, title: 'Düzenle', yeniSekme: true }}
                  detay={{ href: `/bildirim/aile/${k.id}`, title: 'Detay', yeniSekme: false }}
                  sil={
                    kullaniciModu
                      ? undefined
                      : { onClick: () => setSilinecek(k), disabled: isPending, title: 'Sil' }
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

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Kaydı Sil" size="sm">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad ?? silinecek.sicil_no}
            onIptal={() => setSilinecek(null)}
            onOnay={silOnay}
            yukleniyor={isPending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="Aile Bildirimi Geçmişi"
        diffSatirlari={aileAuditDiffSatirlari}
        degerGoster={aileAuditDegerGoster}
      />
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}