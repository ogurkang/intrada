'use client'

import { trBaslikYazim } from '@/lib/tr-baslik-yazim'

/** Uncontrolled input/textarea blur: değeri Türkçe başlık yazımına çevirir. */
export function baslikYazimBlur(
  e: { currentTarget: HTMLInputElement | HTMLTextAreaElement },
): void {
  const el = e.currentTarget
  const n = trBaslikYazim(el.value)
  if (n !== el.value) el.value = n
}
