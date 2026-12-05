'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ggAayyyyToIso } from '@/lib/tarih'
import { personelDetayHref } from '@/lib/personel-link'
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
  SekmeCubugu,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YazdirDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeCsvIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { KalemDuzenleDugmesi, SaatGecmisDugmesi } from '@/components/ui/TabloIslemIkonlari'
import type { Tables } from '@/types/database'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

interface Satir {
  sicil_no: string
  public_id: string
  ad_soyad: string
  tckn: string | null
  deger: string | null
  kadro_unvani?: string | null
  gorev_unvani?: string | null
}

interface Props {
  baslik: string
  alanEtiketi: string
  data: Satir[]
  inputType: 'text' | 'select' | 'tarih'
  secenekler?: string[]
  /** Select boş seçenek metni (varsayılan: —) */
  bosSecenekEtiketi?: string
  sortBy?: 'ad_soyad' | 'sicil_no' | 'sicil_no_desc'
  onSatirKaydet: (sicil_no: string, fd: FormData) => Promise<{ hata?: string }>
  onTopluKaydet: (satirlar: { sicil_no: string; deger: string | null }[]) => Promise<{ hata?: string; kaydedilen?: number }>
  /** Bu değere sahip satırlar amber arka plan alır */
  vurguDeger?: string
  /** TCKN yerine kadro ünvanı ve görev ünvanı sütunları */
  unvanSutunlari?: boolean
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  auditBaslik?: string
  auditDiffSatirlari?: (
    onceki: unknown,
    sonraki: unknown,
  ) => { alan: string; etiket: string; onceki: unknown; sonraki: unknown }[]
  auditDegerGoster?: (alan: string, deger: unknown) => string
  /** Bildirim modülü liste şablonu (Geri/Excel/PDF/Yazdır, ListeKarti, IslemlerHucresi). */
  listeSablonu?: boolean
  /** listeSablonu Geri düğmesi (varsayılan: Bildirim). */
  geriHref?: string
  geriHedef?: string
}

function TekAlanGiris({
  inputType,
  value,
  onChange,
  secenekler,
  bosSecenekEtiketi,
}: {
  inputType: 'text' | 'select' | 'tarih'
  value: string
  onChange: (v: string) => void
  secenekler: string[]
  bosSecenekEtiketi: string
}) {
  if (inputType === 'select') {
    return (
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-44 px-2 py-1 border border-slate-300 rounded text-sm bg-white"
      >
        <option value="">{bosSecenekEtiketi}</option>
        {secenekler.map(o => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    )
  }
  if (inputType === 'tarih') {
    return (
      <input
        type="date"
        value={ggAayyyyToIso(value) ?? ''}
        onChange={e => onChange(e.target.value)}
        className="w-full max-w-[12.5rem] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
      />
    )
  }
  return (
    <input
      type="text"
      value={value}
      onChange={e => onChange(e.target.value)}
      className="w-44 px-2 py-1 border border-slate-300 rounded text-sm"
    />
  )
}

export default function PersonelTekAlanTopluClient({
  baslik,
  alanEtiketi,
  data,
  inputType,
  secenekler = [],
  bosSecenekEtiketi = '—',
  sortBy = 'ad_soyad',
  onSatirKaydet,
  onTopluKaydet,
  vurguDeger,
  unvanSutunlari = false,
  auditLoglarByRefId = {},
  auditBaslik = 'Değişiklik Geçmişi',
  auditDiffSatirlari,
  auditDegerGoster,
  listeSablonu = false,
  geriHref = '/bildirim',
  geriHedef = 'Bildirim Modülü',
}: Props) {
  const router = useRouter()
  const [sekme, setSekme] = useState<'liste' | 'toplu'>('liste')
  const [siralama, setSiralama] = useState<'sicil_no' | 'ad_soyad'>('sicil_no')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [arama, setArama] = useState('')
  const [duzenlenenSicil, setDuzenlenenSicil] = useState<string | null>(null)
  const [inline, setInline] = useState<Record<string, string>>({})
  const [toplu, setToplu] = useState<Record<string, string>>({})
  const [hata, setHata] = useState<string | null>(null)
  const [topluMesaj, setTopluMesaj] = useState<string | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)
  const [degerFiltre, setDegerFiltre] = useState<string[]>([])
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [isPending, startTransition] = useTransition()

  const auditAcik = Boolean(auditDiffSatirlari && auditDegerGoster)

  const degerSecenekleri = useMemo(() => {
    if (!listeSablonu || inputType !== 'select') return []
    const fromData = Array.from(
      new Set(data.map(s => (s.deger?.trim() ? s.deger.trim() : bosSecenekEtiketi))),
    ).sort((a, b) => a.localeCompare(b, 'tr'))
    return fromData.length ? fromData : [...secenekler]
  }, [listeSablonu, inputType, data, secenekler, bosSecenekEtiketi])

  useListeOtomatikYenile(router, {
    enabled: listeSablonu,
    duraklat: duzenlenenSicil != null || gecmisRefId != null,
  })

  const sirali = useMemo(() => {
    const list = [...data]
    if (listeSablonu) {
      list.sort((a, b) => {
        const cmp =
          siralama === 'sicil_no'
            ? a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
            : a.ad_soyad.localeCompare(b.ad_soyad, 'tr')
        return yon === 'asc' ? cmp : -cmp
      })
      return list
    }
    return list.sort((a, b) =>
      sortBy === 'sicil_no'
        ? a.sicil_no.localeCompare(b.sicil_no, 'tr', { numeric: true })
        : sortBy === 'sicil_no_desc'
          ? b.sicil_no.localeCompare(a.sicil_no, 'tr', { numeric: true })
          : a.ad_soyad.localeCompare(b.ad_soyad, 'tr'),
    )
  }, [data, sortBy, listeSablonu, siralama, yon])

  const siralamaDegistir = (anahtar: 'sicil_no' | 'ad_soyad') => {
    if (siralama === anahtar) setYon(v => (v === 'asc' ? 'desc' : 'asc'))
    else {
      setSiralama(anahtar)
      setYon('asc')
    }
    if (listeSablonu) setSayfa(1)
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    return sirali.filter(p => {
      if (listeSablonu && degerSecenekleri.length && degerFiltre.length) {
        const gosterilen = p.deger?.trim() ? p.deger.trim() : bosSecenekEtiketi
        if (!degerFiltre.includes(gosterilen)) return false
      }
      if (!q) return true
      return (
        p.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) ||
        p.sicil_no.toLocaleLowerCase('tr-TR').includes(q) ||
        String(p.tckn ?? '').includes(q) ||
        String(p.kadro_unvani ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        String(p.gorev_unvani ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
        String(p.deger ?? '').toLocaleLowerCase('tr-TR').includes(q)
      )
    })
  }, [sirali, arama, listeSablonu, degerFiltre, degerSecenekleri.length, bosSecenekEtiketi])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = listeSablonu
    ? filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)
    : filtreli

  const listeColSpan = 4 + (unvanSutunlari ? 2 : 1) + (sekme === 'liste' ? 1 : 0)

  function excelIndir() {
    if (!listeSablonu) return
    const basliklar = unvanSutunlari
      ? ['Sicil No', 'Ad Soyad', 'Kadro Ünvanı', 'Görev Ünvanı', alanEtiketi]
      : ['Sicil No', 'Ad Soyad', 'TCKN', alanEtiketi]
    listeCsvIndir(
      baslik.replace(/\s+/g, '-').toLocaleLowerCase('tr-TR'),
      basliklar,
      filtreli.map(s =>
        unvanSutunlari
          ? [
              s.sicil_no,
              s.ad_soyad,
              s.kadro_unvani?.trim() || '—',
              s.gorev_unvani?.trim() || '—',
              mevcutDeger(s) || '—',
            ]
          : [s.sicil_no, s.ad_soyad, s.tckn ?? '', mevcutDeger(s) || '—'],
      ),
    )
  }

  function mevcutDeger(s: Satir): string {
    return s.deger ?? ''
  }

  function inlineDeger(s: Satir): string {
    return inline[s.sicil_no] ?? mevcutDeger(s)
  }

  function topluDeger(s: Satir): string {
    return toplu[s.sicil_no] ?? mevcutDeger(s)
  }

  function handleInlineKaydet(s: Satir) {
    const fd = new FormData()
    fd.set('value', inlineDeger(s))
    fd.set(alanEtiketi, inlineDeger(s))
    setHata(null)
    startTransition(async () => {
      const res = await onSatirKaydet(s.sicil_no, fd)
      if (res.hata) setHata(res.hata)
      else {
        setDuzenlenenSicil(null)
        setInline({})
        router.refresh()
      }
    })
  }

  function handleInlineVazgec(sicil: string) {
    setDuzenlenenSicil(null)
    setInline(prev => {
      const n = { ...prev }
      delete n[sicil]
      return n
    })
  }

  function handleTopluKaydet() {
    const degisen = sirali
      .filter(s => topluDeger(s) !== mevcutDeger(s))
      .map(s => ({ sicil_no: s.sicil_no, deger: topluDeger(s) || null }))
    if (!degisen.length) {
      setTopluMesaj('Değişiklik yapılmadı.')
      return
    }
    setTopluMesaj(null)
    startTransition(async () => {
      const res = await onTopluKaydet(degisen)
      if (res.hata) setTopluMesaj(res.hata)
      else {
        setToplu({})
        setTopluMesaj(`${res.kaydedilen ?? degisen.length} kayıt güncellendi.`)
        router.refresh()
      }
    })
  }

  function handleInputChange(sicil: string, v: string, hedef: 'inline' | 'toplu') {
    if (hedef === 'inline') setInline(prev => ({ ...prev, [sicil]: v }))
    else setToplu(prev => ({ ...prev, [sicil]: v }))
  }

  const aramaPlaceholder = unvanSutunlari ? 'Ad, sicil veya ünvan ara…' : 'Ad, sicil no veya TCKN ara…'

  const kayitOzet = arama.trim() ? `${filtreli.length} / ${sirali.length} kayıt` : `${sirali.length} kayıt`

  const ustBaslik = listeSablonu ? (
    <SayfaBasligi
      baslik={baslik}
      aciklama={`Satır bazlı veya toplu güncelleme yapabilirsiniz. ${kayitOzet}`}
    >
      <GeriDugmesi hedef={geriHedef} href={geriHref} />
      <ExcelDugmesi onClick={excelIndir} />
      <PdfDugmesi onClick={listeYazdir} />
      <YazdirDugmesi onClick={listeYazdir} />
    </SayfaBasligi>
  ) : (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
        <p className="text-sm text-slate-500">Satır bazlı veya toplu güncelleme yapabilirsiniz. {kayitOzet}</p>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
          <input
            type="search"
            value={arama}
            onChange={e => setArama(e.target.value)}
            placeholder={aramaPlaceholder}
            aria-label="Personel ara"
            className="pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg
                       focus:outline-none focus:ring-2 focus:ring-slate-500 w-full sm:w-72"
          />
        </div>
        <div className="flex bg-slate-100 rounded-lg p-1 gap-1">
          <button
            type="button"
            className={`px-4 py-1.5 text-sm rounded-md ${sekme === 'liste' ? 'bg-white shadow' : ''}`}
            onClick={() => setSekme('liste')}
          >
            Kayıt Listesi
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 text-sm rounded-md ${sekme === 'toplu' ? 'bg-white shadow' : ''}`}
            onClick={() => setSekme('toplu')}
          >
            Toplu Güncelle
          </button>
        </div>
      </div>
    </div>
  )

  const aramaAlani = listeSablonu ? (
  <>
    <SekmeCubugu
      sekmeler={[
        { id: 'liste', etiket: 'Kayıt Listesi' },
        { id: 'toplu', etiket: 'Toplu Güncelle' },
      ]}
      aktif={sekme}
      onChange={id => setSekme(id as 'liste' | 'toplu')}
    />
    <AramaKutusu
      value={arama}
      onChange={v => {
        setArama(v)
        setSayfa(1)
      }}
      placeholder={aramaPlaceholder}
    />
  </>
  ) : null

  const tabloBaslik = listeSablonu ? (
    <ListeBaslikSatiri>
      <SiraNoTh />
      <SiralanabilirTh aktif={siralama === 'sicil_no'} yon={yon} onClick={() => siralamaDegistir('sicil_no')}>
        Sicil No
      </SiralanabilirTh>
      <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
        Adı Soyadı
      </SiralanabilirTh>
      {unvanSutunlari ? (
        <>
          <Th>Kadro Ünvanı</Th>
          <Th>Görev Ünvanı</Th>
        </>
      ) : (
        <Th>TCKN</Th>
      )}
      {degerSecenekleri.length ? (
        <FiltrelenebilirTh
          secenekler={degerSecenekleri}
          secili={degerFiltre}
          onChange={v => {
            setDegerFiltre(v)
            setSayfa(1)
          }}
        >
          {alanEtiketi}
        </FiltrelenebilirTh>
      ) : (
        <Th>{alanEtiketi}</Th>
      )}
      {sekme === 'liste' ? <IslemlerTh /> : null}
    </ListeBaslikSatiri>
  ) : (
    <thead>
      <tr className="bg-slate-50 border-b border-slate-200">
        <th className="px-3 py-3 text-center">#</th>
        <th className="px-3 py-3 text-left">Sicil No</th>
        <th className="px-3 py-3 text-left">Adı Soyadı</th>
        {unvanSutunlari ? (
          <>
            <th className="px-3 py-3 text-left">Kadro Ünvanı</th>
            <th className="px-3 py-3 text-left">Görev Ünvanı</th>
          </>
        ) : (
          <th className="px-3 py-3 text-left">TCKN</th>
        )}
        <th className="px-3 py-3 text-left">{alanEtiketi}</th>
        {sekme === 'liste' && <th className="px-3 py-3 text-right">İşlem</th>}
      </tr>
    </thead>
  )

  return (
    <div className="space-y-4">
      {ustBaslik}
      {aramaAlani}

      {sekme === 'liste' && hata ? <DurumBandi tur="hata">{hata}</DurumBandi> : null}

      {sekme === 'toplu' && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">Değişen satırlar kaydedilir.</p>
          <button onClick={handleTopluKaydet} disabled={isPending} className="bg-green-700 text-white text-sm px-4 py-2 rounded-lg">
            {isPending ? 'Kaydediliyor…' : 'Toplu Kaydet'}
          </button>
        </div>
      )}
      {topluMesaj ? (
        <DurumBandi
          tur={
            topluMesaj.includes('güncellendi')
              ? 'basari'
              : topluMesaj.includes('yapılmadı')
                ? 'bilgi'
                : 'hata'
          }
        >
          {topluMesaj}
        </DurumBandi>
      ) : null}

      {listeSablonu ? (
        <ListeKarti>
          {tabloBaslik}
          <tbody className="divide-y divide-slate-100">
            {filtreli.length === 0 ? (
              <BosListeCta
                colSpan={listeColSpan}
                metin={arama.trim() || degerFiltre.length ? 'Aramaya veya filtreye uyan kayıt yok.' : 'Kayıt yok.'}
              />
            ) : (
              sayfaSatirlari.map((s, i) => {
              const duz = duzenlenenSicil === s.sicil_no
              const gosterilen = sekme === 'toplu' ? topluDeger(s) : duz ? inlineDeger(s) : mevcutDeger(s)
              const vurgu = !duz && vurguDeger && gosterilen === vurguDeger ? 'bg-amber-50' : ''
              const auditLoglar = auditLoglarByRefId[s.sicil_no] ?? []
              return (
                <tr
                  key={s.sicil_no}
                  className={duz ? 'bg-blue-50' : vurgu}
                >
                  <td className="px-3 py-2 text-center tabular-nums text-slate-500">
                    {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{s.sicil_no}</td>
                  <td className="px-3 py-2">
                    <Link href={personelDetayHref(s)} className="hover:underline">{s.ad_soyad}</Link>
                  </td>
                  {unvanSutunlari ? (
                    <>
                      <td className="px-3 py-2 text-slate-700">{s.kadro_unvani?.trim() || '—'}</td>
                      <td className="px-3 py-2 text-slate-700">{s.gorev_unvani?.trim() || '—'}</td>
                    </>
                  ) : (
                    <td className="px-3 py-2">{s.tckn ?? '—'}</td>
                  )}
                  <td className="px-3 py-2">
                    {sekme === 'liste' ? (
                      duz ? (
                        <TekAlanGiris
                          inputType={inputType}
                          value={inlineDeger(s)}
                          onChange={v => handleInputChange(s.sicil_no, v, 'inline')}
                          secenekler={secenekler}
                          bosSecenekEtiketi={bosSecenekEtiketi}
                        />
                      ) : (
                        <span>{mevcutDeger(s) || '—'}</span>
                      )
                    ) : (
                      <TekAlanGiris
                        inputType={inputType}
                        value={topluDeger(s)}
                        onChange={v => handleInputChange(s.sicil_no, v, 'toplu')}
                        secenekler={secenekler}
                        bosSecenekEtiketi={bosSecenekEtiketi}
                      />
                    )}
                  </td>
                  {sekme === 'liste' &&
                    (duz ? (
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleInlineVazgec(s.sicil_no)}
                            disabled={isPending}
                            className="text-xs text-slate-600 px-2 py-1.5 rounded hover:bg-slate-100"
                          >
                            Vazgeç
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInlineKaydet(s)}
                            disabled={isPending}
                            className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded"
                          >
                            Kaydet
                          </button>
                        </div>
                      </td>
                    ) : (
                      <IslemlerHucresi
                        gecmis={{
                          sayi: auditLoglar.length,
                          onClick: () => setGecmisRefId(s.sicil_no),
                          title: 'Değişiklik geçmişi',
                        }}
                        duzenle={{ onClick: () => setDuzenlenenSicil(s.sicil_no), title: 'Düzenle' }}
                      />
                    ))}
                </tr>
              )
            })
            )}
          </tbody>
        </ListeKarti>
      ) : null}

      {listeSablonu && filtreli.length > 0 ? (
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

      {!listeSablonu ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className={`w-full text-sm ${unvanSutunlari ? 'min-w-[920px]' : 'min-w-[760px]'}`}>
            {tabloBaslik}
            <tbody className="divide-y divide-slate-100">
              {filtreli.length === 0 ? (
                <tr>
                  <td
                    colSpan={5 + (unvanSutunlari ? 1 : 0) + (sekme === 'liste' ? 1 : 0)}
                    className="px-4 py-12 text-center text-slate-400"
                  >
                    {arama.trim() ? 'Aramaya uyan personel yok.' : 'Kayıt yok.'}
                  </td>
                </tr>
              ) : (
                filtreli.map((s, i) => {
                  const duz = duzenlenenSicil === s.sicil_no
                  const gosterilen = sekme === 'toplu' ? topluDeger(s) : duz ? inlineDeger(s) : mevcutDeger(s)
                  const vurgu = !duz && vurguDeger && gosterilen === vurguDeger ? 'bg-amber-50' : ''
                  const auditLoglar = auditLoglarByRefId[s.sicil_no] ?? []
                  return (
                    <tr key={s.sicil_no} className={duz ? 'bg-blue-50' : vurgu}>
                      <td className="px-3 py-2 text-center">{i + 1}</td>
                      <td className="px-3 py-2 font-mono text-xs">{s.sicil_no}</td>
                      <td className="px-3 py-2">
                        <Link href={personelDetayHref(s)} className="hover:underline">
                          {s.ad_soyad}
                        </Link>
                      </td>
                      {unvanSutunlari ? (
                        <>
                          <td className="px-3 py-2 text-slate-700">{s.kadro_unvani?.trim() || '—'}</td>
                          <td className="px-3 py-2 text-slate-700">{s.gorev_unvani?.trim() || '—'}</td>
                        </>
                      ) : (
                        <td className="px-3 py-2">{s.tckn ?? '—'}</td>
                      )}
                      <td className="px-3 py-2">
                        {sekme === 'liste' ? (
                          duz ? (
                            <TekAlanGiris
                              inputType={inputType}
                              value={inlineDeger(s)}
                              onChange={v => handleInputChange(s.sicil_no, v, 'inline')}
                              secenekler={secenekler}
                              bosSecenekEtiketi={bosSecenekEtiketi}
                            />
                          ) : (
                            <span>{mevcutDeger(s) || '—'}</span>
                          )
                        ) : (
                          <TekAlanGiris
                            inputType={inputType}
                            value={topluDeger(s)}
                            onChange={v => handleInputChange(s.sicil_no, v, 'toplu')}
                            secenekler={secenekler}
                            bosSecenekEtiketi={bosSecenekEtiketi}
                          />
                        )}
                      </td>
                      {sekme === 'liste' && (
                        <td className="px-3 py-2">
                          {duz ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleInlineVazgec(s.sicil_no)}
                                disabled={isPending}
                                className="text-xs text-slate-600 px-2 py-1.5 rounded hover:bg-slate-100"
                              >
                                Vazgeç
                              </button>
                              <button
                                type="button"
                                onClick={() => handleInlineKaydet(s)}
                                disabled={isPending}
                                className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded"
                              >
                                Kaydet
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-1">
                              {auditAcik && (
                                <SaatGecmisDugmesi
                                  sayi={auditLoglar.length}
                                  onClick={() => setGecmisRefId(s.sicil_no)}
                                  title="Değişiklik geçmişi"
                                />
                              )}
                              <KalemDuzenleDugmesi
                                onClick={() => setDuzenlenenSicil(s.sicil_no)}
                                title="Düzenle"
                              />
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      ) : null}

      {auditAcik && auditDiffSatirlari && auditDegerGoster && (
        <AuditGecmisPanel
          acik={gecmisRefId != null}
          onKapat={() => setGecmisRefId(null)}
          auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
          baslik={auditBaslik}
          diffSatirlari={auditDiffSatirlari}
          degerGoster={auditDegerGoster}
        />
      )}
    </div>
  )
}
