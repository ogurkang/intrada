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
  sendikaIstifaAuditDegerGoster,
  sendikaIstifaAuditDiffSatirlari,
} from '@/lib/sendika-istifa-audit'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type IstifaSilmeDurumu = 'uyelik-acilir' | 'iki-uyelik' | 'uyelik-degismez'

export interface SendikaIstifaListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  sendika_adi: string
  silmeDurumu: IstifaSilmeDurumu
}

type SiralamaAnahtar = 'ad_soyad' | 'sendika_adi'

interface Props {
  kayitlar: SendikaIstifaListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  adminMi: boolean
  onSil: (id: number) => Promise<{ hata?: string; uyelikGeriAlindi?: boolean }>
  yeniKayitGoster?: boolean
}

const BASLIK = 'Sendika İstifa İşlemleri'
const ACIKLAMA =
  'Dilekçe kayıtları. Word çıktısı alınır. Silme yalnızca yönetici hesabındadır; silinen kaydın kapattığı üyelik yeniden açılır.'
const YENI_HREF = '/bildirim/sendika-istifa/yeni'

export default function SendikaIstifaListeClient({
  kayitlar,
  auditLoglarByRefId,
  adminMi,
  onSil,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [sendikaFiltre, setSendikaFiltre] = useState<string[]>([])
  const [silinecek, setSilinecek] = useState<SendikaIstifaListeKayit | null>(null)
  const [engel, setEngel] = useState<string | null>(null)
  const [sonuc, setSonuc] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [bekliyor, start] = useTransition()

  const sendikaSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.sendika_adi.trim() || '—'))).sort((a, b) => a.localeCompare(b, 'tr')),
    [kayitlar],
  )

  const yeniCtaDugme = yeniKayitGoster ? (
    <YeniKayitDugmesi etiket="Form Oluştur" href={YENI_HREF} yeniSekme />
  ) : undefined

  const modalAcik = silinecek != null || engel != null || sonuc != null || gecmisRefId != null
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
      const sendika = k.sendika_adi.trim() || '—'
      if (sendikaFiltre.length && !sendikaFiltre.includes(sendika)) return false
      if (!q) return true
      return (
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(k.tckn ?? '').includes(q) ||
        k.sendika_adi.toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    return [...list].sort((a, b) => {
      const cmp =
        siralama === 'ad_soyad'
          ? a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
          : a.sendika_adi.localeCompare(b.sendika_adi, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, sendikaFiltre])

  function excelIndir() {
    listeCsvIndir(
      'sendika-istifa',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Sendika Adı'],
      filtreli.map(k => [k.ad_soyad, k.sicil_no, k.tckn ?? '', k.sendika_adi]),
    )
  }

  function silOnayla() {
    if (!silinecek) return
    const id = silinecek.id
    start(async () => {
      const res = await onSil(id)
      setSilinecek(null)
      if (bildirimIslemTamamlanamadiMi(res)) {
        setIslemTamamlanamadiAcik(true)
        return
      }
      if (res.hata) {
        setEngel(res.hata)
        return
      }
      router.refresh()
      setSonuc(
        res.uyelikGeriAlindi
          ? 'Dilekçe silindi. Kapattığı üyelik yeniden açıldı; personel yine o sendikanın üyesi görünür.'
          : 'Dilekçe silindi. Bu dilekçe bir üyeliği kapatmamıştı. Sendika bildirimindeki üyelik aynı kaldı.',
      )
    })
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function silTikla(k: SendikaIstifaListeKayit) {
    if (k.silmeDurumu === 'iki-uyelik') {
      setEngel(
        'Bu işlem ile eski sendika üyeliği aktif olacağından ve aktif bir sendika üyeliği olduğundan silme işlemi yapılamaz.',
      )
      return
    }
    setSilinecek(k)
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

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, TCKN veya sendika ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <FiltrelenebilirTh
            secenekler={sendikaSecenekleri}
            secili={sendikaFiltre}
            onChange={v => {
              setSendikaFiltre(v)
              setSayfa(1)
            }}
            sirala={{ aktif: siralama === 'sendika_adi', yon, onClick: () => siralamaDegistir('sendika_adi') }}
          >
            Sendika Adı
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta colSpan={5} metin="Henüz bildirim oluşturulmadı." dugme={yeniCtaDugme} />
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
                  <td className="px-4 py-3 text-slate-700 max-w-[240px] truncate" title={k.sendika_adi}>
                    {k.sendika_adi}
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    detay={{ href: `/bildirim/sendika-istifa/${k.id}`, title: 'Detay' }}
                    ek={
                      <IndirLink href={`/api/bildirim/sendika-istifa/word?id=${k.id}`} title="Word İndir" />
                    }
                    sil={
                      adminMi
                        ? { onClick: () => silTikla(k), disabled: bekliyor, title: 'Sil' }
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

      <Modal
        open={silinecek != null}
        onClose={() => !bekliyor && setSilinecek(null)}
        title="İstifa kaydını sil"
        size="md"
      >
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad}
            aciklama={
              silinecek.silmeDurumu === 'uyelik-acilir'
                ? 'Bu işlem ile personelin eski sendika üyeliği yeniden aktif olacak. Silme işlemini onaylıyor musunuz?'
                : 'Bu dilekçe bir üyeliği kapatmamış. Silinirse sendika üyeliği değişmez. Silme işlemini onaylıyor musunuz?'
            }
            onIptal={() => setSilinecek(null)}
            onOnay={silOnayla}
            yukleniyor={bekliyor}
            onayEtiket="Tamam"
          />
        ) : null}
      </Modal>

      <Modal open={engel != null} onClose={() => setEngel(null)} title="Silme yapılamaz" size="md">
        <DurumBandi tur="hata">{engel}</DurumBandi>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setEngel(null)}
            className="px-3 py-1.5 text-sm bg-slate-800 text-white rounded-lg"
          >
            Tamam
          </button>
        </div>
      </Modal>

      <Modal open={sonuc != null} onClose={() => setSonuc(null)} title="Silme sonucu" size="sm">
        <DurumBandi tur="basari">{sonuc}</DurumBandi>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setSonuc(null)}
            className="px-3 py-1.5 text-sm bg-slate-800 text-white rounded-lg"
          >
            Tamam
          </button>
        </div>
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Sendika İstifa Bildirimi Geçmişi"
        diffSatirlari={sendikaIstifaAuditDiffSatirlari}
        degerGoster={sendikaIstifaAuditDegerGoster}
      />
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}