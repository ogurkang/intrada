'use client'

import { useState, useTransition, useMemo, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import BildirimIslemTamamlanamadiModal from '@/components/bildirim/BildirimIslemTamamlanamadiModal'
import { bildirimIslemTamamlanamadiMi } from '@/lib/bildirim-islem-mesaj'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import OgrenimIsaretAciklama from '@/components/bildirim/OgrenimIsaretAciklama'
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
  SekmeCubugu,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { ogrenimAuditDegerGoster, ogrenimAuditDiffSatirlari } from '@/lib/ogrenim-audit'
import { sortBildirimOgrenimList } from '@/lib/ogrenim-sira'
import type { OgrenimTopluSatir } from '@/app/(dashboard)/bildirim/ogrenim/actions'
import type { Tables } from '@/types/database'
import { baslikYazimControlledChange } from '@/lib/tr-baslik-yazim-dom'
import { OGRENIM_YERI_BASLIK, ogrenimYeriGoster } from '@/lib/ogrenim-yeri-goster'

type Ogrenim = Tables<'calisan_ogrenim'> & {
  ad_soyad?: string | null
  tckn?: string | null
  kadro_unvani?: string | null
  gorev_unvani?: string | null
  akademik_birim_adi?: string | null
  yok_universite_adi?: string | null
}

function formatGGAAYYYY(val: string | null | undefined): string {
  if (!val) return '—'
  const d = val.includes('-') ? val : val.split('.').reverse().join('-')
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d)
  if (!m) return val
  const [, y, a, g] = m
  return `${g!.padStart(2, '0')}.${a!.padStart(2, '0')}.${y}`
}

function mezuniyetGoster(row: Ogrenim): string {
  if (row.mezuniyet_tarihi) return formatGGAAYYYY(row.mezuniyet_tarihi)
  if (row.mezuniyet_yili) return `01.01.${row.mezuniyet_yili}`
  return '—'
}

/** type="date" min="1950-01-01" için yyyy-mm-dd (kıdem tarihi gibi). */
function mezuniyetInput(row: Ogrenim): string {
  const raw = String(row.mezuniyet_tarihi ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  if (row.mezuniyet_yili) return `${row.mezuniyet_yili}-01-01`
  return ''
}

function mezuniyetSortKey(row: Ogrenim): string {
  return mezuniyetInput(row)
}

function varsayilanEtiket(row: Ogrenim): string {
  return row.varsayilan ?? row.aktif ? 'Evet' : 'Hayır'
}

type TopluForm = {
  ogrenim_turu: string
  okul_adi: string
  bolum: string
  meslegi: string
  mezuniyet_tarihi: string
  varsayilan: boolean
  kadrosu_ile_ilgili: boolean
  teknik_ogrenim: boolean
}

function topluBaslangic(kayitlar: Ogrenim[]): Record<number, TopluForm> {
  const m: Record<number, TopluForm> = {}
  for (const k of kayitlar) {
    m[k.id] = {
      ogrenim_turu: k.ogrenim_turu ?? '',
      okul_adi: k.okul_adi ?? '',
      bolum: k.bolum ?? '',
      meslegi: k.meslegi ?? '',
      mezuniyet_tarihi: mezuniyetInput(k),
      varsayilan: !!(k.varsayilan ?? k.aktif),
      kadrosu_ile_ilgili: !!k.kadrosu_ile_ilgili,
      teknik_ogrenim: !!k.teknik_ogrenim,
    }
  }
  return m
}

interface Props {
  kayitlar: Ogrenim[]
  ogrenimTurleri: { id: number; isim: string }[]
  onSil: (id: number) => Promise<{ hata?: string }>
  onTopluKaydet?: (satirlar: OgrenimTopluSatir[]) => Promise<{ hata?: string; kaydedilen?: number }>
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
}

export default function OgrenimClient({
  kayitlar,
  ogrenimTurleri,
  onSil,
  onTopluKaydet,
  auditLoglarByRefId = {},
}: Props) {
  const router = useRouter()
  useIntradaTabRefresh('ogrenim', router)

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const src =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { source?: string; type?: string }).source
          : null
      const typ =
        typeof e.data === 'object' && e.data != null
          ? (e.data as { source?: string; type?: string }).type
          : null
      const ok =
        e.data === 'refresh' ||
        (typ === 'refresh' &&
          (src === 'intrada-ogrenim-yeni' || src === 'intrada-ogrenim-duzenle'))
      if (ok) router.refresh()
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [router])

  const [arama, setArama] = useState('')
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [topluMesaj, setTopluMesaj] = useState<string | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<Ogrenim | null>(null)
  const [islemTamamlanamadiAcik, setIslemTamamlanamadiAcik] = useState(false)
  const [siralama, setSiralama] = useState<'sicil_no' | 'ad_soyad' | 'mezuniyet'>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [ogrenimTuruFiltre, setOgrenimTuruFiltre] = useState<string[]>([])
  const [varsayilanFiltre, setVarsayilanFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()
  const [toplu, setToplu] = useState(() => topluBaslangic(kayitlar))

  const ogrenimTuruSecenekleri = useMemo(
    () =>
      Array.from(new Set(kayitlar.map(k => k.ogrenim_turu?.trim() || '—'))).sort((a, b) =>
        a.localeCompare(b, 'tr'),
      ),
    [kayitlar],
  )

  const varsayilanSecenekleri = useMemo(() => ['Evet', 'Hayır'], [])

  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null || silinecek != null })

  useEffect(() => {
    setToplu(topluBaslangic(kayitlar))
  }, [kayitlar])

  const siralamaDegistir = (anahtar: 'sicil_no' | 'ad_soyad' | 'mezuniyet') => {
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
    const q = arama.toLocaleLowerCase('tr-TR')
    const filtered = kayitlar.filter(k => {
      const tur = k.ogrenim_turu?.trim() || '—'
      if (ogrenimTuruFiltre.length && !ogrenimTuruFiltre.includes(tur)) return false
      if (varsayilanFiltre.length && !varsayilanFiltre.includes(varsayilanEtiket(k))) return false
      if (!q) return true
      return (
        (k.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.tckn ?? '').includes(q) ||
        (k.kadro_unvani ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.gorev_unvani ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        k.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        (k.ogrenim_turu ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.okul_adi ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        (k.meslegi ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
    const sorted = sortBildirimOgrenimList(filtered)
    return [...sorted].sort((a, b) => {
      let cmp = 0
      if (siralama === 'sicil_no') cmp = a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
      else if (siralama === 'mezuniyet') {
        cmp = mezuniyetSortKey(a).localeCompare(mezuniyetSortKey(b), 'tr')
      } else cmp = String(a.ad_soyad ?? '').localeCompare(String(b.ad_soyad ?? ''), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [kayitlar, arama, siralama, yon, ogrenimTuruFiltre, varsayilanFiltre])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function silOnay() {
    if (!silinecek) return
    const id = silinecek.id
    startTransition(async () => {
      const res = await onSil(id)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) alert(res.hata)
      else setSilinecek(null)
    })
  }

  function excelIndir() {
    listeCsvIndir(
      'ogrenim-bildirimi',
      ['Sicil No', 'Ad Soyad', 'Öğrenim Türü', 'Okul', 'Meslek'],
      filtreli.map(k => [
        k.sicil_no,
        k.ad_soyad ?? '',
        k.ogrenim_turu ?? '',
        k.okul_adi ?? '',
        k.meslegi ?? '',
      ]),
    )
  }

  function handleTopluKaydet() {
    if (!onTopluKaydet) return
    const degisen: OgrenimTopluSatir[] = []
    for (const k of kayitlar) {
      const t = toplu[k.id]
      if (!t) continue
      const ayni =
        (t.ogrenim_turu || '') === (k.ogrenim_turu ?? '') &&
        (t.okul_adi || '') === (k.okul_adi ?? '') &&
        (t.bolum || '') === (k.bolum ?? '') &&
        (t.meslegi || '') === (k.meslegi ?? '') &&
        t.mezuniyet_tarihi === mezuniyetInput(k) &&
        t.varsayilan === !!(k.varsayilan ?? k.aktif) &&
        t.kadrosu_ile_ilgili === !!k.kadrosu_ile_ilgili &&
        t.teknik_ogrenim === !!k.teknik_ogrenim
      if (ayni) continue
      degisen.push({
        id: k.id,
        ogrenim_turu: t.ogrenim_turu || null,
        okul_adi: t.okul_adi || null,
        bolum: t.bolum || null,
        meslegi: t.meslegi || null,
        mezuniyet_tarihi: t.mezuniyet_tarihi || null,
        varsayilan: t.varsayilan,
        kadrosu_ile_ilgili: t.kadrosu_ile_ilgili,
        teknik_ogrenim: t.teknik_ogrenim,
      })
    }
    if (!degisen.length) {
      setTopluMesaj('Değişiklik yapılmadı.')
      return
    }
    setTopluMesaj(null)
    startTransition(async () => {
      const res = await onTopluKaydet(degisen)
      if (bildirimIslemTamamlanamadiMi(res)) setIslemTamamlanamadiAcik(true)
      else if (res.hata) setTopluMesaj(res.hata)
      else {
        setTopluMesaj(`${res.kaydedilen ?? degisen.length} kayıt güncellendi.`)
        router.refresh()
      }
    })
  }

  const listeColSpan = sekme === 'liste' ? 13 : 12

  return (
    <>
    <div>
      <SayfaBasligi baslik="Öğrenim Bildirimi" aciklama="Personel öğrenim ve diploma kayıtları">
        <GeriDugmesi hedef="Bildirim Modülü" href="/bildirim" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        <YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/ogrenim/yeni" yeniSekme />
      </SayfaBasligi>

      <SekmeCubugu
        sekmeler={[
          { id: 'liste', etiket: 'Kayıt Listesi' },
          { id: 'toplu', etiket: 'Toplu Güncelle' },
        ]}
        aktif={sekme}
        onChange={id => setSekme(id as 'liste' | 'toplu')}
      />

      {sekme === 'liste' ? (
        <AramaKutusu
          value={arama}
          onChange={v => {
            setArama(v)
            setSayfa(1)
          }}
          placeholder="Ad, sicil, ünvan, öğrenim türü, okul veya meslek ara…"
        />
      ) : null}

      {sekme === 'toplu' && (
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-slate-600">Değişen satırlar kaydedilir.</p>
          <button
            type="button"
            onClick={handleTopluKaydet}
            disabled={isPending || !onTopluKaydet}
            className="bg-green-700 text-white text-sm px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {isPending ? 'Kaydediliyor…' : 'Toplu Kaydet'}
          </button>
        </div>
      )}
      {topluMesaj ? (
        <div className="mb-4">
          <DurumBandi tur="bilgi" onKapat={() => setTopluMesaj(null)}>
            {topluMesaj}
          </DurumBandi>
        </div>
      ) : null}

      <div className="overflow-x-auto">
      <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <SiralanabilirTh
              className="w-32"
              aktif={siralama === 'sicil_no'}
              yon={yon}
              onClick={() => siralamaDegistir('sicil_no')}
            >
              Sicil No
            </SiralanabilirTh>
            <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
              Ad Soyad
            </SiralanabilirTh>
            <Th className="min-w-[8rem]">Kadro Ünvanı</Th>
            <Th className="min-w-[8rem]">Görev Ünvanı</Th>
            <FiltrelenebilirTh
              className="w-36"
              secenekler={ogrenimTuruSecenekleri}
              secili={ogrenimTuruFiltre}
              onChange={v => {
                setOgrenimTuruFiltre(v)
                setSayfa(1)
              }}
            >
              Öğrenim Türü
            </FiltrelenebilirTh>
            <Th className="min-w-[12rem]">{OGRENIM_YERI_BASLIK}</Th>
            <Th className="w-28">Mesleği</Th>
            <SiralanabilirTh
              hiza="center"
              className="w-28"
              aktif={siralama === 'mezuniyet'}
              yon={yon}
              onClick={() => siralamaDegistir('mezuniyet')}
            >
              Mezuniyet Tarihi
            </SiralanabilirTh>
            <FiltrelenebilirTh
              hiza="center"
              className="w-24"
              secenekler={varsayilanSecenekleri}
              secili={varsayilanFiltre}
              onChange={v => {
                setVarsayilanFiltre(v)
                setSayfa(1)
              }}
            >
              <span className="inline-flex items-center gap-1">
                Varsayılan <OgrenimIsaretAciklama tur="varsayilan" />
              </span>
            </FiltrelenebilirTh>
            <Th hiza="center" className="w-28">
              <span className="inline-flex items-center gap-1">
                Kadrosu İle İlgili <OgrenimIsaretAciklama tur="kadrosu_ile_ilgili" />
              </span>
            </Th>
            <Th hiza="center" className="w-28">
              <span className="inline-flex items-center gap-1">
                Teknik Öğrenim <OgrenimIsaretAciklama tur="teknik_ogrenim" />
              </span>
            </Th>
            {sekme === 'liste' ? <IslemlerTh /> : null}
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {(sekme === 'liste' ? filtreli : kayitlar).length === 0 ? (
              <BosListeCta
                colSpan={listeColSpan}
                metin="Kayıt bulunamadı."
                dugme={
                  sekme === 'liste' ? (
                    <YeniKayitDugmesi etiket="Yeni Kayıt" href="/bildirim/ogrenim/yeni" yeniSekme />
                  ) : undefined
                }
              />
            ) : null}
            {(sekme === 'liste' ? sayfaSatirlari : kayitlar).map((row, idx) => {
              const vars = row.varsayilan ?? row.aktif
              const refId = String(row.id)
              const auditLoglar = auditLoglarByRefId[refId] ?? []
              const t = toplu[row.id]
              return (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-slate-500 tabular-nums">
                    {sekme === 'liste' ? (guvenliSayfa - 1) * sayfaBoyutu + idx + 1 : idx + 1}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.sicil_no}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.ad_soyad ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{row.kadro_unvani?.trim() || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{row.gorev_unvani?.trim() || '—'}</td>
                  {sekme === 'toplu' && t ? (
                    <>
                      <td className="px-2 py-2">
                        <select
                          value={t.ogrenim_turu}
                          onChange={e => setToplu(prev => ({ ...prev, [row.id]: { ...t, ogrenim_turu: e.target.value } }))}
                          className="w-full min-w-[8rem] px-1 py-1 border border-slate-300 rounded text-xs bg-white"
                        >
                          <option value="">—</option>
                          {ogrenimTurleri.map(o => (
                            <option key={o.id} value={o.isim}>
                              {o.isim}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          value={t.okul_adi}
                          onChange={e => baslikYazimControlledChange(e, v => setToplu(prev => ({
                            ...prev,
                            [row.id]: { ...(prev[row.id] ?? t), okul_adi: v },
                          })))}
                          placeholder="Okul"
                          className="w-full min-w-[7rem] px-1 py-1 border border-slate-300 rounded text-xs mb-1"
                        />
                        <input
                          value={t.bolum}
                          onChange={e => baslikYazimControlledChange(e, v => setToplu(prev => ({
                            ...prev,
                            [row.id]: { ...(prev[row.id] ?? t), bolum: v },
                          })))}
                          placeholder="Bölüm"
                          className="w-full px-1 py-1 border border-slate-300 rounded text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          value={t.meslegi}
                          onChange={e => baslikYazimControlledChange(e, v => setToplu(prev => ({
                            ...prev,
                            [row.id]: { ...(prev[row.id] ?? t), meslegi: v },
                          })))}
                          className="w-full min-w-[6rem] px-1 py-1 border border-slate-300 rounded text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="date" min="1950-01-01"
                          value={t.mezuniyet_tarihi}
                          onChange={e => setToplu(prev => ({ ...prev, [row.id]: { ...t, mezuniyet_tarihi: e.target.value } }))}
                          className="w-32 px-1 py-1 border border-slate-300 rounded text-xs"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={t.varsayilan}
                          onChange={e => setToplu(prev => ({ ...prev, [row.id]: { ...t, varsayilan: e.target.checked } }))}
                          className="w-4 h-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={t.kadrosu_ile_ilgili}
                          onChange={e => setToplu(prev => ({ ...prev, [row.id]: { ...t, kadrosu_ile_ilgili: e.target.checked } }))}
                          className="w-4 h-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={t.teknik_ogrenim}
                          onChange={e => setToplu(prev => ({ ...prev, [row.id]: { ...t, teknik_ogrenim: e.target.checked } }))}
                          className="w-4 h-4 rounded border-slate-300"
                        />
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3">
                        <span className="inline-flex px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                          {row.ogrenim_turu ?? '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-normal break-words">
                        {ogrenimYeriGoster({
                          okul_adi: row.okul_adi,
                          akademik_birim_adi: row.akademik_birim_adi,
                          bolum: row.bolum,
                          yok_universite_adi: row.yok_universite_adi,
                        })}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs">{row.meslegi ?? '—'}</td>
                      <td className="px-4 py-3 text-center text-slate-500 tabular-nums">{mezuniyetGoster(row)}</td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            vars ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {vars ? 'Evet' : 'Hayır'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            row.kadrosu_ile_ilgili ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {row.kadrosu_ile_ilgili ? 'Evet' : 'Hayır'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                            row.teknik_ogrenim ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {row.teknik_ogrenim ? 'Evet' : 'Hayır'}
                        </span>
                      </td>
                    </>
                  )}
                  {sekme === 'liste' ? (
                    <IslemlerHucresi
                      gecmis={{
                        sayi: auditLoglar.length,
                        onClick: () => setGecmisRefId(refId),
                        title: 'Öğrenim kaydı değişiklik geçmişi',
                      }}
                      duzenle={{
                        href: `/bildirim/ogrenim/${row.id}/duzenle`,
                        title: 'Düzenle',
                        yeniSekme: true,
                      }}
                      sil={{ onClick: () => setSilinecek(row), disabled: isPending, title: 'Sil' }}
                    />
                  ) : null}
                </tr>
              )
            })}
          </tbody>
      </ListeKarti>
      </div>

      {sekme === 'liste' && filtreli.length > 0 ? (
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

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Kaydı Sil" size="sm">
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
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="Öğrenim Kaydı Geçmişi"
        diffSatirlari={ogrenimAuditDiffSatirlari}
        degerGoster={ogrenimAuditDegerGoster}
      />
    </div>
      <BildirimIslemTamamlanamadiModal open={islemTamamlanamadiAcik} onClose={() => setIslemTamamlanamadiAcik(false)} />
    </>
  )
}
