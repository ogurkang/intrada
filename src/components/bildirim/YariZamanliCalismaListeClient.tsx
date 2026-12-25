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
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { yzcAuditDegerGoster, yzcAuditDiffSatirlari } from '@/lib/yari-zamanli-calisma-audit'
import { yzcTarihGoster } from '@/lib/yari-zamanli-calisma-belge'
import { listeCsvIndir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface YzcListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  unvan: string
  mudurluk: string
  cocuk_dogum_tarihi: string
  yari_zamanli_baslangic_tarihi: string
  normal_zamanli_donus_tarihi: string
}

type SiralamaAnahtar = 'ad_soyad' | 'cocuk_dogum_tarihi' | 'yari_zamanli_baslangic_tarihi'

interface Props {
  kayitlar: YzcListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  adminMi?: boolean
  onSil?: (id: number) => Promise<{ hata?: string; ok?: boolean }>
  yeniKayitGoster?: boolean
}

const BASLIK = 'Yarı Zamanlı Çalışma İşlemleri'
const ACIKLAMA =
  '657 SK Eki m.43 yarı zamanlı çalışma talep formları aşağıda listelenir. PDF belgesi dilekçe ve ek formu birlikte indirir.'
const YENI_HREF = '/bildirim/yari-zamanli-calisma/yeni'

export default function YariZamanliCalismaListeClient({
  kayitlar,
  auditLoglarByRefId,
  adminMi = false,
  onSil,
  yeniKayitGoster = true,
}: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<YzcListeKayit | null>(null)
  const [silHata, setSilHata] = useState<string | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('yari_zamanli_baslangic_tarihi')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [bekliyor, start] = useTransition()

  const yeniCtaDugme = yeniKayitGoster ? (
    <YeniKayitDugmesi etiket="Form Oluştur" href={YENI_HREF} yeniSekme />
  ) : undefined

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silinecek != null })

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
    let list = kayitlar
    if (q) {
      list = list.filter(
        k =>
          k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
          k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
          k.unvan.toLocaleLowerCase('tr-TR').includes(q) ||
          k.mudurluk.toLocaleLowerCase('tr-TR').includes(q),
      )
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'cocuk_dogum_tarihi') cmp = a.cocuk_dogum_tarihi.localeCompare(b.cocuk_dogum_tarihi)
      else cmp = a.yari_zamanli_baslangic_tarihi.localeCompare(b.yari_zamanli_baslangic_tarihi)
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon])

  function excelIndir() {
    listeCsvIndir(
      'yari-zamanli-calisma',
      ['Ad Soyad', 'Sicil', 'Unvan', 'Müdürlük', 'Doğum Tarihi', 'Yarı Zamanlı Başlangıç', 'Normale Dönüş'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no,
        k.unvan,
        k.mudurluk,
        yzcTarihGoster(k.cocuk_dogum_tarihi),
        yzcTarihGoster(k.yari_zamanli_baslangic_tarihi),
        yzcTarihGoster(k.normal_zamanli_donus_tarihi),
      ]),
    )
  }

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function handleSilOnay() {
    if (!silinecek || !onSil) return
    const id = silinecek.id
    start(async () => {
      const res = await onSil(id)
      setSilinecek(null)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) setSilHata(res.hata)
      else router.refresh()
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
        placeholder="Ad, sicil, unvan veya müdürlük ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'cocuk_dogum_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('cocuk_dogum_tarihi')}
          >
            Doğum Tarihi
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'yari_zamanli_baslangic_tarihi'}
            yon={yon}
            onClick={() => siralamaDegistir('yari_zamanli_baslangic_tarihi')}
          >
            Yarı Zamanlı Dönem
          </SiralanabilirTh>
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
                    <div className="text-xs text-slate-500 mt-0.5">
                      {k.unvan} · {k.mudurluk}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 tabular-nums text-xs">
                    {yzcTarihGoster(k.cocuk_dogum_tarihi)}
                  </td>
                  <td className="px-4 py-3 text-slate-700 tabular-nums text-xs">
                    {yzcTarihGoster(k.yari_zamanli_baslangic_tarihi)} –{' '}
                    {yzcTarihGoster(k.normal_zamanli_donus_tarihi)}
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{ href: `/bildirim/yari-zamanli-calisma/${k.id}/duzenle`, title: 'Düzenle' }}
                    detay={{ href: `/bildirim/yari-zamanli-calisma/${k.id}`, title: 'Detay' }}
                    ek={
                      <IndirLink
                        href={`/api/bildirim/yari-zamanli-calisma/pdf?id=${k.id}`}
                        title="PDF İndir"
                      />
                    }
                    sil={
                      adminMi && onSil
                        ? { onClick: () => setSilinecek(k), disabled: bekliyor, title: 'Sil' }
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

      <Modal open={silinecek != null} onClose={() => !bekliyor && setSilinecek(null)} title="Kaydı sil" size="sm">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad}
            onIptal={() => setSilinecek(null)}
            onOnay={handleSilOnay}
            yukleniyor={bekliyor}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Yarı Zamanlı Çalışma Talebi Geçmişi"
        diffSatirlari={yzcAuditDiffSatirlari}
        degerGoster={yzcAuditDegerGoster}
      />
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}