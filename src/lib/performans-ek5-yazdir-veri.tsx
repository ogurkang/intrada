'use client'

import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import PerformansEk5FormIcerik from '@/components/performans/PerformansEk5FormIcerik'
import { performansEk5Yazdir } from '@/lib/performans-ek5-print'
import type { PerformansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'

const ROOT_ID = 'performans-ek5-yazdir-gecici'

function imglerHazir(el: HTMLElement): Promise<void> {
  const imgs = Array.from(el.querySelectorAll('img'))
  if (!imgs.length) return Promise.resolve()
  return Promise.all(
    imgs.map(
      img =>
        new Promise<void>(resolve => {
          if (img.complete) {
            resolve()
            return
          }
          img.onload = () => resolve()
          img.onerror = () => resolve()
        }),
    ),
  ).then(() => undefined)
}

/** Önizlemedeki Yazdır ile aynı HTML/CSS/ölçek yapısı — tek A4 */
export async function performansEk5YazdirVeri(veri: PerformansEk5OnizleVeri): Promise<void> {
  const eski = document.getElementById(ROOT_ID)?.parentElement
  if (eski) eski.remove()

  const host = document.createElement('div')
  // Görünmez ama layout hesaplanabilsin (opacity:0 + offscreen print’i boş bırakabiliyordu)
  host.style.cssText =
    'position:fixed;left:0;top:0;width:720px;z-index:-1;pointer-events:none;visibility:hidden'
  document.body.appendChild(host)

  const root = createRoot(host)
  flushSync(() => {
    root.render(<PerformansEk5FormIcerik veri={veri} rootId={ROOT_ID} />)
  })

  const el = document.getElementById(ROOT_ID)
  if (!el) {
    root.unmount()
    host.remove()
    throw new Error('Ek-5 formu oluşturulamadı.')
  }

  await imglerHazir(el)
  await new Promise<void>(r => requestAnimationFrame(() => r()))
  performansEk5Yazdir(el)

  setTimeout(() => {
    root.unmount()
    host.remove()
  }, 1500)
}
