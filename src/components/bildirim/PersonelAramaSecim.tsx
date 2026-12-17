'use client'

import { useMemo, useState, useRef, useEffect } from 'react'

export type PersonelAramaOge = {
  sicil_no: string
  ad_soyad: string
  /** İkinci satır (örn. görev ünvanı) */
  alt?: string
}

interface Props {
  personeller: PersonelAramaOge[]
  value: string
  onChange: (sicil_no: string) => void
  placeholder?: string
  required?: boolean
  /** Seçim değiştirilemez (salt okunur gösterim) */
  readOnly?: boolean
  /** Daha koyu kenarlık / alt satır (terfi seçimlerinde) */
  belirgin?: boolean
}

export default function PersonelAramaSecim({
  personeller,
  value,
  onChange,
  placeholder = 'Sicil veya ad soyad ile ara…',
  required,
  readOnly = false,
  belirgin = false,
}: Props) {
  const [acik, setAcik] = useState(false)
  const [q, setQ] = useState('')
  const wrapRef = useRef<HTMLDivElement>(null)

  const secili = useMemo(
    () => personeller.find(p => p.sicil_no === value) ?? null,
    [personeller, value],
  )

  const filtre = useMemo(() => {
    const t = q.trim().toLocaleLowerCase('tr-TR')
    if (!t) return personeller.slice(0, 80)
    return personeller
      .filter(
        p =>
          p.sicil_no.toLocaleLowerCase('tr-TR').includes(t) ||
          (p.ad_soyad ?? '').toLocaleLowerCase('tr-TR').includes(t),
      )
      .slice(0, 80)
  }, [personeller, q])

  useEffect(() => {
    function d(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setAcik(false)
    }
    document.addEventListener('mousedown', d)
    return () => document.removeEventListener('mousedown', d)
  }, [])

  if (readOnly && value) {
    return (
      <div
        className="w-full min-h-[42px] px-3 flex items-center border border-slate-200 rounded-lg text-sm bg-slate-50 text-slate-800"
        title="Personel seçimi salt okunur"
      >
        <span className="font-medium">{secili?.ad_soyad ?? '—'}</span>
        <span className="text-slate-500 font-mono text-xs ml-2">({value})</span>
      </div>
    )
  }

  return (
    <div ref={wrapRef} className="relative">
      <input
        type="text"
        value={acik ? q : secili ? `${secili.ad_soyad} (${secili.sicil_no})` : q}
        onChange={e => {
          setQ(e.target.value)
          setAcik(true)
          if (!e.target.value) onChange('')
        }}
        onFocus={() => {
          setAcik(true)
          setQ('')
        }}
        placeholder={placeholder}
        required={required && !value}
        className={`w-full h-[42px] px-3 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-500 ${
          belirgin
            ? 'border-2 border-slate-500 bg-white text-slate-900 font-medium shadow-sm'
            : 'border border-slate-300'
        }`}
        autoComplete="off"
      />
      {acik && filtre.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-56 overflow-auto rounded-lg border border-slate-300 bg-white shadow-lg text-sm">
          {filtre.map(p => (
            <li key={p.sicil_no}>
              <button
                type="button"
                className="w-full text-left px-3 py-2.5 hover:bg-slate-100 border-b border-slate-100 last:border-0"
                onClick={() => {
                  onChange(p.sicil_no)
                  setQ('')
                  setAcik(false)
                }}
              >
                <span className="font-semibold text-slate-900">{p.ad_soyad}</span>
                <span className="text-slate-700 font-mono text-xs ml-2">{p.sicil_no}</span>
                {p.alt ? (
                  <div className={`text-xs truncate mt-0.5 ${belirgin ? 'text-slate-700 font-medium' : 'text-slate-500'}`}>
                    {p.alt}
                  </div>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
