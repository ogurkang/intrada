'use client'

import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import { malBildirimDetayHref, malBildirimYeniKopyalaHref } from '@/lib/mal-bildirim-route'
import DashboardAnaSayfaLink from '@/components/ui/DashboardAnaSayfaLink'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { KopyalaDugmesi } from '@/components/ui/TabloIslemIkonlari'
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
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { malAuditDegerGoster, malAuditDiffSatirlari } from '@/lib/mal-audit'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface MalBildirimi {
  id: number
  public_id?: string | null
  sicil_no: string
  ad_soyad?: string | null
  beyan_turu: string | null
  onay_tarihi: string | null
  son_net_maas: number | null
  kayit_zamani: string
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'onay_tarihi'

interface Props {
  kayitlar: MalBildirimi[]
  onSil: (id: number) => Promise<{ hata?: string }>
  kullaniciModu?: boolean
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

export default function MalClient({ kayitlar, onSil, kullaniciModu = false, auditLoglarByRefId = {} }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<MalBildirimi | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [beyanTuruFiltre, setBeyanTuruFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)

  const beyanTuruSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.beyan_turu?.trim() || '—'))).sort((a, b) =>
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
      const tur = k.beyan_turu?.trim() || '—'
      if (beyanTuruFiltre.length && !beyanTuruFiltre.includes(tur)) return false
      if (!q) return true
      return (
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.beyan_turu ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'onay_tarihi') {
        cmp = String(a.onay_tarihi ?? '').localeCompare(String(b.onay_tarihi ?? ''), 'tr')
      } else cmp = String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, beyanTuruFiltre])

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

  const colSpan = 6

  function excelIndir() {
    listeCsvIndir(
      'mal-bildirimi',
      ['Sicil No', 'Ad Soyad', 'Beyan Türü', 'Onay Tarihi'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad ?? '',
        k.beyan_turu ?? '',
        k.onay_tarihi ? new Date(k.onay_tarihi).toLocaleDateString('tr-TR') : '',
      ]),
    )
  }

  return (
    <>
    <div>
      <SayfaBasligi
        baslik="Mal Bildirimi"
        aciklama="3628 sayılı Kanun ve ilgili mevzuat kapsamında servet beyanları"
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        {kullaniciModu ? <DashboardAnaSayfaLink /> : null}
        <YeniKayitDugmesi etiket="Yeni Beyan" href="/bildirim/mal/yeni" yeniSekme />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya beyan türü ara…"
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
            className="w-44"
            secenekler={beyanTuruSecenekleri}
            secili={beyanTuruFiltre}
            onChange={v => {
              setBeyanTuruFiltre(v)
              setSayfa(1)
            }}
          >
            Beyan Türü
          </FiltrelenebilirTh>
          <SiralanabilirTh
            hiza="center"
            className="w-28"
            aktif={siralama === 'onay_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('onay_tarihi')}
          >
            Onay Tarihi
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={colSpan}
              metin="Kayıt bulunamadı."
              dugme={<YeniKayitDugmesi etiket="Yeni Beyan" href="/bildirim/mal/yeni" yeniSekme />}
            />
          ) : null}
          {sayfaSatirlari.map((kayit, idx) => {
            const refId = String(kayit.id)
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            const duzenleHref = `${malBildirimDetayHref(kayit)}/duzenle`
            const detayHref = malBildirimDetayHref(kayit)
            return (
              <tr
                key={kayit.id}
                className="hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => router.push(detayHref)}
              >
                <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{kayit.sicil_no}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{kayit.ad_soyad ?? '—'}</td>
                <td className="px-4 py-3">
                  {kayit.beyan_turu ? (
                    <span className="inline-flex px-2 py-0.5 bg-amber-50 text-amber-700 rounded text-xs font-medium">
                      {kayit.beyan_turu}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-center text-xs text-slate-500 tabular-nums">
                  {kayit.onay_tarihi ? new Date(kayit.onay_tarihi).toLocaleDateString('tr-TR') : '—'}
                </td>
                <IslemlerHucresi
                  gecmis={
                    kullaniciModu
                      ? undefined
                      : {
                          sayi: auditLoglar.length,
                          onClick: () => setGecmisRefId(refId),
                          title: 'Mal beyanı değişiklik geçmişi',
                        }
                  }
                  duzenle={{ href: duzenleHref, title: 'Düzenle', yeniSekme: true }}
                  detay={{ href: detayHref, title: 'Detay', yeniSekme: true }}
                  ek={
                    <KopyalaDugmesi
                      title="Mal beyanını kopyala"
                      onClick={() => router.push(malBildirimYeniKopyalaHref(kayit))}
                    />
                  }
                  sil={
                    kullaniciModu
                      ? undefined
                      : { onClick: () => setSilinecek(kayit), disabled: isPending, title: 'Sil' }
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
        baslik="Mal Beyanı Geçmişi"
        diffSatirlari={malAuditDiffSatirlari}
        degerGoster={malAuditDegerGoster}
      />
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}