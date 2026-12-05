'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import {
  CopKutusuSilDugmesi,
  GozDetayDugmesi,
  GozDetayLink,
  KalemDuzenleDugmesi,
  KalemDuzenleLink,
  SaatGecmisDugmesi,
} from '@/components/ui/TabloIslemIkonlari'

/** Intrada liste ekranı standardı. Referans: /tanimlar/sablon */

const DOLU = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-60'
const BIRINCIL = `${DOLU} bg-slate-800 text-white hover:bg-slate-700`
const EXCEL = `${DOLU} bg-emerald-700 text-white hover:bg-emerald-600`
const IKINCIL =
  'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 transition-colors disabled:opacity-60'

type DugmeHedef = { href: string; onClick?: never; yeniSekme?: boolean } | { onClick: () => void; href?: never; yeniSekme?: never }

function DugmeVeyaLink({
  hedef,
  className,
  disabled,
  children,
}: {
  hedef: DugmeHedef
  className: string
  disabled?: boolean
  children: ReactNode
}) {
  if (hedef.href) {
    if (hedef.yeniSekme) {
      return (
        <a href={hedef.href} target="_blank" rel="noreferrer" className={className}>
          {children}
        </a>
      )
    }
    return (
      <Link href={hedef.href} className={className}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={hedef.onClick} disabled={disabled} className={className}>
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
    <Th hiza="right" className="w-40">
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

/** Başlıkta açılan çoklu seçimli filtre. Secili boşsa «tümü» kabul edilir. */
export function FiltrelenebilirTh({
  children,
  secenekler,
  secili,
  onChange,
  hiza = 'left',
  className = '',
}: {
  children: ReactNode
  secenekler: string[]
  secili: string[]
  onChange: (secili: string[]) => void
  hiza?: 'left' | 'center' | 'right'
  className?: string
}) {
  const [acik, setAcik] = useState(false)
  const kutuRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const h = hiza === 'center' ? 'text-center' : hiza === 'right' ? 'text-right' : 'text-left'
  const filtreli = secili.length > 0

  useEffect(() => {
    if (!acik) return
    const disari = (e: Event) => {
      if (kutuRef.current && !kutuRef.current.contains(e.target as Node)) setAcik(false)
    }
    document.addEventListener('mousedown', disari)
    return () => document.removeEventListener('mousedown', disari)
  }, [acik])

  const toggle = (deger: string) => {
    onChange(secili.includes(deger) ? secili.filter(x => x !== deger) : [...secili, deger])
  }

  return (
    <th className={`${h} px-4 py-3 font-semibold text-slate-600 relative ${className}`}>
      <div ref={kutuRef} className="inline-flex items-center gap-1">
        <span>{children}</span>
        <button
          type="button"
          onClick={() => setAcik(v => !v)}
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
        {acik ? (
          <div
            id={panelId}
            className="absolute left-4 top-full z-20 mt-1 w-72 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-left shadow-lg font-normal"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-slate-500">Checkbox ile seçiniz</p>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-slate-500 hover:text-slate-700 disabled:opacity-40"
                disabled={!filtreli}
              >
                Temizle
              </button>
            </div>
            <div className="space-y-1.5">
              {secenekler.map(s => (
                <label key={s} className="inline-flex items-center gap-2 text-xs text-slate-700 w-full">
                  <input type="checkbox" checked={secili.includes(s)} onChange={() => toggle(s)} className="h-3.5 w-3.5" />
                  <span className="truncate">{s}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}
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

type IkonHedef = { href: string; onClick?: never } | { onClick: () => void; href?: never }

/**
 * İşlemler hücresi. Sıra sabittir: Saat (geçmiş) → Kalem (düzenle) → Göz (detay) → [ek] → Çöp (sil).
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
    <td className="px-4 py-3" onClick={durdur}>
      <div className="flex items-center justify-end gap-1">
        {gecmis ? <SaatGecmisDugmesi sayi={gecmis.sayi} onClick={gecmis.onClick} title={gecmis.title} /> : null}
        {duzenle ? (
          duzenle.href ? (
            <KalemDuzenleLink href={duzenle.href} title={duzenle.title} />
          ) : (
            <KalemDuzenleDugmesi onClick={duzenle.onClick!} title={duzenle.title} />
          )
        ) : null}
        {detay ? (
          detay.href ? (
            <GozDetayLink href={detay.href} title={detay.title} />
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
