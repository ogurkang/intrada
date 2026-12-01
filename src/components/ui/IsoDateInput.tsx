'use client'

import { useEffect, useRef } from 'react'

type Props = {
  value: string
  onChange: (isoYmd: string) => void
  name?: string
  className?: string
  disabled?: boolean
  required?: boolean
  id?: string
}

/**
 * Chrome/Edge’de kontrollü type="date" yıl yazılırken ara değerde value="" gelince
 * React alanı sıfırlıyor / imleç kayboluyor. Odakliyken DOM ezilmez; yalnızca tam
 * ISO tarih state’e yazılır, boşaltma blur’da işlenir.
 */
export default function IsoDateInput({
  value,
  onChange,
  name,
  className,
  disabled,
  required,
  id,
}: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const lastDisari = useRef(value || '')
  const odakli = useRef(false)

  useEffect(() => {
    const next = value || ''
    if (next === lastDisari.current) return
    lastDisari.current = next
    const el = ref.current
    if (!el) return
    if (odakli.current || document.activeElement === el) return
    if (el.value !== next) el.value = next
  }, [value])

  return (
    <input
      ref={ref}
      id={id}
      name={name}
      type="date"
      className={className}
      disabled={disabled}
      required={required}
      defaultValue={value || ''}
      onFocus={() => {
        odakli.current = true
      }}
      onChange={e => {
        const v = e.target.value
        // Ara yazımda tarayıcı "" döner; state’e yazma (yıl “2” / imleç kaybolmasın)
        if (v === '') return
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return
        lastDisari.current = v
        onChange(v)
      }}
      onBlur={e => {
        odakli.current = false
        const v = e.target.value
        if (v === lastDisari.current) return
        if (v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v)) {
          lastDisari.current = v
          onChange(v)
        }
      }}
    />
  )
}
