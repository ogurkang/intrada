'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import Modal from '@/components/ui/Modal'
import { IndirLink } from '@/components/ui/TabloIslemIkonlari'
import {
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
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
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { paraTr } from '@/lib/ayliktan-kesme-hesap'
import { kisiBorcuAuditDegerGoster, kisiBorcuAuditDiffSatirlari } from '@/lib/kisi-borcu'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type KisiBorcuListeSatir = {
  id: number
  ad_soyad: string
  sicil_no: string
  tckn: string | null
  faiz: string
  tutar: number
}

type SiralamaAnahtar = 'ad_soyad' | 'faiz' | 'tutar'

export default function KisiBorcuListe({
  kayitlar,
  auditLoglarByRefId,
  canDelete,
  onSil,
  tabloYokMesaj,
}: {
  kayitlar: KisiBorcuListeSatir[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  canDelete?: boolean
  onSil?: (id: number) => Promise<{ hata?: string }>
  tabloYokMesaj?: string | null
}) {
  const router = useRouter()
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silId, setSilId] = useState<number | null>(null)
  const [silHata, setSilHata] = useState<string | null>(null)
  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silId != null })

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
      list = list.filter(k =>
        k.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(k.tckn ?? '').includes(q) ||
        k.faiz.toLocaleLowerCase('tr-TR').includes(q)
      )
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'faiz') cmp = a.faiz.localeCompare(b.faiz, 'tr')
      else cmp = a.tutar - b.tutar
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
  const silSatir = silId != null ? kayitlar.find(k => k.id === silId) : null

  function excelIndir() {
    listeCsvIndir(
      'kisi-borcu',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Faiz', 'Toplam ödeme'],
      filtreli.map(k => [k.ad_soyad, k.sicil_no, k.tckn ?? '', k.faiz, paraTr(k.tutar)]),
    )
  }

  function onaylaSil() {
    if (!onSil || silId == null) return
    startTransition(async () => {
      const r = await onSil(silId)
      if (r.hata) setSilHata(r.hata)
      else {
        setSilId(null)
        setSilHata(null)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-6">
      <SayfaBasligi
        baslik="Kişi Borcu Hesaplama"
        aciklama="Personelin borcu taksit sayısına bölünür. İlk taksit faizsizdir. Sonraki taksitlere kanuni veya temerrüt faizi eklenir."
      >
        <GeriDugmesi hedef="Hesaplama Yönetimi" href="/hesaplama" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Form Oluştur" href="/hesaplama/kisi-borcu/yeni" yeniSekme />
      </SayfaBasligi>

      {tabloYokMesaj ? <DurumBandi tur="bilgi">{tabloYokMesaj}</DurumBandi> : null}
      {silHata ? <DurumBandi tur="hata" onKapat={() => setSilHata(null)}>{silHata}</DurumBandi> : null}

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Ad, sicil, T.C. kimlik…" />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <SiralanabilirTh aktif={siralama === 'faiz'} yon={yon} onClick={() => siralamaDegistir('faiz')}>
            Faiz
          </SiralanabilirTh>
          <SiralanabilirTh hiza="right" aktif={siralama === 'tutar'} yon={yon} onClick={() => siralamaDegistir('tutar')}>
            Toplam ödeme
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin="Henüz kişi borcu formu oluşturulmadı."
              dugme={<YeniKayitDugmesi etiket="Form Oluştur" href="/hesaplama/kisi-borcu/yeni" yeniSekme />}
            />
          ) : (
            sayfaSatirlari.map((k, idx) => {
              const refId = String(k.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              return (
                <tr key={k.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    <span className="font-medium">{k.ad_soyad}</span>
                    <span className="ml-2 font-mono text-xs text-slate-500">{k.sicil_no}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{k.faiz}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{paraTr(k.tutar)}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{ href: `/hesaplama/kisi-borcu/${k.id}/duzenle`, title: 'Düzenle' }}
                    detay={{ href: `/hesaplama/kisi-borcu/${k.id}`, title: 'Önizleme' }}
                    ek={<IndirLink href={`/api/hesaplama/kisi-borcu/pdf?id=${k.id}`} title="PDF İndir" />}
                    sil={
                      canDelete && onSil
                        ? { onClick: () => { setSilHata(null); setSilId(k.id) }, disabled: isPending, title: 'Sil' }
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
          onBoyut={n => { setSayfaBoyutu(n); setSayfa(1) }}
        />
      ) : null}

      <Modal open={silId != null} onClose={() => !isPending && setSilId(null)} title="Silme Onayı" size="sm">
        {silSatir ? (
          <SilOnayIcerik
            kayitAdi={silSatir.ad_soyad}
            aciklama="Bu kayıt silinecek. Onaylıyor musunuz?"
            onIptal={() => setSilId(null)}
            onOnay={onaylaSil}
            yukleniyor={isPending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Kişi Borcu Geçmişi"
        diffSatirlari={kisiBorcuAuditDiffSatirlari}
        degerGoster={kisiBorcuAuditDegerGoster}
      />
    </div>
  )
}