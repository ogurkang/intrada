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
import { EvrakImzaAlanlari, pdfImzaSorgu } from '@/components/hesaplama/EvrakImzaSecimi'
import type { IkImzaPersonel } from '@/lib/ik-imza-personel'
import {
  ayliktanKesmeAuditDegerGoster,
  ayliktanKesmeAuditDiffSatirlari,
} from '@/lib/ayliktan-kesme-audit'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export interface AyliktanKesmeListeKayit {
  id: number
  sicil_no: string
  ad_soyad: string
  tckn: string | null
  unvan: string
  payda: number
  toplam: number
  yarim_zamanli: boolean
}

type SiralamaAnahtar = 'ad_soyad' | 'unvan' | 'toplam'

interface Props {
  kayitlar: AyliktanKesmeListeKayit[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  canDelete?: boolean
  onSil?: (id: number) => Promise<{ hata?: string }>
  imzaPersonel?: IkImzaPersonel[]
}

export default function AyliktanKesmeListeClient({
  kayitlar,
  auditLoglarByRefId,
  canDelete = false,
  onSil,
  imzaPersonel = [],
}: Props) {
  const router = useRouter()
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silId, setSilId] = useState<number | null>(null)
  const [silHata, setSilHata] = useState<string | null>(null)
  const [duzenleyen, setDuzenleyen] = useState('')
  const [gorevli, setGorevli] = useState('')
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
        k.unvan.toLocaleLowerCase('tr-TR').includes(q)
      )
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'unvan') cmp = a.unvan.localeCompare(b.unvan, 'tr')
      else cmp = Number(a.toplam) - Number(b.toplam)
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
  const silSatir = silId != null ? kayitlar.find(k => k.id === silId) : null

  function excelIndir() {
    listeCsvIndir(
      'ayliktan-kesme',
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', 'Unvan', 'Oran', 'Kesinti'],
      filtreli.map(k => [
        k.ad_soyad,
        k.sicil_no,
        k.tckn ?? '',
        k.unvan,
        `1/${k.payda}`,
        paraTr(Number(k.toplam)),
      ]),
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
        baslik="Aylıktan Kesme İşlemleri"
        aciklama="Oluşturulan bordrolar burada durur. PDF, düzenleme ve işlem geçmişi satırın işlemler sütunundadır."
      >
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Bordro Oluştur" href="/kesintiler/ayliktan-kesme/yeni" yeniSekme />
      </SayfaBasligi>

      {silHata ? <DurumBandi tur="hata" onKapat={() => setSilHata(null)}>{silHata}</DurumBandi> : null}

      <EvrakImzaAlanlari
        personel={imzaPersonel}
        duzenleyen={duzenleyen}
        gorevli={gorevli}
        onDuzenleyen={setDuzenleyen}
        onGorevli={setGorevli}
      />

      <AramaKutusu value={arama} onChange={v => { setArama(v); setSayfa(1) }} placeholder="Ad, sicil, unvan…" />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <SiralanabilirTh aktif={siralama === 'unvan'} yon={yon} onClick={() => siralamaDegistir('unvan')}>
            Unvan
          </SiralanabilirTh>
          <Th>Oran</Th>
          <SiralanabilirTh hiza="right" aktif={siralama === 'toplam'} yon={yon} onClick={() => siralamaDegistir('toplam')}>
            Kesinti
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={7}
              metin="Henüz bordro oluşturulmadı."
              dugme={<YeniKayitDugmesi etiket="Bordro Oluştur" href="/kesintiler/ayliktan-kesme/yeni" yeniSekme />}
            />
          ) : (
            sayfaSatirlari.map((k, idx) => {
              const refId = String(k.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              return (
                <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    <span className="font-medium">{k.ad_soyad}</span>
                    <span className="text-slate-500 font-mono text-xs ml-2">{k.sicil_no}</span>
                    {k.yarim_zamanli ? (
                      <span className="ml-2 text-xs text-amber-800">Yarım zamanlı</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{k.unvan || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{`1/${k.payda}`}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{paraTr(Number(k.toplam))}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{ href: `/kesintiler/ayliktan-kesme/${k.id}/duzenle`, title: 'Düzenle' }}
                    detay={{ href: `/kesintiler/ayliktan-kesme/${k.id}`, title: 'Detay' }}
                    ek={
                      <IndirLink
                        href={`/api/kesintiler/ayliktan-kesme/pdf?id=${k.id}${pdfImzaSorgu(duzenleyen, gorevli)}`}
                        title="PDF İndir"
                      />
                    }
                    sil={
                      canDelete && onSil
                        ? {
                            onClick: () => {
                              setSilHata(null)
                              setSilId(k.id)
                            },
                            disabled: isPending,
                            title: 'Sil',
                          }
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
            aciklama="Bu bordro kaydı silinecek. Onaylıyor musunuz?"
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
        baslik="Aylıktan Kesme Bordrosu Geçmişi"
        diffSatirlari={ayliktanKesmeAuditDiffSatirlari}
        degerGoster={ayliktanKesmeAuditDegerGoster}
      />
    </div>
  )
}