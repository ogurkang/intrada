'use client'

import { trBaslikYazim, trBaslikYazimYazarken } from '@/lib/tr-baslik-yazim'

type MetinEl = HTMLInputElement | HTMLTextAreaElement

function imlecKoruyarakYaz(el: MetinEl, sonraki: string): void {
  if (sonraki === el.value) return
  const start = el.selectionStart
  const end = el.selectionEnd
  el.value = sonraki
  if (start == null || end == null) return
  try {
    el.setSelectionRange(start, end)
  } catch {
    /* bazı input türlerinde selection yok */
  }
}

/** Uncontrolled: her tuşta / yapıştırmada başlık yazımı (Caps Lock etkisiz). */
export function baslikYazimInput(e: { currentTarget: MetinEl }): void {
  const el = e.currentTarget
  imlecKoruyarakYaz(el, trBaslikYazimYazarken(el.value))
}

/** Uncontrolled blur: boşluk sadeleştirerek nihai başlık yazımı. */
export function baslikYazimBlur(e: { currentTarget: MetinEl }): void {
  const el = e.currentTarget
  const n = trBaslikYazim(el.value)
  if (n !== el.value) el.value = n
}

/**
 * Controlled input: değeri başlık yazımına çevirir, imleci korur.
 * `apply` state güncellemesini yapar.
 */
export function baslikYazimControlledChange(
  e: { currentTarget: MetinEl },
  apply: (value: string) => void,
): void {
  const el = e.currentTarget
  const pos = el.selectionStart
  const n = trBaslikYazimYazarken(el.value)
  apply(n)
  if (pos == null) return
  requestAnimationFrame(() => {
    try {
      el.setSelectionRange(pos, pos)
    } catch {
      /* */
    }
  })
}
