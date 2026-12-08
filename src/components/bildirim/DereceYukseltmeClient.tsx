'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AramaKutusu,
  BosListeCta,
  DurumBandi,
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
import { dereceYukseltmeSil } from '@/app/(dashboard)/bildirim/derece-yukseltme/actions'
import { isoToGgAaYyyy } from '@/lib/derece-yukseltme-68b'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type DereceYukseltmeListeSatir = {
  id: number | null
  sicil_no: string
  ad_soyad: string | null
  kidem_yili: number
  hedef_etiket: string
  donem_sayisi: number
  toplam_etiket: string
  sart_mesaj: string
  updated_at: string
}

function dereceAuditDiff(onceki: unknown, sonraki: unknown) {
  const o = (onceki && typeof onceki === 'object' ? onceki : {}) as Record<string, unknown>
  const s = (sonraki && typeof sonraki === 'object' ? sonraki : {}) as Record<string, unknown>
  const alanlar = new Set([...Object.keys(o), ...Object.keys(s)])
  const etiket: Record<string, string> = {
    hedef_kadro: 'Hedef kadro',
    sicil_no: 'Sicil',
  }
  const out: { alan: string; etiket: string; onceki: unknown; sonraki: unknown }[] = []
  for (const alan of alanlar) {
    const eski = o[alan] ?? null
    const yeni = s[alan] ?? null
    if (String(eski) === String(yeni)) continue
    out.push({ alan, etiket: etiket[alan] ?? alan, onceki: eski, sonraki: yeni })
  }
  return out
}

function dereceAuditDeger(_alan: string, deger: unknown): string {
  if (deger == null || deger === '') return '—'
  return String(deger)
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad' | 'kidem_yili' | 'hedef_etiket' | 'donem_sayisi' | 'updated_at'

interface Props {
  kayitlar: DereceYukseltmeListeSatir[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

export default function DereceYukseltmeClient({ kayitlar, auditLoglarByRefId = {} }: Props) {
  const router = useRouter()
  useIntradaTabRefresh('derece-yukseltme', router)
  const [q, setQ] = useState('')
  const [hata, setHata] = useState<string | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<DereceYukseltmeListeSatir | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sartFiltre, setSartFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const sartSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.sart_mesaj?.trim() || '—'))).sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [kayitlar],
  )

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silinecek != null })

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const src =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { source?: string; type?: string }).source
          : null
      if (src?.startsWith('intrada-derece-yukseltme') && (e.data as { type?: string }).type === 'refresh') {
        router.refresh()
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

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
    const s = q.trim().toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      const sart = k.sart_mesaj?.trim() || '—'
      if (sartFiltre.length && !sartFiltre.includes(sart)) return false
      if (!s) return true
      return (
        k.sicil_no.includes(s) ||
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(s) ||
        k.hedef_etiket.toLocaleLowerCase('tr-TR').includes(s)
      )
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'kidem_yili') cmp = a.kidem_yili - b.kidem_yili
      else if (siralama === 'hedef_etiket') cmp = a.hedef_etiket.localeCompare(b.hedef_etiket, 'tr')
      else if (siralama === 'donem_sayisi') cmp = a.donem_sayisi - b.donem_sayisi
      else if (siralama === 'updated_at') cmp = a.updated_at.localeCompare(b.updated_at, 'tr')
      else cmp = String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, q, siralama, yon, sartFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function silOnay() {
    if (!silinecek?.id) return
    const id = silinecek.id
    setHata(null)
    startTransition(async () => {
      const res = await dereceYukseltmeSil(id)
      if (res.hata) setHata(res.hata)
      else {
        setSilinecek(null)
        router.refresh()
      }
    })
  }

  function excelIndir() {
    listeCsvIndir(
      'derece-yukseltme-68b',
      ['Sicil', 'Ad Soyad', 'Kıdem yılı', 'Hedef', 'Dönem', 'Hesaplanan süre', 'Şart', 'Güncelleme'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad ?? '',
        String(k.kidem_yili),
        k.hedef_etiket,
        String(k.donem_sayisi),
        k.toplam_etiket,
        k.sart_mesaj,
        k.updated_at ? isoToGgAaYyyy(k.updated_at.slice(0, 10)) : '',
      ]),
    )
  }

  function duzenleHref(k: DereceYukseltmeListeSatir): string {
    if (k.id != null) return `/bildirim/derece-yukseltme/${k.id}/duzenle`
    return `/bildirim/derece-yukseltme/yeni?sicil=${encodeURIComponent(k.sicil_no)}`
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Kadro Derecesine Sayılan Süre (68/B)"
        aciklama="Aktif memur, terfi kıdem yılı 10 ve altı — sicil sırasıyla. Düzenle ile 68/B süresini girin."
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Hesaplama" href="/bildirim/derece-yukseltme/yeni" yeniSekme />
      </SayfaBasligi>

      {hata ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}

      <AramaKutusu
        value={q}
        onChange={v => {
          setQ(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil veya hedef kadro ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            aktif={siralama === 'kidem_yili'}
            yon={yon}
            onClick={() => siralamaDegistir('kidem_yili')}
          >
            Kıdem yılı
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'hedef_etiket'}
            yon={yon}
            onClick={() => siralamaDegistir('hedef_etiket')}
          >
            Hedef
          </SiralanabilirTh>
          <SiralanabilirTh
            hiza="center"
            aktif={siralama === 'donem_sayisi'}
            yon={yon}
            onClick={() => siralamaDegistir('donem_sayisi')}
          >
            Dönem
          </SiralanabilirTh>
          <Th>Hesaplanan süre</Th>
          <FiltrelenebilirTh
            secenekler={sartSecenekleri}
            secili={sartFiltre}
            onChange={v => {
              setSartFiltre(v)
              setSayfa(1)
            }}
          >
            Şart
          </FiltrelenebilirTh>
          <SiralanabilirTh
            aktif={siralama === 'updated_at'}
            yon={yon}
            onClick={() => siralamaDegistir('updated_at')}
          >
            Güncelleme
          </SiralanabilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody>
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={10}
              metin="Kriterlere uyan aktif memur yok."
              dugme={
                <YeniKayitDugmesi etiket="Yeni Hesaplama" href="/bildirim/derece-yukseltme/yeni" yeniSekme />
              }
            />
          ) : null}
          {sayfaSatirlari.map((k, idx) => {
            const refId = k.id != null ? String(k.id) : null
            const auditLoglar = refId ? auditLoglarByRefId[refId] ?? [] : []
            return (
              <tr key={k.id ?? `sicil-${k.sicil_no}`} className="border-t border-slate-100 hover:bg-slate-50/80">
                <td className="px-4 py-3 text-slate-500 tabular-nums">
                  {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{k.sicil_no}</td>
                <td className="px-4 py-3">{k.ad_soyad ?? '—'}</td>
                <td className="px-4 py-3 text-center tabular-nums">{k.kidem_yili}</td>
                <td className="px-4 py-3 text-slate-600">{k.hedef_etiket}</td>
                <td className="px-4 py-3 text-center">{k.donem_sayisi}</td>
                <td className="px-4 py-3">{k.toplam_etiket}</td>
                <td className="px-4 py-3">{k.sart_mesaj}</td>
                <td className="px-4 py-3 text-slate-500">
                  {k.updated_at ? isoToGgAaYyyy(k.updated_at.slice(0, 10)) : '—'}
                </td>
                <IslemlerHucresi
                  gecmis={
                    refId
                      ? {
                          sayi: auditLoglar.length,
                          onClick: () => setGecmisRefId(refId),
                          title: 'Hesaplama geçmişi',
                        }
                      : undefined
                  }
                  detay={
                    k.id != null
                      ? { href: `/bildirim/derece-yukseltme/${k.id}`, title: 'Görüntüle', yeniSekme: true }
                      : undefined
                  }
                  duzenle={{
                    href: duzenleHref(k),
                    title: 'Düzenle',
                    yeniSekme: true,
                  }}
                  sil={
                    k.id != null
                      ? { onClick: () => setSilinecek(k), disabled: isPending, title: 'Sil' }
                      : undefined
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

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Hesaplamayı Sil" size="sm">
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
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="68/B Hesaplama Geçmişi"
        diffSatirlari={dereceAuditDiff}
        degerGoster={dereceAuditDeger}
      />
    </div>
  )
}
