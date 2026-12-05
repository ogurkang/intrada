'use client'

import Link from 'next/link'
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  CopKutusuSilDugmesi,
  GozDetayDugmesi,
  GozDetayLink,
  KalemDuzenleDugmesi,
  KalemDuzenleLink,
  SaatGecmisDugmesi,
} from '@/components/ui/TabloIslemIkonlari'

/** Intrada liste ekranı standardı. Referans: /tanimlar/sablon */

const DOLU =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-1'
const BIRINCIL = `${DOLU} bg-slate-800 text-white hover:bg-slate-700`
const EXCEL = `${DOLU} bg-emerald-700 text-white hover:bg-emerald-600`
/** Adobe kırmızısı — inline style ile (Tailwind arbitrary class üretmeyebilir) */
const PDF = `${DOLU} text-white hover:opacity-90`
const PDF_STIL: CSSProperties = { backgroundColor: '#EB1000' }
const IKINCIL =
  'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 transition-colors disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-1'

type DugmeHedef = { href: string; onClick?: never; yeniSekme?: boolean } | { onClick: () => void; href?: never; yeniSekme?: never }

function DugmeVeyaLink({
  hedef,
  className,
  disabled,
  style,
  children,
}: {
  hedef: DugmeHedef
  className: string
  disabled?: boolean
  style?: CSSProperties
  children: ReactNode
}) {
  if (hedef.href) {
    if (hedef.yeniSekme) {
      return (
        <a href={hedef.href} target="_blank" rel="noreferrer" className={className} style={style}>
          {children}
        </a>
      )
    }
    return (
      <Link href={hedef.href} className={className} style={style}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={hedef.onClick} disabled={disabled} className={className} style={style}>
      {children}
    </button>
  )
}

export function SayfaBasligi({
  baslik,
  aciklama,
  children,
}: {
  baslik: string
  aciklama?: string
  /** Sağdaki düğmeler, soldan sağa: Geri → İndirme → Sayfa düğmesi (en sağ) */
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{baslik}</h1>
        {aciklama ? <p className="text-sm text-slate-500 mt-0.5">{aciklama}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2 sm:justify-end">{children}</div> : null}
    </div>
  )
}

/** «+ Yeni Kayıt» — metne «+» kendisi eklenir. */
export function YeniKayitDugmesi({ etiket = 'Yeni Kayıt', disabled, ...hedef }: { etiket?: string; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={BIRINCIL} disabled={disabled}>
      {`+ ${etiket}`}
    </DugmeVeyaLink>
  )
}

/** Üst sayfaya dönüş: «< Hedef Sayfa Adı». */
export function GeriDugmesi({ hedef, href }: { hedef: string; href: string }) {
  return (
    <Link href={href} className={BIRINCIL}>
      {`< ${hedef}`}
    </Link>
  )
}

export function BirincilDugme({ children, disabled, ...hedef }: { children: ReactNode; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={BIRINCIL} disabled={disabled}>
      {children}
    </DugmeVeyaLink>
  )
}

/** Çerçeveli ikincil düğme (Düzenle, Vazgeç vb.). */
export function IkincilDugme({ children, disabled, ...hedef }: { children: ReactNode; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={IKINCIL} disabled={disabled}>
      {children}
    </DugmeVeyaLink>
  )
}

/** Excel yeşili — birincil renk kuralının bilinçli istisnası. */
export function ExcelDugmesi({ etiket = 'Excel İndir', disabled, ...hedef }: { etiket?: string; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={EXCEL} disabled={disabled}>
      {etiket}
    </DugmeVeyaLink>
  )
}

/** PDF Adobe kırmızısı (#EB1000) — birincil renk kuralının bilinçli istisnası. */
export function PdfDugmesi({ etiket = 'PDF İndir', disabled, ...hedef }: { etiket?: string; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={PDF} style={PDF_STIL} disabled={disabled}>
      {etiket}
    </DugmeVeyaLink>
  )
}

/** Yazdır — çerçeveli ikincil. */
export function YazdirDugmesi({ etiket = 'Yazdır', disabled, ...hedef }: { etiket?: string; disabled?: boolean } & DugmeHedef) {
  return (
    <DugmeVeyaLink hedef={hedef as DugmeHedef} className={IKINCIL} disabled={disabled}>
      {etiket}
    </DugmeVeyaLink>
  )
}

/** Başarı / hata / bilgi bandı. */
export function DurumBandi({
  tur,
  children,
  onKapat,
}: {
  tur: 'basari' | 'hata' | 'bilgi'
  children: ReactNode
  onKapat?: () => void
}) {
  const renk =
    tur === 'basari'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : tur === 'hata'
        ? 'bg-red-50 border-red-200 text-red-800'
        : 'bg-sky-50 border-sky-200 text-sky-900'
  return (
    <div className={`mb-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${renk}`}>
      <div>{children}</div>
      {onKapat ? (
        <button type="button" onClick={onKapat} className="shrink-0 text-xs opacity-70 hover:opacity-100">
          Kapat
        </button>
      ) : null}
    </div>
  )
}

/**
 * Alan yardım ikonu (?). Klavye ile açılır; aria-expanded / açıklama bağlantılı.
 * Mevzuat veya kısa kullanım notu için.
 */
export function AlanYardim({ metin, etiket = 'Alan yardımı' }: { metin: string; etiket?: string }) {
  const [acik, setAcik] = useState(false)
  const kutuRef = useRef<HTMLSpanElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!acik) return
    const disari = (e: Event) => {
      if (kutuRef.current && !kutuRef.current.contains(e.target as Node)) setAcik(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAcik(false)
    }
    document.addEventListener('mousedown', disari)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', disari)
      document.removeEventListener('keydown', esc)
    }
  }, [acik])

  return (
    <span ref={kutuRef} className="relative inline-flex align-middle">
      <button
        type="button"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 text-[11px] font-semibold text-slate-500 hover:border-slate-500 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-1"
        aria-label={etiket}
        aria-expanded={acik}
        aria-controls={panelId}
        onClick={e => {
          e.preventDefault()
          e.stopPropagation()
          setAcik(v => !v)
        }}
      >
        ?
      </button>
      {acik ? (
        <span
          id={panelId}
          role="tooltip"
          className="absolute left-0 top-full z-30 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-relaxed text-slate-600 shadow-lg"
        >
          {metin}
        </span>
      ) : null}
    </span>
  )
}

/** Form etiketi; zorunluysa kırmızı *; isteğe bağlı AlanYardim. */
export function AlanEtiketi({
  children,
  zorunlu,
  yardim,
  htmlFor,
}: {
  children: ReactNode
  zorunlu?: boolean
  /** Kısa açıklama / mevzuat notu — ? ikonu */
  yardim?: string
  htmlFor?: string
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700 mb-1">
      <span className="inline-flex items-center gap-1.5 flex-wrap">
        <span>{children}</span>
        {zorunlu ? (
          <>
            <span className="text-red-600" aria-hidden title="Zorunlu alan">
              *
            </span>
            <span className="sr-only">(zorunlu alan)</span>
          </>
        ) : null}
        {yardim ? <AlanYardim metin={yardim} /> : null}
      </span>
    </label>
  )
}

/** Ana içeriğe atla — klavye / ekran okuyucu. */
export function IcengeAtlaBaglantisi({ hedefId = 'ana-icerik' }: { hedefId?: string }) {
  return (
    <a
      href={`#${hedefId}`}
      className="absolute left-4 top-0 z-[100] -translate-y-[120%] rounded-lg bg-slate-800 px-4 py-2 text-sm text-white shadow-lg focus:translate-y-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      Ana içeriğe atla
    </a>
  )
}

/** Üst sekmeler (Liste / Toplu vb.). */
export function SekmeCubugu({
  sekmeler,
  aktif,
  onChange,
}: {
  sekmeler: { id: string; etiket: string }[]
  aktif: string
  onChange: (id: string) => void
}) {
  return (
    <div className="mb-4 flex w-fit gap-1 rounded-lg bg-slate-100 p-1">
      {sekmeler.map(s => (
        <button
          key={s.id}
          type="button"
          onClick={() => onChange(s.id)}
          className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
            aktif === s.id ? 'bg-white shadow text-slate-800 font-medium' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {s.etiket}
        </button>
      ))}
    </div>
  )
}

/** Tablo yüklenirken iskelet satırlar. */
export function ListeYukleniyor({ colSpan, satir = 5 }: { colSpan: number; satir?: number }) {
  return (
    <>
      {Array.from({ length: satir }, (_, i) => (
        <tr key={i} className="animate-pulse">
          <td colSpan={colSpan} className="px-4 py-3">
            <div className="h-4 rounded bg-slate-100 w-full max-w-xl" />
          </td>
        </tr>
      ))}
    </>
  )
}

/** Boş liste + ilk kayıt çağrısı. */
export function BosListeCta({
  colSpan,
  metin = 'Henüz kayıt yok.',
  dugme,
}: {
  colSpan: number
  metin?: string
  dugme?: ReactNode
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="text-center py-14">
        <p className="text-slate-400 mb-3">{metin}</p>
        {dugme}
      </td>
    </tr>
  )
}

/** Sayfalama çubuğu. */
export function Sayfalama({
  sayfa,
  toplamSayfa,
  sayfaBoyutu,
  toplamKayit,
  onSayfa,
  onBoyut,
  boyutlar = [25, 50, 100],
}: {
  sayfa: number
  toplamSayfa: number
  sayfaBoyutu: number
  toplamKayit: number
  onSayfa: (s: number) => void
  onBoyut?: (n: number) => void
  boyutlar?: number[]
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
      <p>
        Toplam <span className="font-medium text-slate-800">{toplamKayit}</span> kayıt
        {toplamSayfa > 0 ? (
          <>
            {' '}
            — sayfa {sayfa}/{toplamSayfa}
          </>
        ) : null}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {onBoyut ? (
          <select
            value={sayfaBoyutu}
            onChange={e => onBoyut(Number(e.target.value))}
            className="px-2 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
            aria-label="Sayfa boyutu"
          >
            {boyutlar.map(n => (
              <option key={n} value={n}>
                {n} / sayfa
              </option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          disabled={sayfa <= 1}
          onClick={() => onSayfa(sayfa - 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-50"
        >
          Önceki
        </button>
        <button
          type="button"
          disabled={sayfa >= toplamSayfa}
          onClick={() => onSayfa(sayfa + 1)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-50"
        >
          Sonraki
        </button>
      </div>
    </div>
  )
}

/** Silme onay paneli (Modal içinde kullanılır). */
export function SilOnayIcerik({
  kayitAdi,
  aciklama,
  onIptal,
  onOnay,
  yukleniyor,
  onayEtiket,
}: {
  kayitAdi: string
  /** Varsayılan silme metni yerine tam metin (kayıt adı yine vurgulanabilir). */
  aciklama?: string
  onIptal: () => void
  onOnay: () => void
  yukleniyor?: boolean
  onayEtiket?: string
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {aciklama ?? (
          <>
            <span className="font-medium text-slate-800">{kayitAdi}</span> kaydını silmek istediğinize emin misiniz? Bu
            işlem geri alınamaz.
          </>
        )}
      </p>
      <div className="flex justify-end gap-2">
        <IkincilDugme onClick={onIptal} disabled={yukleniyor}>
          Vazgeç
        </IkincilDugme>
        <button
          type="button"
          onClick={onOnay}
          disabled={yukleniyor}
          className={`${DOLU} bg-red-700 text-white hover:bg-red-600 disabled:opacity-60`}
        >
          {yukleniyor ? 'Siliniyor…' : onayEtiket ?? 'Evet, Sil'}
        </button>
      </div>
    </div>
  )
}

/** Salt okunur uyarı bandı. */
export function SaltOkunurBandi() {
  return (
    <DurumBandi tur="bilgi">
      Bu ekran salt okunur. Yeni kayıt, düzenleme ve silme kapalıdır.
    </DurumBandi>
  )
}

/** Form (yeni/düzenle) alt çubuğu: Vazgeç ve Kaydet yan yana, sağda. */
export function FormAltCubugu({
  vazgec,
  kaydet,
  kaydetEtiket = 'Kaydet',
  kaydediliyor,
}: {
  vazgec: DugmeHedef
  kaydet: () => void
  kaydetEtiket?: string
  kaydediliyor?: boolean
}) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
      <IkincilDugme {...(vazgec as DugmeHedef)}>Vazgeç</IkincilDugme>
      <BirincilDugme onClick={kaydet} disabled={kaydediliyor}>
        {kaydediliyor ? 'Kaydediliyor…' : kaydetEtiket}
      </BirincilDugme>
    </div>
  )
}

export function AramaKutusu({
  value,
  onChange,
  placeholder = 'Ara…',
  children,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  /** Aramanın sağındaki üst seviye filtreler */
  children?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full max-w-sm px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
      />
      {children}
    </div>
  )
}

export function ListeKarti({ children }: { children: ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  )
}

export function ListeBaslikSatiri({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr className="bg-slate-50 border-b border-slate-200">{children}</tr>
    </thead>
  )
}

export function Th({
  children,
  hiza = 'left',
  className = '',
}: {
  children: ReactNode
  hiza?: 'left' | 'center' | 'right'
  className?: string
}) {
  const h = hiza === 'center' ? 'text-center' : hiza === 'right' ? 'text-right' : 'text-left'
  return <th className={`${h} px-4 py-3 font-semibold text-slate-600 ${className}`}>{children}</th>
}

export function SiraNoTh() {
  return <Th className="w-20">Sıra No</Th>
}

export function IslemlerTh() {
  return (
    <Th hiza="center" className="w-40">
      İşlemler
    </Th>
  )
}

export type SiralamaYon = 'asc' | 'desc'

/** Tıklanınca sıralayan sütun başlığı. Pasifte ↕, artanda ▲, azalanda ▼. */
export function SiralanabilirTh({
  children,
  aktif,
  yon,
  onClick,
  hiza = 'left',
  className = '',
}: {
  children: ReactNode
  aktif: boolean
  yon: SiralamaYon
  onClick: () => void
  hiza?: 'left' | 'center' | 'right'
  className?: string
}) {
  const h = hiza === 'center' ? 'text-center' : hiza === 'right' ? 'text-right' : 'text-left'
  const ok = aktif ? (yon === 'asc' ? '▲' : '▼') : '↕'
  return (
    <th className={`${h} px-4 py-3 font-semibold text-slate-600 ${className}`}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 hover:text-slate-800 ${aktif ? 'text-slate-800' : ''}`}
        title="Sırala"
      >
        <span>{children}</span>
        <span className="text-[10px] leading-none" aria-hidden>
          {ok}
        </span>
      </button>
    </th>
  )
}

/**
 * Başlıkta Excel tarzı filtre.
 * Panel başlığın üstünde açılır (portal); seçimler taslaktır, Tamam ile uygulanır.
 * Secili boşsa «tümü» kabul edilir.
 */
export function FiltrelenebilirTh({
  children,
  secenekler,
  secili,
  onChange,
  sirala,
  hiza = 'left',
  className = '',
}: {
  children: ReactNode
  secenekler: string[]
  secili: string[]
  onChange: (secili: string[]) => void
  /** Aynı sütunda sıralama (isteğe bağlı). */
  sirala?: { aktif: boolean; yon: SiralamaYon; onClick: () => void }
  hiza?: 'left' | 'center' | 'right'
  className?: string
}) {
  const [acik, setAcik] = useState(false)
  const [taslak, setTaslak] = useState<string[]>([])
  const [panelPos, setPanelPos] = useState<{ left: number; bottom: number; width: number } | null>(null)
  const dugmeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const h = hiza === 'center' ? 'text-center' : hiza === 'right' ? 'text-right' : 'text-left'
  const filtreli = secili.length > 0
  const hepsiSecili = taslak.length === secenekler.length && secenekler.every(s => taslak.includes(s))

  const ac = () => {
    setTaslak(secili.length ? [...secili] : [...secenekler])
    setAcik(true)
  }

  const kapat = () => {
    setAcik(false)
    setPanelPos(null)
  }

  const uygula = () => {
    if (taslak.length === 0 || (taslak.length === secenekler.length && secenekler.every(s => taslak.includes(s)))) {
      onChange([])
    } else {
      onChange([...taslak])
    }
    kapat()
  }

  useLayoutEffect(() => {
    if (!acik || !dugmeRef.current) return
    const yerlestir = () => {
      const r = dugmeRef.current!.getBoundingClientRect()
      const genislik = 288
      const left = Math.min(Math.max(8, r.right - genislik), window.innerWidth - genislik - 8)
      setPanelPos({ left, bottom: window.innerHeight - r.top + 6, width: genislik })
    }
    yerlestir()
    window.addEventListener('scroll', yerlestir, true)
    window.addEventListener('resize', yerlestir)
    return () => {
      window.removeEventListener('scroll', yerlestir, true)
      window.removeEventListener('resize', yerlestir)
    }
  }, [acik])

  useEffect(() => {
    if (!acik) return
    const disari = (e: Event) => {
      const t = e.target as Node
      if (dugmeRef.current?.contains(t) || panelRef.current?.contains(t)) return
      kapat()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') kapat()
    }
    document.addEventListener('mousedown', disari)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', disari)
      document.removeEventListener('keydown', esc)
    }
  }, [acik])

  const toggle = (deger: string) => {
    setTaslak(prev => (prev.includes(deger) ? prev.filter(x => x !== deger) : [...prev, deger]))
  }

  const panel =
    acik && panelPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label="Sütun filtresi"
            style={{ position: 'fixed', left: panelPos.left, bottom: panelPos.bottom, width: panelPos.width }}
            className="z-[80] max-h-[min(20rem,calc(100vh-4rem))] overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-left shadow-xl font-normal"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTaslak(hepsiSecili ? [] : [...secenekler])}
                className="text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                {hepsiSecili ? 'Seçimi Kaldır' : 'Tümünü Seç'}
              </button>
              <button
                type="button"
                onClick={() => setTaslak([])}
                className="text-xs text-slate-500 hover:text-slate-700 disabled:opacity-40"
                disabled={taslak.length === 0}
              >
                Temizle
              </button>
            </div>
            <div className="space-y-1.5 mb-3">
              {secenekler.map(s => (
                <label key={s} className="inline-flex items-center gap-2 text-xs text-slate-700 w-full">
                  <input type="checkbox" checked={taslak.includes(s)} onChange={() => toggle(s)} className="h-3.5 w-3.5" />
                  <span className="truncate">{s}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={uygula}
                className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium rounded-md bg-slate-800 text-white hover:bg-slate-700"
              >
                Tamam
              </button>
            </div>
          </div>,
          document.body,
        )
      : null

  const sortOk =
    sirala?.yon === 'asc' ? '▲' : sirala?.yon === 'desc' ? '▼' : '⇅'

  return (
    <th className={`${h} px-4 py-3 font-semibold text-slate-600 ${className}`}>
      <div className="inline-flex items-center gap-1">
        {sirala ? (
          <button
            type="button"
            onClick={sirala.onClick}
            className={`inline-flex items-center gap-1 hover:text-slate-800 ${sirala.aktif ? 'text-slate-800' : ''}`}
            title="Sırala"
          >
            <span>{children}</span>
            <span className="text-[10px] leading-none" aria-hidden>
              {sortOk}
            </span>
          </button>
        ) : (
          <span>{children}</span>
        )}
        <button
          ref={dugmeRef}
          type="button"
          onClick={() => (acik ? kapat() : ac())}
          className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] leading-none border ${
            filtreli
              ? 'border-slate-700 bg-slate-800 text-white'
              : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700'
          }`}
          title={filtreli ? `${secili.length} filtre seçili` : 'Filtrele'}
          aria-expanded={acik}
          aria-controls={panelId}
        >
          ▾
        </button>
        {panel}
      </div>
    </th>
  )
}

export function BosSatir({ colSpan, metin = 'Kayıt bulunamadı.' }: { colSpan: number; metin?: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="text-center py-14 text-slate-400">
        {metin}
      </td>
    </tr>
  )
}

type IkonHedef =
  | { href: string; onClick?: never; yeniSekme?: boolean }
  | { onClick: () => void; href?: never; yeniSekme?: never }

/**
 * İşlemler hücresi. Sıra sabittir: Saat (geçmiş) → Kalem (düzenle) → Göz (detay) → [ek] → Çöp (sil).
 * Başlık ve ikonlar ortalı. Düzenle/detay linkleri varsayılan yeni sekmede açılır (yeniSekme: false ile kapatılır).
 */
export function IslemlerHucresi({
  gecmis,
  duzenle,
  detay,
  sil,
  ek,
}: {
  gecmis?: { sayi?: number; onClick: () => void; title?: string }
  duzenle?: IkonHedef & { title?: string }
  detay?: IkonHedef & { title?: string }
  sil?: { onClick: () => void; disabled?: boolean; title?: string }
  /** Göz ile çöp arasına girecek ek ikonlar (indir, kopyala…) */
  ek?: ReactNode
}) {
  const durdur = (e: MouseEvent) => e.stopPropagation()
  return (
    <td className="px-4 py-3 text-center" onClick={durdur}>
      <div className="inline-flex items-center justify-center gap-1">
        {gecmis ? <SaatGecmisDugmesi sayi={gecmis.sayi} onClick={gecmis.onClick} title={gecmis.title} /> : null}
        {duzenle ? (
          duzenle.href ? (
            <KalemDuzenleLink href={duzenle.href} title={duzenle.title} yeniSekme={duzenle.yeniSekme !== false} />
          ) : (
            <KalemDuzenleDugmesi onClick={duzenle.onClick!} title={duzenle.title} />
          )
        ) : null}
        {detay ? (
          detay.href ? (
            <GozDetayLink href={detay.href} title={detay.title} yeniSekme={detay.yeniSekme !== false} />
          ) : (
            <GozDetayDugmesi onClick={detay.onClick!} title={detay.title} />
          )
        ) : null}
        {ek}
        {sil ? <CopKutusuSilDugmesi onClick={sil.onClick} disabled={sil.disabled} title={sil.title} /> : null}
      </div>
    </td>
  )
}
