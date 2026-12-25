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
  DurumBandi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  Sayfalama,
  SilOnayIcerik,
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { saglikTaramasiAuditDegerGoster, saglikTaramasiAuditDiffSatirlari } from '@/lib/saglik-taramasi-audit'
import { SAGLIK_TARAMASI_BASLIK, saglikTarihGoster } from '@/lib/saglik-taramasi'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface SaglikTaramasiListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  rapor_tarihi: string | null
}

interface Props {
  kayitlar: SaglikTaramasiListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  yeniKayitGoster?: boolean
  adminMi?: boolean
  tabloHatasi?: string | null
  onSil?: (id: number) => Promise<{ hata?: string }>
}

const YENI_HREF = '/bildirim/saglik-taramasi/yeni'

export default function SaglikTaramasiListeClient({
  kayitlar,
  auditLoglarByRefId,
  yeniKayitGoster = true,
  adminMi = false,
  tabloHatasi = null,
  onSil,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<SaglikTaramasiListeKayit | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [pending, startTransition] = useTransition()

  const yeniCtaDugme = yeniKayitGoster ? (
    <YeniKayitDugmesi etiket="Form Oluştur" href={YENI_HREF} yeniSekme />
  ) : undefined

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silinecek != null })

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    if (!q) return kayitlar
    return kayitlar.filter(
      k =>
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(k.tckn ?? '').includes(q),
    )
  }, [kayitlar, arama])

  function excelIndir() {
    listeCsvIndir(
      'saglik-taramasi',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Rapor tarihi'],
      filtreli.map(k => [k.ad_soyad, k.sicil_no, k.tckn ?? '', k.rapor_tarihi ? saglikTarihGoster(k.rapor_tarihi) : '']),
    )
  }

  function silOnayla() {
    if (!silinecek || !onSil) return
    const id = silinecek.id
    startTransition(async () => {
      const res = await onSil(id)
      setSilinecek(null)
      if (bildirimIslemTamamlanamadiMi(res)) {
        setIslemTamamlanamadiAcik(true)
        return
      }
      if (res.hata) {
        setHata(res.hata)
        return
      }
      router.refresh()
    })
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  return (
    <>
      <BildirimFormListeUstCubuk
        baslik={SAGLIK_TARAMASI_BASLIK}
        aciklama="İşe giriş ve periyodik muayene formu. Kayıt oluşturulur, düzenlenir ve Word çıktısı alınır."
        yeniHref={YENI_HREF}
        yeniGoster={yeniKayitGoster}
        onExcel={excelIndir}
      />

      {!yeniKayitGoster ? <SaltOkunurBandi /> : null}

      {tabloHatasi ? <DurumBandi tur="hata">{tabloHatasi}</DurumBandi> : null}
      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya TCKN ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>Adı Soyadı</Th>
          <Th>T.C. Kimlik No</Th>
          <Th>Rapor tarihi</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta colSpan={5} metin="Henüz sağlık taraması formu oluşturulmadı." dugme={yeniCtaDugme} />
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
                  <td className="px-4 py-3 text-slate-700">{k.rapor_tarihi ? saglikTarihGoster(k.rapor_tarihi) : '—'}</td>
                  <IslemlerHucresi
                    gecmis={
                      adminMi
                        ? { sayi: auditLoglar.length, onClick: () => setGecmisRefId(refId), title: 'İşlem geçmişi' }
                        : undefined
                    }
                    duzenle={yeniKayitGoster ? { href: `/bildirim/saglik-taramasi/${k.id}/duzenle`, title: 'Düzenle' } : undefined}
                    detay={{ href: `/bildirim/saglik-taramasi/${k.id}`, title: 'Detay' }}
                    ek={<IndirLink href={`/api/bildirim/saglik-taramasi/word?id=${k.id}`} title="Word İndir" />}
                    sil={
                      adminMi && onSil
                        ? { onClick: () => setSilinecek(k), disabled: pending, title: 'Sil' }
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

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Formu Sil">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad}
            aciklama={`${silinecek.ad_soyad} (${silinecek.sicil_no}) sağlık taraması formu silinsin mi?`}
            onIptal={() => setSilinecek(null)}
            onOnay={silOnayla}
            yukleniyor={pending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Sağlık Taraması Kontrol Formu Geçmişi"
        diffSatirlari={saglikTaramasiAuditDiffSatirlari}
        degerGoster={saglikTaramasiAuditDegerGoster}
      />
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
