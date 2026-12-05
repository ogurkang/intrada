'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { dereceYukseltmeSil } from '@/app/(dashboard)/bildirim/derece-yukseltme/actions'
import { isoToGgAaYyyy } from '@/lib/derece-yukseltme-68b'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { Tables } from '@/types/database'

export type DereceYukseltmeListeSatir = {
  id: number
  sicil_no: string
  ad_soyad: string | null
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

function dereceAuditDeger(alan: string, deger: unknown): string {
  if (deger == null || deger === '') return '—'
  return String(deger)
}

type SiralamaAnahtar = 'sicil_no' | 'ad_soyad'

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
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [isPending, startTransition] = useTransition()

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
      return
    }
    setSiralama(anahtar)
    setYon('asc')
  }

  const filtreli = useMemo(() => {
    const s = q.trim().toLocaleLowerCase('tr-TR')
    const list = kayitlar.filter(k => {
      if (!s) return true
      return (
        k.sicil_no.includes(s) ||
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(s) ||
        k.hedef_etiket.toLocaleLowerCase('tr-TR').includes(s)
      )
    })
    return [...list].sort((a, b) => {
      const cmp =
        siralama === 'sicil_no'
          ? a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
          : String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, q, siralama, yon])

  function silOnay() {
    if (!silinecek) return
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
      ['Sicil', 'Ad Soyad', 'Hedef', 'Dönem', 'Hesaplanan süre', 'Şart', 'Güncelleme'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad ?? '',
        k.hedef_etiket,
        String(k.donem_sayisi),
        k.toplam_etiket,
        k.sart_mesaj,
        isoToGgAaYyyy(k.updated_at.slice(0, 10)),
      ]),
    )
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Kadro Derecesine Sayılan Süre (68/B)"
        aciklama="657 sayılı Kanun m.68/B hizmet süresi hesabı"
      >
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Hesaplama" href="/bildirim/derece-yukseltme/yeni" yeniSekme />
      </SayfaBasligi>

      {hata ? <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">{hata}</div> : null}

      <AramaKutusu value={q} onChange={setQ} placeholder="Ad, sicil veya hedef kadro ara…" />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
            Sicil
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <Th>Hedef</Th>
          <Th hiza="center">Dönem</Th>
          <Th>Hesaplanan süre</Th>
          <Th>Şart</Th>
          <Th>Güncelleme</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody>
          {filtreli.length === 0 ? (
            <BosListeCta
              colSpan={9}
              metin="Kayıt yok."
              dugme={
                <YeniKayitDugmesi etiket="Yeni Hesaplama" href="/bildirim/derece-yukseltme/yeni" yeniSekme />
              }
            />
          ) : null}
          {filtreli.map((k, idx) => {
            const refId = String(k.id)
            const auditLoglar = auditLoglarByRefId[refId] ?? []
            return (
              <tr key={k.id} className="border-t border-slate-100 hover:bg-slate-50/80">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{idx + 1}</td>
                <td className="px-4 py-3 font-mono text-xs">{k.sicil_no}</td>
                <td className="px-4 py-3">{k.ad_soyad ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{k.hedef_etiket}</td>
                <td className="px-4 py-3 text-center">{k.donem_sayisi}</td>
                <td className="px-4 py-3">{k.toplam_etiket}</td>
                <td className="px-4 py-3">{k.sart_mesaj}</td>
                <td className="px-4 py-3 text-slate-500">{isoToGgAaYyyy(k.updated_at.slice(0, 10))}</td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: auditLoglar.length,
                    onClick: () => setGecmisRefId(refId),
                    title: 'Hesaplama geçmişi',
                  }}
                  detay={{ href: `/bildirim/derece-yukseltme/${k.id}`, title: 'Görüntüle', yeniSekme: true }}
                  duzenle={{
                    href: `/bildirim/derece-yukseltme/${k.id}/duzenle`,
                    title: 'Düzenle',
                    yeniSekme: true,
                  }}
                  sil={{ onClick: () => setSilinecek(k), disabled: isPending, title: 'Sil' }}
                />
              </tr>
            )
          })}
        </tbody>
      </ListeKarti>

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