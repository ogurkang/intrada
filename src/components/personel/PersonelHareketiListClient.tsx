'use client'

import { useState, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { trNormalize } from '@/lib/turkce-search'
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
  YazdirDugmesi,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

interface HareketSatir {
  rowKey: string
  sicil_no: string
  ad_soyad: string
  hareket_tipi: string | null
  kadro_id: number | null
  kadro_rol: 'asil' | 'vekil' | 'yok'
  yururluk_tarihi: string | null
  ise_baslama_tarihi: string | null
  ayrilis_tarihi: string | null
  yeni_gorev_yeri: string | null
  yeni_unvan: string | null
  eski_gorev_yeri: string | null
  eski_unvan: string | null
  aciklama: string | null
  kayit_zamani: string
  hareket_id: number | null
  salt_okunur: boolean
  ph_kadro_id: number | null
  ph_kadro_rol: 'asil' | 'vekil' | null
  islem_no: string
}

interface Props {
  hareketler: HareketSatir[]
  hareketTipleri: string[]
}

type SiralamaAnahtar = 'islem_no' | 'sicil_no' | 'ad_soyad' | 'yururluk'

function tarih(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

function yururlukSiralaDegeri(t: string | null): string {
  return t?.slice(0, 10) ?? ''
}

const HAREKET_RENK: Record<string, string> = {
  Atama: 'bg-indigo-100 text-indigo-700',
  'Naklen Atama': 'bg-blue-100 text-blue-700',
  İstifa: 'bg-red-100 text-red-700',
  Emeklilik: 'bg-orange-100 text-orange-700',
  Görevlendirme: 'bg-teal-100 text-teal-700',
  Vekâlet: 'bg-purple-100 text-purple-700',
  Ayrılış: 'bg-rose-100 text-rose-700',
}

export default function PersonelHareketiListClient({ hareketler, hareketTipleri }: Props) {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [tipFiltre, setTipFiltre] = useState<string[]>([])
  const [yilFiltre, setYilFiltre] = useState<string[]>([])
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('yururluk')
  const [yon, setYon] = useState<SiralamaYon>('desc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null })

  const yillar = useMemo(() => {
    const s = new Set(hareketler.map(h => h.yururluk_tarihi?.substring(0, 4) ?? '—'))
    return [...s].sort((a, b) => b.localeCompare(a, 'tr'))
  }, [hareketler])

  const tipSecenekleri = useMemo(() => {
    const s = new Set(hareketTipleri)
    for (const h of hareketler) {
      if (h.hareket_tipi) s.add(h.hareket_tipi)
    }
    return [...s].sort((a, b) => a.localeCompare(b, 'tr'))
  }, [hareketler, hareketTipleri])

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const ok =
        typeof e.data === 'object' &&
        e.data != null &&
        (e.data as { source?: string; type?: string }).source === 'intrada-personel-hareketleri' &&
        (e.data as { type?: string }).type === 'refresh'
      if (ok) router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  function detayHref(h: HareketSatir): string {
    if (h.hareket_id && h.hareket_id > 0) {
      const kadroQ =
        h.ph_kadro_id && h.ph_kadro_id > 0
          ? `kadro_id=${h.ph_kadro_id}&rol=${encodeURIComponent(h.ph_kadro_rol ?? '')}&`
          : ''
      return `/personel-hareketleri/${h.hareket_id}/goruntule?${kadroQ}popup=1`
    }
    const q =
      h.kadro_id && h.kadro_id > 0 ? `?kadro_id=${h.kadro_id}&rol=${h.kadro_rol}&popup=1` : '?popup=1'
    return `/personel-hareketleri/${h.sicil_no}/goruntule${q}`
  }

  function gecmisAcYeniSekme(h: HareketSatir) {
    const href = `/personel/${encodeURIComponent(h.sicil_no)}?sekme=gecmis`
    const w = window.open(href, '_blank')
    if (!w) router.push(href)
  }

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon(anahtar === 'yururluk' ? 'desc' : 'asc')
    }
    setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    const list = hareketler.filter(h => {
      const tip = h.hareket_tipi?.trim() || '—'
      const yil = h.yururluk_tarihi?.substring(0, 4) ?? '—'
      if (tipFiltre.length && !tipFiltre.includes(tip)) return false
      if (yilFiltre.length && !yilFiltre.includes(yil)) return false
      if (
        q &&
        !(
          trNormalize(h.ad_soyad).includes(q) ||
          trNormalize(h.sicil_no).includes(q) ||
          trNormalize(h.yeni_gorev_yeri).includes(q) ||
          trNormalize(h.islem_no).includes(q)
        )
      ) {
        return false
      }
      return true
    })
    return [...list].sort((a, b) => {
      let cmp = 0
      if (siralama === 'islem_no') cmp = a.islem_no.localeCompare(b.islem_no, 'tr', { numeric: true })
      else if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'yururluk') {
        cmp = yururlukSiralaDegeri(a.yururluk_tarihi).localeCompare(yururlukSiralaDegeri(b.yururluk_tarihi), 'tr')
      } else cmp = a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [hareketler, arama, tipFiltre, yilFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    listeCsvIndir(
      'personel-hareketleri',
      ['İşlem No', 'Sicil', 'Ad Soyad', 'Hareket Tipi', 'Yürürlük', 'Yeni Yer', 'Yeni Unvan'],
      filtreli.map(h => [
        h.islem_no,
        h.sicil_no,
        h.ad_soyad,
        h.hareket_tipi ?? '',
        tarih(h.yururluk_tarihi),
        h.yeni_gorev_yeri ?? '',
        h.yeni_unvan ?? '',
      ]),
    )
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Personel Hareketleri"
        aciklama={
          filtreli.length !== hareketler.length
            ? `Toplam ${hareketler.length} kayıt · ${filtreli.length} sonuç`
            : `Toplam ${hareketler.length} kayıt`
        }
      >
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YazdirDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Ekle" href="/personel-hareketleri/ekle?popup=1" yeniSekme />
      </SayfaBasligi>

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Ad, sicil, işlem no veya yer ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            hiza="center"
            className="w-24"
            aktif={siralama === 'islem_no'}
            yon={yon}
            onClick={() => siralamaDegistir('islem_no')}
          >
            İşlem No
          </SiralanabilirTh>
          <SiralanabilirTh
            className="w-24"
            aktif={siralama === 'sicil_no'}
            yon={yon}
            onClick={() => siralamaDegistir('sicil_no')}
          >
            Sicil
          </SiralanabilirTh>
          <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
            Ad Soyad
          </SiralanabilirTh>
          <FiltrelenebilirTh
            className="w-36"
            secenekler={tipSecenekleri}
            secili={tipFiltre}
            onChange={v => {
              setTipFiltre(v)
              setSayfa(1)
            }}
          >
            Hareket Tipi
          </FiltrelenebilirTh>
          <FiltrelenebilirTh
            hiza="center"
            className="w-28"
            secenekler={yillar}
            secili={yilFiltre}
            onChange={v => {
              setYilFiltre(v)
              setSayfa(1)
            }}
            sirala={{
              aktif: siralama === 'yururluk',
              yon,
              onClick: () => siralamaDegistir('yururluk'),
            }}
          >
            Yürürlük Tarihi
          </FiltrelenebilirTh>
          <Th>Yeni Yer / Unvan</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {filtreli.length === 0 ? (
            <BosListeCta colSpan={9} metin="Kayıt bulunamadı." />
          ) : (
            sayfaSatirlari.map((h, idx) => (
              <tr key={h.rowKey} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">
                  {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                </td>
                <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">{h.islem_no}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{h.sicil_no}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{h.ad_soyad}</td>
                <td className="px-4 py-3">
                  {h.hareket_tipi ? (
                    <>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${HAREKET_RENK[h.hareket_tipi] ?? 'bg-slate-100 text-slate-600'}`}
                      >
                        {h.hareket_tipi}
                      </span>
                      {h.salt_okunur ? (
                        <span className="inline-flex ml-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700">
                          Salt Okunur
                        </span>
                      ) : null}
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-center text-xs tabular-nums text-slate-500">
                  {tarih(h.yururluk_tarihi)}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {h.yeni_gorev_yeri ? <span className="font-medium">{h.yeni_gorev_yeri}</span> : ''}
                  {h.yeni_unvan ? <span className="ml-1 text-slate-400">/ {h.yeni_unvan}</span> : ''}
                </td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: 0,
                    onClick: () => setGecmisRefId(h.rowKey),
                    title: 'Hareket kaydı geçmişi',
                  }}
                  detay={{ href: detayHref(h), title: 'Detayı görüntüle', yeniSekme: true }}
                  ek={
                    <button
                      type="button"
                      title="Personel kartı — Geçmiş sekmesi"
                      onClick={() => gecmisAcYeniSekme(h)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l3.5 2" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 9.5A9 9 0 113 12m.5-2.5L1.75 7.25M3.5 9.5L6 8.75" />
                      </svg>
                    </button>
                  }
                />
              </tr>
            ))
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={[]}
        baslik="Personel Hareketi Geçmişi"
        diffSatirlari={() => []}
        degerGoster={(_alan, deger) => String(deger ?? '—')}
      />
    </div>
  )
}