'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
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
  SekmeCubugu,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { personelDetayHref } from '@/lib/personel-link'
import { trNormalize } from '@/lib/turkce-search'
import {
  askerlikAuditDegerGoster,
  askerlikAuditDiffSatirlari,
  askerlikListeOzet,
  askerlikSecenekleriCinsiyet,
  askerlikSuresiMetni,
  askerlikTarihGoster,
} from '@/lib/askerlik-suresi'
import type { AskerlikSureSatir } from '@/lib/askerlik-sureleri-data'
import type { AskerlikSureKayit } from '@/app/(dashboard)/personel/askerlik-sureleri/actions'
import type { Tables } from '@/types/database'

type FormDeger = {
  askerlik_durumu: string
  askerlik_baslama_tarihi: string
  askerlik_terhis_tarihi: string
}

interface Props {
  data: AskerlikSureSatir[]
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  onSatirKaydet: (sicil_no: string, fd: FormData) => Promise<{ hata?: string }>
  onTopluKaydet: (satirlar: AskerlikSureKayit[]) => Promise<{ hata?: string; kaydedilen?: number }>
}

/** Doğum tarihi / kişisel düzenleme ile aynı uncontrolled type="date" sınıfları */
const tarihInputCls =
  'w-full min-w-[12rem] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-50'

function toForm(p: AskerlikSureSatir): FormDeger {
  return {
    askerlik_durumu: p.askerlik_durumu ?? '',
    askerlik_baslama_tarihi: (p.askerlik_baslama_tarihi ?? '').toString().slice(0, 10),
    askerlik_terhis_tarihi: (p.askerlik_terhis_tarihi ?? '').toString().slice(0, 10),
  }
}

/** Toplu kayıtta yalnızca tamamlanmış satırlar yazılır. */
function kayitTamamMi(v: FormDeger): boolean {
  const durum = v.askerlik_durumu.trim()
  if (!durum || durum === '—') return false
  if (askerlikTarihGoster(durum)) {
    const bas = v.askerlik_baslama_tarihi.trim().slice(0, 10)
    const ter = v.askerlik_terhis_tarihi.trim().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bas) || !/^\d{4}-\d{2}-\d{2}$/.test(ter)) return false
    if (ter < bas) return false
  }
  return true
}

/** Modül düzeyinde: her render’da yeniden tanımlanınca imleç/focus kayboluyordu. */
function AskerlikAlanlar({
  p,
  v,
  disabled,
  onPatch,
}: {
  p: AskerlikSureSatir
  v: FormDeger
  disabled?: boolean
  onPatch: (patch: Partial<FormDeger>) => void
}) {
  const secenekler = askerlikSecenekleriCinsiyet(p.cinsiyet)
  const tarihAcik = askerlikTarihGoster(v.askerlik_durumu)
  const sure = tarihAcik ? askerlikSuresiMetni(v.askerlik_baslama_tarihi, v.askerlik_terhis_tarihi) : ''

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-xs text-slate-600">
        Durum
        <select
          value={v.askerlik_durumu}
          disabled={disabled}
          onChange={e => {
            const d = e.target.value
            const patch: Partial<FormDeger> = { askerlik_durumu: d }
            if (!askerlikTarihGoster(d)) {
              patch.askerlik_baslama_tarihi = ''
              patch.askerlik_terhis_tarihi = ''
            }
            onPatch(patch)
          }}
          className="mt-1 block min-w-[16rem] max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:bg-slate-50"
        >
          <option value="">Seçiniz</option>
          {secenekler.map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      </label>
      {tarihAcik && (
        <>
          <label className="text-xs text-slate-600 min-w-[12rem]">
            Başlama Tarihi
            <input
              type="date"
              value={v.askerlik_baslama_tarihi || ''}
              disabled={disabled}
              onChange={e => onPatch({ askerlik_baslama_tarihi: e.target.value })}
              className={`mt-1 ${tarihInputCls}`}
            />
          </label>
          <label className="text-xs text-slate-600 min-w-[12rem]">
            Terhis Tarihi
            <input
              type="date"
              value={v.askerlik_terhis_tarihi || ''}
              disabled={disabled}
              onChange={e => onPatch({ askerlik_terhis_tarihi: e.target.value })}
              className={`mt-1 ${tarihInputCls}`}
            />
          </label>
          <span className="text-xs text-slate-500 pb-2.5">{sure || '—'}</span>
        </>
      )}
    </div>
  )
}

export default function AskerlikSureleriClient({
  data,
  auditLoglarByRefId = {},
  onSatirKaydet,
  onTopluKaydet,
}: Props) {
  const router = useRouter()
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [arama, setArama] = useState('')
  const [duzenlenenSicil, setDuzenlenenSicil] = useState<string | null>(null)
  const [inline, setInline] = useState<Record<string, FormDeger>>({})
  const [toplu, setToplu] = useState<Record<string, FormDeger>>({})
  const [hata, setHata] = useState<string | null>(null)
  const [topluHata, setTopluHata] = useState<string | null>(null)
  const [topluBasari, setTopluBasari] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [siralama, setSiralama] = useState<'ad_soyad' | 'sicil_no'>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const gecmisLoglar = gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []

  useListeOtomatikYenile(router, { duraklat: duzenlenenSicil != null })

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return data
    return data.filter(
      p =>
        trNormalize(p.ad_soyad).includes(q) ||
        trNormalize(p.sicil_no).includes(q) ||
        String(p.tckn ?? '').includes(q),
    )
  }, [data, arama])

  const sirali = useMemo(() => {
    const list = [...filtreli]
    list.sort((a, b) => {
      const cmp =
        siralama === 'sicil_no'
          ? a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
          : a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [filtreli, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(sirali.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = sekme === 'liste' ? sirali.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu) : sirali

  function siralamaDegistir(anahtar: 'ad_soyad' | 'sicil_no') {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    setSayfa(1)
  }

  function excelIndir() {
    listeCsvIndir(
      'askerlik-sureleri',
      ['Sicil', 'Ad Soyad', 'TCKN', 'Askerlik', 'Başlama', 'Terhis'],
      sirali.map(p => [
        p.sicil_no,
        p.ad_soyad,
        String(p.tckn ?? ''),
        p.askerlik_durumu ?? '',
        (p.askerlik_baslama_tarihi ?? '').toString().slice(0, 10),
        (p.askerlik_terhis_tarihi ?? '').toString().slice(0, 10),
      ]),
    )
  }

  function deger(p: AskerlikSureSatir, kaynak: 'inline' | 'toplu'): FormDeger {
    const map = kaynak === 'inline' ? inline : toplu
    return map[p.sicil_no] ?? toForm(p)
  }

  function setDeger(sicil: string, kaynak: 'inline' | 'toplu', patch: Partial<FormDeger>) {
    if (kaynak === 'inline') {
      setInline(prev => ({
        ...prev,
        [sicil]: { ...(prev[sicil] ?? toForm(data.find(d => d.sicil_no === sicil)!)), ...patch },
      }))
    } else {
      setToplu(prev => {
        const base = prev[sicil] ?? toForm(data.find(d => d.sicil_no === sicil)!)
        return { ...prev, [sicil]: { ...base, ...patch } }
      })
    }
  }

  function satirKaydet(p: AskerlikSureSatir) {
    const v = deger(p, 'inline')
    setHata(null)
    const fd = new FormData()
    fd.set('askerlik_durumu', v.askerlik_durumu)
    fd.set('askerlik_baslama_tarihi', v.askerlik_baslama_tarihi)
    fd.set('askerlik_terhis_tarihi', v.askerlik_terhis_tarihi)
    startTransition(async () => {
      const res = await onSatirKaydet(p.sicil_no, fd)
      if (res.hata) setHata(res.hata)
      else {
        setDuzenlenenSicil(null)
        setInline(prev => {
          const n = { ...prev }
          delete n[p.sicil_no]
          return n
        })
        router.refresh()
      }
    })
  }

  function topluSatirDegisti(p: AskerlikSureSatir): boolean {
    const v = deger(p, 'toplu')
    const o = toForm(p)
    return (
      v.askerlik_durumu !== o.askerlik_durumu ||
      v.askerlik_baslama_tarihi !== o.askerlik_baslama_tarihi ||
      v.askerlik_terhis_tarihi !== o.askerlik_terhis_tarihi
    )
  }

  function topluKaydet() {
    setTopluHata(null)
    setTopluBasari(null)
    const degisen = data.filter(topluSatirDegisti)
    const tamamlanan = degisen.filter(p => kayitTamamMi(deger(p, 'toplu')))
    const eksikSayisi = degisen.length - tamamlanan.length

    if (!tamamlanan.length) {
      setTopluHata(
        degisen.length
          ? 'Kaydedilecek tamamlanmış satır yok. Durum ve gerekli başlama/terhis tarihi doldurulmuş satırlar kaydedilir; diğerleri olduğu gibi kalır.'
          : 'Değişiklik yok.',
      )
      return
    }

    const satirlar = tamamlanan.map(p => {
      const v = deger(p, 'toplu')
      return {
        sicil_no: p.sicil_no,
        askerlik_durumu: v.askerlik_durumu || null,
        askerlik_baslama_tarihi: v.askerlik_baslama_tarihi || null,
        askerlik_terhis_tarihi: v.askerlik_terhis_tarihi || null,
      }
    })

    startTransition(async () => {
      const res = await onTopluKaydet(satirlar)
      if (res.hata) setTopluHata(res.hata)
      else {
        const kaydedilenSiciller = new Set(satirlar.map(s => s.sicil_no))
        // Yalnızca kaydedilenleri taslaktan düş; diğer satırlardaki girişler kalsın
        setToplu(prev => {
          const next = { ...prev }
          for (const sicil of kaydedilenSiciller) delete next[sicil]
          return next
        })
        let msg = `${res.kaydedilen ?? satirlar.length} kayıt kaydedildi.`
        if (eksikSayisi > 0) {
          msg += ` ${eksikSayisi} satır eksik olduğu için atlandı (girdiğiniz değerler duruyor).`
        }
        setTopluBasari(msg)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-4">
      <SayfaBasligi
        baslik="Askerlik Süreleri"
        aciklama="Askerlik bilgisi eksik aktif memurlar — kaydedilenler listeden düşer; liste bitince menü kaybolur."
      >
        <GeriDugmesi hedef="Çalışanlar" href="/personel" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
      </SayfaBasligi>

      <p className="text-xs text-amber-700 -mt-2">Geçici veri girişi ekranıdır.</p>

      <SekmeCubugu
        sekmeler={[
          { id: 'liste', etiket: 'Kayıt Listesi' },
          { id: 'toplu', etiket: 'Toplu Güncelle' },
        ]}
        aktif={sekme}
        onChange={id => {
          setSekme(id as 'liste' | 'toplu')
          if (id === 'liste') {
            setTopluHata(null)
            setTopluBasari(null)
          } else {
            setHata(null)
            setDuzenlenenSicil(null)
          }
        }}
      />

      {sekme === 'liste' ? (
        <>
          <AramaKutusu
            value={arama}
            onChange={v => {
              setArama(v)
              setSayfa(1)
            }}
            placeholder="Ad, sicil veya TCKN ara…"
          />
          {hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}
          <ListeKarti>
            <ListeBaslikSatiri>
              <SiraNoTh />
              <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
                Sicil
              </SiralanabilirTh>
              <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                Adı Soyadı
              </SiralanabilirTh>
              <Th>TC Kimlik No</Th>
              <Th>Askerlik</Th>
              <IslemlerTh />
            </ListeBaslikSatiri>
            <tbody className="divide-y divide-slate-100">
              {sayfaSatirlari.length === 0 ? (
                <BosListeCta colSpan={6} metin="Kayıt yok." />
              ) : (
                sayfaSatirlari.map((p, idx) => {
                  const duz = duzenlenenSicil === p.sicil_no
                  return (
                    <tr key={p.sicil_no} className={duz ? 'bg-blue-50' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-3 text-center text-slate-500 tabular-nums">
                        {(guvenliSayfa - 1) * sayfaBoyutu + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={personelDetayHref(p)}
                          className="font-medium text-slate-800 hover:text-blue-700 hover:underline"
                        >
                          {p.ad_soyad}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {p.tckn != null && p.tckn !== '' ? String(p.tckn) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {duz ? (
                          <AskerlikAlanlar
                            p={p}
                            v={deger(p, 'inline')}
                            onPatch={patch => setDeger(p.sicil_no, 'inline', patch)}
                          />
                        ) : (
                          (() => {
                            const ozet = askerlikListeOzet(
                              p.askerlik_durumu,
                              p.askerlik_baslama_tarihi,
                              p.askerlik_terhis_tarihi,
                            )
                            return (
                              <span className="text-slate-600">
                                {ozet.metin}
                                {ozet.eksik && ozet.metin !== '—' ? (
                                  <span className="text-amber-700 text-xs ml-2">Başlama/Terhis tarihi eksik</span>
                                ) : null}
                              </span>
                            )
                          })()
                        )}
                      </td>
                      {duz ? (
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => satirKaydet(p)}
                              className="text-xs font-medium text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded transition-colors disabled:opacity-50"
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDuzenlenenSicil(null)
                                setInline(prev => {
                                  const n = { ...prev }
                                  delete n[p.sicil_no]
                                  return n
                                })
                              }}
                              className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
                            >
                              İptal
                            </button>
                          </div>
                        </td>
                      ) : (
                        <IslemlerHucresi
                          gecmis={{
                            sayi: (auditLoglarByRefId[p.sicil_no] ?? []).length,
                            onClick: () => setGecmisRefId(p.sicil_no),
                            title: 'İşlem geçmişi',
                          }}
                          duzenle={{
                            onClick: () => {
                              setHata(null)
                              setDuzenlenenSicil(p.sicil_no)
                              setInline(prev => ({ ...prev, [p.sicil_no]: toForm(p) }))
                            },
                            title: 'Düzenle',
                          }}
                        />
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </ListeKarti>
          {sirali.length > 0 ? (
            <Sayfalama
              sayfa={guvenliSayfa}
              toplamSayfa={toplamSayfa}
              sayfaBoyutu={sayfaBoyutu}
              toplamKayit={sirali.length}
              onSayfa={setSayfa}
              onBoyut={n => {
                setSayfaBoyutu(n)
                setSayfa(1)
              }}
            />
          ) : null}
        </>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              Yalnızca tamamladığınız satırlar kaydedilir. Eksik bıraktıklarınız aynı kalır; kaydedilenler listeden düşer.
            </p>
            <button
              type="button"
              disabled={isPending}
              onClick={topluKaydet}
              className="flex items-center justify-center gap-2 bg-green-700 text-white text-sm px-4 py-2 rounded-lg hover:bg-green-800 transition-colors disabled:opacity-50 font-medium"
            >
              Toplu Kaydet
            </button>
          </div>
          {topluHata && <p className="mx-4 mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{topluHata}</p>}
          {topluBasari && <p className="mx-4 mt-3 text-sm text-green-700 bg-green-50 px-3 py-2 rounded-lg">{topluBasari}</p>}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-center px-3 py-2 font-semibold text-slate-600 w-14">Sıra</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Sicil</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Adı Soyadı</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">TC Kimlik No</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-600">Askerlik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((p, idx) => (
                  <tr key={p.sicil_no} className={topluSatirDegisti(p) ? 'bg-blue-50' : 'hover:bg-slate-50'}>
                    <td className="px-3 py-3 text-center text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-3 font-mono text-slate-700">{p.sicil_no}</td>
                    <td className="px-4 py-3 text-slate-800">{p.ad_soyad}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {p.tckn != null && p.tckn !== '' ? String(p.tckn) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <AskerlikAlanlar
                        p={p}
                        v={deger(p, 'toplu')}
                        onPatch={patch => setDeger(p.sicil_no, 'toplu', patch)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglar}
        baslik="Askerlik Değişiklik Geçmişi"
        aciklama="Bu ekrandan veya personel kartından yapılan askerlik alanı değişiklikleri."
        diffSatirlari={askerlikAuditDiffSatirlari}
        degerGoster={askerlikAuditDegerGoster}
      />
    </div>
  )
}
