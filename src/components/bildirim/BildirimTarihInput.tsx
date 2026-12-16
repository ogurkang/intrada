'use client'

import { ggAayyyyToIso } from '@/lib/tarih'

const VARSAYILAN_SINIF =
  'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'

function isoNormalize(raw: string): string {
  const v = String(raw ?? '').trim()
  if (!v) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  return ggAayyyyToIso(v) || ''
}

/** Bildirim formları — derece-yükseltme ile aynı native date girişi (YYYY-MM-DD). */
export default function BildirimTarihInput({
  label,
  value,
  onChange,
  min = '1950-01-01',
  className,
  disabled,
}: {
  label?: string
  value: string
  onChange: (iso: string) => void
  min?: string
  className?: string
  disabled?: boolean
}) {
  return (
    <div>
      {label ? (
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      ) : null}
      <input
        type="date"
        min={min}
        value={value || ''}
        disabled={disabled}
        onChange={e => {
          const v = e.target.value
          if (!v) {
            onChange('')
            return
          }
          onChange(isoNormalize(v))
        }}
        className={className ?? VARSAYILAN_SINIF}
      />
    </div>
  )
}
