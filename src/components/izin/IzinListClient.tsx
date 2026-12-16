'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import type { Tables } from '@/types/database'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  FiltrelenebilirTh,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { izinAuditDegerGoster, izinAuditDiffSatirlari } from '@/lib/izin-audit'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type IzinHareketi = Tables<'izin_hareketleri'>

interface Personel { sicil_no: string; ad_soyad: string }

interface Props {
  hareketler: IzinHareketi[]
  secilenYil: number
  yillar: number[]
  personeller: Personel[]
  izinTurleri: string[]
  hakMap: Record<string, number>
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

const DURUM_RENK: Record<string, string> = {
  'Onaylandı':    'bg-green-100 text-green-700',
  'Taslak':       'bg-slate-100 text-slate-600',
  'Değiştirildi': 'bg-amber-100 text-amber-700',
  'İptal Edildi': 'bg-red-100   text-red-600',
}

type SiralamaAnahtar = 'sira_no' | 'ad_soyad' | 'tur' | 'ayrilis' | 'gun'

function tarihFormatla(t: string | null) {
  if (!t) return '—'
  const iso = String(t).slice(0, 10)
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) return `${m[3]}.${m[2]}.${m[1]}`
  return new Date(t).toLocaleDateString('tr-TR')
}

function siraDegeri(siraNo: string | null): number {
  const trimmed = (siraNo ?? '').trim()
  if (!/^\d+$/.test(trimmed)) return -1
  return Number.parseInt(trimmed, 10)
}

export default function IzinListClient({
  hareketler, secilenYil, yillar, personeller, izinTurleri,
  auditLoglarByRefId = {},
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('izin', router)

  const [arama, setArama] = useState('')
  const [durumFiltre, setDurumFiltre] = useState<string[]>([])
  const [turFiltre, setTurFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('sira_no')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  const modalAcik = gecmisRefId != null
  useListeOtomatikYenile(router, { duraklat: modalAcik })

  const adMap = useMemo(() => {
    const m: Record<string, string> = {}
    personeller.forEach(p => { m[p.sicil_no] = p.ad_soyad })
    return m
  }, [personeller])

  const durumSecenekleri = useMemo(
    () => ['Taslak', 'Onaylandı', 'Değiştirildi', 'İptal Edildi'],
    [],
  )

  const turSecenekleri = useMemo(() => {
    const s = new Set(izinTurleri)
    hareketler.forEach(h => { if (h.tur) s.add(h.tur) })
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'tr'))
  }, [hareketler, izinTurleri])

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
    let list = [...hareketler]
    if (durumFiltre.length) list = list.filter(h => durumFiltre.includes(h.durum))
    if (turFiltre.length) list = list.filter(h => turFiltre.includes(h.tur))
    if (q) {
      list = list.filter(h =>
        h.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (adMap[h.sicil_no] ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        h.tur.toLocaleLowerCase('tr-TR').includes(q) ||
        (h.sira_no ?? '').includes(q)
      )
    }
    return list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'sira_no') {
        const sa = siraDegeri(a.sira_no)
        const sb = siraDegeri(b.sira_no)
        cmp = sa !== sb ? sa - sb : a.id - b.id
      } else if (siralama === 'ad_soyad') {
        cmp = (adMap[a.sicil_no] ?? a.sicil_no).localeCompare(adMap[b.sicil_no] ?? b.sicil_no, 'tr')
      } else if (siralama === 'tur') {
        cmp = a.tur.localeCompare(b.tur, 'tr')
      } else if (siralama === 'ayrilis') {
        cmp = String(a.ayrilis ?? '').localeCompare(String(b.ayrilis ?? ''))
      } else if (siralama === 'gun') {
        cmp = a.gun - b.gun
      }
      return yon === 'asc' ? cmp : -cmp
    })
  }, [hareketler, durumFiltre, turFiltre, arama, adMap, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const src =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { source?: string; type?: string }).source
          : null
      const tip =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { type?: string }).type
          : null
      const ok =
        e.data === 'refresh' ||
        (tip === 'refresh' && (src === 'intrada-izin' || src === 'intrada-izin-yeni'))
      if (ok) router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const istatistik = useMemo(() => ({
    toplam:     hareketler.length,
    taslak:     hareketler.filter(h => h.durum === 'Taslak').length,
    onayli:     hareketler.filter(h => h.durum === 'Onaylandı').length,
    toplamGun:  hareketler.filter(h => h.durum === 'Onaylandı').reduce((s, h) => s + h.gun, 0),
  }), [hareketler])

  function excelIndir() {
    listeCsvIndir(
      `izin-hareketleri-${secilenYil}`,
      ['Sıra No', 'İşlem Yapan', 'Sicil', 'Ad Soyad', 'Vekalet', 'Tür', 'Ayrılış', 'Başlama', 'Gün', 'Durum'],
      filtreli.map(h => [
        h.sira_no ? `${h.yil}/${h.sira_no}` : '',
        h.islem_yapan ?? '',
        h.sicil_no,
        adMap[h.sicil_no] ?? h.sicil_no,
        h.vekalet ?? '',
        h.tur,
        tarihFormatla(h.ayrilis),
        tarihFormatla(h.baslama),
        String(h.gun),
        h.durum,
      ]),
    )
  }

  const yeniHref = `/izin/yeni?yil=${secilenYil}`

  return (
    <div>
      <SayfaBasligi baslik="İzin Hareketleri" aciklama={`${secilenYil} yılı izin kayıtları`}>
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni İzin" href={yeniHref} yeniSekme />
      </SayfaBasligi>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-600">
          Yıl
          <select
            value={secilenYil}
            onChange={e => router.push(`/izin?yil=${e.target.value}`)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
          >
            {yillar.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { etiket: 'Toplam Kayıt',  deger: istatistik.toplam,    renk: 'bg-slate-50 border-slate-200' },
          { etiket: 'Onaylanan',     deger: istatistik.onayli,    renk: 'bg-green-50 border-green-200' },
          { etiket: 'Taslak',        deger: istatistik.taslak,    renk: 'bg-slate-50 border-slate-200' },
          { etiket: 'Onaylı Gün ∑',  deger: istatistik.toplamGun, renk: 'bg-blue-50 border-blue-200'  },
        ].map(k => (
          <div key={k.etiket} className={`rounded-xl border p-4 ${k.renk}`}>
            <p className="text-2xl font-bold text-slate-800">{k.deger}</p>
            <p className="text-xs text-slate-500 mt-0.5">{k.etiket}</p>
          </div>
        ))}
      </div>

      <AramaKutusu
        value={arama}
        onChange={v => { setArama(v); setSayfa(1) }}
        placeholder="İsim, sicil, tür, sıra no…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th className="w-24">Kayıt Sıra</Th>
          <Th className="w-24">İşlem Yapan</Th>
          <Th className="w-20">Sicil</Th>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Adı Soyadı
          </SiralanabilirTh>
          <Th>Vekalet</Th>
          <FiltrelenebilirTh
            secenekler={turSecenekleri}
            secili={turFiltre}
            onChange={v => { setTurFiltre(v); setSayfa(1) }}
            sirala={{ aktif: siralama === 'tur', yon, onClick: () => siralamaDegistir('tur') }}
          >
            Tür
          </FiltrelenebilirTh>
          <SiralanabilirTh hiza="center" className="w-28" aktif={siralama === 'ayrilis'} yon={yon} onClick={() => siralamaDegistir('ayrilis')}>
            Ayrılış
          </SiralanabilirTh>
          <Th hiza="center" className="w-28">Başlama</Th>
          <SiralanabilirTh hiza="center" className="w-14" aktif={siralama === 'gun'} yon={yon} onClick={() => siralamaDegistir('gun')}>
            Gün
          </SiralanabilirTh>
          <FiltrelenebilirTh
            hiza="center"
            className="w-28"
            secenekler={durumSecenekleri}
            secili={durumFiltre}
            onChange={v => { setDurumFiltre(v); setSayfa(1) }}
          >
            Durum
          </FiltrelenebilirTh>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={12}
              metin={arama || durumFiltre.length || turFiltre.length ? 'Arama veya filtreyle eşleşen kayıt yok.' : 'Bu yıla ait izin kaydı yok.'}
              dugme={<YeniKayitDugmesi etiket="Yeni İzin" href={yeniHref} yeniSekme />}
            />
          ) : (
            sayfaSatirlari.map((h, i) => {
              const refId = String(h.id)
              const auditSayi = (auditLoglarByRefId[refId] ?? []).length
              return (
                <tr key={h.id} className="hover:bg-slate-50 transition-colors text-xs">
                  <td className="px-4 py-3 text-center text-slate-400 tabular-nums">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {h.sira_no ? `${h.yil}/${h.sira_no}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{h.islem_yapan ?? '—'}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{h.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{adMap[h.sicil_no] ?? h.sicil_no}</td>
                  <td className="px-4 py-3 text-slate-500">{h.vekalet ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{h.tur}</td>
                  <td className="px-4 py-3 text-center text-slate-600 tabular-nums">{tarihFormatla(h.ayrilis)}</td>
                  <td className="px-4 py-3 text-center text-slate-600 tabular-nums">{tarihFormatla(h.baslama)}</td>
                  <td className="px-4 py-3 text-center font-bold text-slate-700">{h.gun}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${DURUM_RENK[h.durum] ?? ''}`}>
                      {h.durum}
                    </span>
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: auditSayi,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İzin hareketi geçmişi',
                    }}
                    detay={{
                      href: `/izin/${h.id}?yil=${secilenYil}`,
                      title: 'Detay',
                      yeniSekme: false,
                    }}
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="İzin Hareketi Geçmişi"
        diffSatirlari={izinAuditDiffSatirlari}
        degerGoster={izinAuditDegerGoster}
      />
    </div>
  )
}