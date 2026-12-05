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
import { EvrakImzaAlanlari, pdfImzaSorgu } from '@/components/hesaplama/EvrakImzaSecimi'
import type { IkImzaPersonel } from '@/lib/ik-imza-personel'
import {
  emeklilikAuditDegerGoster,
  emeklilikAuditDiffSatirlari,
} from '@/lib/emeklilik-tazminati-hesap'
import { olumAuditDegerGoster, olumAuditDiffSatirlari } from '@/lib/olum-yardimi-hesap'
import {
  emekliIkramiyeAuditDegerGoster,
  emekliIkramiyeAuditDiffSatirlari,
} from '@/lib/emekli-ikramiye-maas-hesap'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type HesaplamaListeSatir = {
  id: number
  ad_soyad: string
  sicil_no: string
  tckn: string | null
  orta: string
  tutar: number
}

type SiralamaAnahtar = 'ad_soyad' | 'orta' | 'tutar'

export default function HesaplamaKayitListe({
  kayitlar,
  baslik,
  aciklama,
  yeniHref,
  yeniEtiket = 'Hesap Oluştur',
  tabloYokMesaj,
  ortaBaslik,
  tutarBaslik,
  bosMetin,
  detayKok,
  pdfKok,
  gecmisBaslik,
  auditLoglarByRefId,
  tur,
  canDelete,
  onSil,
  imzaPersonel = [],
  geriGoster = false,
}: {
  kayitlar: HesaplamaListeSatir[]
  baslik: string
  aciklama: string
  yeniHref: string
  yeniEtiket?: string
  tabloYokMesaj?: string | null
  ortaBaslik: string
  tutarBaslik: string
  bosMetin: string
  detayKok: string
  pdfKok: string
  gecmisBaslik: string
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
  tur: 'emeklilik' | 'olum' | 'ikramiye'
  canDelete?: boolean
  onSil?: (id: number) => Promise<{ hata?: string }>
  imzaPersonel?: IkImzaPersonel[]
  geriGoster?: boolean
}) {
  const [duzenleyen, setDuzenleyen] = useState('')
  const [gorevli, setGorevli] = useState('')
  const diffSatirlari =
    tur === 'emeklilik'
      ? emeklilikAuditDiffSatirlari
      : tur === 'ikramiye'
        ? emekliIkramiyeAuditDiffSatirlari
        : olumAuditDiffSatirlari
  const degerGoster =
    tur === 'emeklilik'
      ? emeklilikAuditDegerGoster
      : tur === 'ikramiye'
        ? emekliIkramiyeAuditDegerGoster
        : olumAuditDegerGoster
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
        k.orta.toLocaleLowerCase('tr-TR').includes(q)
      )
    }
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'ad_soyad') cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      else if (siralama === 'orta') cmp = a.orta.localeCompare(b.orta, 'tr')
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
      baslik.replace(/\s+/g, '-').toLowerCase(),
      ['Ad Soyad', 'Sicil', 'T.C. Kimlik No', ortaBaslik, tutarBaslik],
      filtreli.map(k => [k.ad_soyad, k.sicil_no, k.tckn ?? '', k.orta, paraTr(k.tutar)]),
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
      <SayfaBasligi baslik={baslik} aciklama={aciklama}>
        {geriGoster ? <GeriDugmesi hedef="Hesaplama Yönetimi" href="/hesaplama" /> : null}
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket={yeniEtiket} href={yeniHref} yeniSekme />
      </SayfaBasligi>

      {tabloYokMesaj ? (
        <DurumBandi tur="bilgi">{tabloYokMesaj}</DurumBandi>
      ) : null}

      {silHata ? (
        <DurumBandi tur="hata" onKapat={() => setSilHata(null)}>{silHata}</DurumBandi>
      ) : null}

      <EvrakImzaAlanlari
        personel={imzaPersonel}
        duzenleyen={duzenleyen}
        gorevli={gorevli}
        onDuzenleyen={setDuzenleyen}
        onGorevli={setGorevli}
      />

      <AramaKutusu
        value={arama}
        onChange={v => { setArama(v); setSayfa(1) }}
        placeholder="Ad, sicil, T.C. kimlik veya orta sütun ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>T.C. Kimlik No</Th>
          <SiralanabilirTh aktif={siralama === 'orta'} yon={yon} onClick={() => siralamaDegistir('orta')}>
            {ortaBaslik}
          </SiralanabilirTh>
          <SiralanabilirTh hiza="right" aktif={siralama === 'tutar'} yon={yon} onClick={() => siralamaDegistir('tutar')}>
            {tutarBaslik}
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={6}
              metin={bosMetin}
              dugme={<YeniKayitDugmesi etiket={yeniEtiket} href={yeniHref} yeniSekme />}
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
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{k.tckn || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{k.orta}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-slate-800">{paraTr(k.tutar)}</td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditLoglar.length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={{ href: `${detayKok}/${k.id}/duzenle`, title: 'Düzenle' }}
                    detay={{ href: `${detayKok}/${k.id}`, title: 'Önizleme' }}
                    ek={
                      <IndirLink
                        href={`${pdfKok}?id=${k.id}${pdfImzaSorgu(duzenleyen, gorevli)}`}
                        title="PDF İndir"
                      />
                    }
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
        baslik={gecmisBaslik}
        diffSatirlari={diffSatirlari}
        degerGoster={degerGoster}
      />
    </div>
  )
}