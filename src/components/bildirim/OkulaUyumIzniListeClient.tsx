'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import Modal from '@/components/ui/Modal'
import { IndirLink } from '@/components/ui/TabloIslemIkonlari'
import { BildirimFormListeUstCubuk } from '@/components/bildirim/BildirimFormListeUstCubuk'
import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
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
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import {
  okulaUyumIzinAuditDegerGoster,
  okulaUyumIzinAuditDiffSatirlari,
} from '@/lib/okula-uyum-izni-audit'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface OkulaUyumIzniListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  unvan: string
  mudurluk: string
  ogrenci_ad_soyad: string
  baslayacagi_sinif: string
}

type SiralamaAnahtar = 'ad_soyad' | 'ogrenci_ad_soyad' | 'baslayacagi_sinif' | 'unvan'

interface Props {
  kayitlar: OkulaUyumIzniListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  canDelete?: boolean
  onSil?: (id: number) => Promise<{ hata?: string }>
  yeniKayitGoster?: boolean
}

const BASLIK = 'Okula Uyum İzni'
const ACIKLAMA =
  'Okul öncesi, 1. ve 5. sınıf uyum haftası için üç saatlik idari izin talep formları aşağıda listelenir. Word belgesi indirerek dilekçe çıktısı alabilirsiniz.'
const YENI_HREF = '/bildirim/okula-uyum-izni/yeni'

export default function OkulaUyumIzniListeClient({
  kayitlar,
  auditLoglarByRefId,
  canDelete = false,
  onSil,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<OkulaUyumIzniListeKayit | null>(null)
  const [silHata, setSilHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [sinifFiltre, setSinifFiltre] = useState<string[]>([])
  const [unvanFiltre, setUnvanFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const sinifSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.baslayacagi_sinif.trim() || '—'))).sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [kayitlar],
  )

  const unvanSecenekleri = useMemo(
    () => Array.from(new Set(kayitlar.map(k => k.unvan.trim() || '—'))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )

  const yeniCtaDugme = yeniKayitGoster ? (
    <YeniKayitDugmesi etiket="Form Oluştur" href={YENI_HREF} yeniSekme />
  ) : undefined

  const modalAcik = silinecek != null || gecmisRefId != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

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
      const sinif = k.baslayacagi_sinif.trim() || '—'
      const unvan = k.unvan.trim() || '—'
      if (sinifFiltre.length && !sinifFiltre.includes(sinif)) return false
      if (unvanFiltre.length && !unvanFiltre.includes(unvan)) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(k.tckn ?? '').includes(q) ||
        k.ogrenci_ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.baslayacagi_sinif.toLocaleLowerCase('tr-TR').includes(q) ||
        k.unvan.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'ogrenci_ad_soyad') cmp = a.ogrenci_ad_soyad.localeCompare(b.ogrenci_ad_soyad, 'tr')
      else if (siralama === 'unvan') cmp = a.unvan.localeCompare(b.unvan, 'tr')
      else cmp = a.baslayacagi_sinif.localeCompare(b.baslayacagi_sinif, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, sinifFiltre, unvanFiltre])

  function excelIndir() {
    listeCsvIndir(
      'okula-uyum-izni',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Unvan', 'Öğrenci', 'Sınıf'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no,
        k.tckn ?? '',
        k.unvan,
        k.ogrenci_ad_soyad,
        k.baslayacagi_sinif,
      ]),
    )
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
  const colSpan = 7

  function handleSilOnay() {
    if (!silinecek || !onSil) return
    const id = silinecek.id
    startTransition(async () => {
      const r = await onSil(id)
      if (bildirimIslemTamamlanamadiMi(r)) setIslemTamamlanamadiAcik(true)
      else if (r.hata) setSilHata(r.hata)
      setSilinecek(null)
      if (!r.hata) router.refresh()
    })
  }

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

      {silHata ? (
        <p className="mb-4 text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg">{silHata}</p>
      ) : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, öğrenci veya sınıf ara…"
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
            aktif={siralama === 'ogrenci_ad_soyad'}
            yon={yon}
            onClick={() => siralamaDegistir('ogrenci_ad_soyad')}
          >
            Öğrenci
          </SiralanabilirTh>
          <FiltrelenebilirTh
            secenekler={sinifSecenekleri}
            secili={sinifFiltre}
            onChange={v => {
              setSinifFiltre(v)
              setSayfa(1)
            }}
          >
            Sınıf
          </FiltrelenebilirTh>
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
                  <td className="px-4 py-3 text-slate-700">{k.ogrenci_ad_soyad}</td>
                  <td className="px-4 py-3 text-slate-700">{k.baslayacagi_sinif}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{ href: `/bildirim/okula-uyum-izni/${k.id}/duzenle`, title: 'Düzenle' }}
                    detay={{ href: `/bildirim/okula-uyum-izni/${k.id}`, title: 'Detay' }}
                    ek={
                      <IndirLink href={`/api/bildirim/okula-uyum-izni/word?id=${k.id}`} title="Word İndir" />
                    }
                    sil={
                      canDelete && onSil
                        ? { onClick: () => setSilinecek(k), disabled: isPending, title: 'Sil' }
                        : undefined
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

      <Modal open={silinecek != null} onClose={() => !isPending && setSilinecek(null)} title="Kaydı sil" size="sm">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad}
            onIptal={() => setSilinecek(null)}
            onOnay={handleSilOnay}
            yukleniyor={isPending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Okula Uyum İzni Talebi Geçmişi"
        diffSatirlari={okulaUyumIzinAuditDiffSatirlari}
        degerGoster={okulaUyumIzinAuditDegerGoster}
      />
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}