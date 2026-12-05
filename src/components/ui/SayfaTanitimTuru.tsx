'use client'

import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

export type TanitimAdimi = {
  /** `data-tur="..."` değeri */
  hedef: string
  baslik: string
  metin: string
}

type Rect = { top: number; left: number; width: number; height: number }

const PAD = 10

function hedefRect(hedef: string): Rect | null {
  if (typeof document === 'undefined') return null
  const el = document.querySelector(`[data-tur="${hedef}"]`) as HTMLElement | null
  if (!el) return null
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/**
 * Etkileşimli sayfa tanıtım turu.
 * Hedef alan net; geri kalan karartılır ve hafif flu.
 * Atla / İleri / Tamamla; adım sayacı; yeniden açılabilir.
 */
export default function SayfaTanitimTuru({
  acik,
  adimlar,
  adimIndex,
  onAdim,
  onKapat,
}: {
  acik: boolean
  adimlar: TanitimAdimi[]
  adimIndex: number
  onAdim: (i: number) => void
  onKapat: () => void
}) {
  const [konumSurum, setKonumSurum] = useState(0)
  const adim = adimlar[adimIndex]
  const son = adimIndex >= adimlar.length - 1

  useLayoutEffect(() => {
    if (!acik || !adim) return
    const el = document.querySelector(`[data-tur="${adim.hedef}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
    const guncelle = () => setKonumSurum(n => n + 1)
    const t = window.setTimeout(guncelle, 320)
    window.addEventListener('resize', guncelle)
    window.addEventListener('scroll', guncelle, true)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('resize', guncelle)
      window.removeEventListener('scroll', guncelle, true)
    }
  }, [acik, adim, adimIndex])

  useEffect(() => {
    if (!acik) return
    const onceki = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKapat()
    }
    document.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = onceki
      document.removeEventListener('keydown', esc)
    }
  }, [acik, onKapat])

  const rect = useMemo(() => {
    if (!acik || !adim) return null
    void konumSurum
    return hedefRect(adim.hedef)
  }, [acik, adim, konumSurum])

  if (!acik || !adim || typeof document === 'undefined') return null

  const hole = rect
    ? {
        top: Math.max(0, rect.top - PAD),
        left: Math.max(0, rect.left - PAD),
        width: rect.width + PAD * 2,
        height: rect.height + PAD * 2,
      }
    : null

  const vw = window.innerWidth
  const vh = window.innerHeight

  let tooltipStyle: CSSProperties = {
    position: 'fixed',
    zIndex: 92,
    width: 'min(22rem, calc(100vw - 2rem))',
  }
  if (hole) {
    const alttaYer = vh - (hole.top + hole.height) > 200
    if (alttaYer) {
      tooltipStyle = { ...tooltipStyle, top: hole.top + hole.height + 12, left: Math.min(Math.max(8, hole.left), vw - 360) }
    } else {
      tooltipStyle = {
        ...tooltipStyle,
        bottom: Math.max(8, vh - hole.top + 12),
        left: Math.min(Math.max(8, hole.left), vw - 360),
      }
    }
  } else {
    tooltipStyle = { ...tooltipStyle, bottom: 24, right: 24 }
  }

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Sayfa tanıtım turu">
      {hole ? (
        <>
          <div
            className="fixed left-0 right-0 top-0 bg-slate-950/55 backdrop-blur-[3px]"
            style={{ height: hole.top }}
            aria-hidden
          />
          <div
            className="fixed left-0 bg-slate-950/55 backdrop-blur-[3px]"
            style={{ top: hole.top, width: hole.left, height: hole.height }}
            aria-hidden
          />
          <div
            className="fixed bg-slate-950/55 backdrop-blur-[3px]"
            style={{
              top: hole.top,
              left: hole.left + hole.width,
              right: 0,
              height: hole.height,
            }}
            aria-hidden
          />
          <div
            className="fixed left-0 right-0 bottom-0 bg-slate-950/55 backdrop-blur-[3px]"
            style={{ top: hole.top + hole.height }}
            aria-hidden
          />
          <div
            className="fixed rounded-xl ring-2 ring-white shadow-[0_0_0_4px_rgba(15,23,42,0.35)] pointer-events-none"
            style={{
              top: hole.top,
              left: hole.left,
              width: hole.width,
              height: hole.height,
              zIndex: 91,
            }}
            aria-hidden
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[3px]" aria-hidden />
      )}

      <div style={tooltipStyle} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xl">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">
          Adım {adimIndex + 1} / {adimlar.length}
        </p>
        <p className="font-medium text-slate-800 mb-1">{adim.baslik}</p>
        <p className="text-sm text-slate-600 mb-4 leading-relaxed">{adim.metin}</p>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onKapat} className="text-sm text-slate-500 hover:text-slate-800 px-1">
            Atla
          </button>
          <div className="flex gap-2">
            {adimIndex > 0 ? (
              <button
                type="button"
                onClick={() => onAdim(adimIndex - 1)}
                className="inline-flex items-center justify-center px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
              >
                Geri
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (son) onKapat()
                else onAdim(adimIndex + 1)
              }}
              className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
            >
              {son ? 'Tamamla' : 'İleri'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
