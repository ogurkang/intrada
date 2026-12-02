/**
 * Türkçe başlık yazımı: her kelimenin ilk harfi büyük, kalanı küçük (tr-TR).
 * Örn. "ALI veli" → "Ali Veli", "ığdır" → "Iğdır", "İSTANBUL" → "İstanbul".
 */

import type { Json } from '@/types/database'

function trBaslikTekParca(parca: string): string {
  if (!parca) return parca
  const lower = parca.toLocaleLowerCase('tr-TR')
  return lower.charAt(0).toLocaleUpperCase('tr-TR') + lower.slice(1)
}

function trBaslikKelime(kelime: string): string {
  if (!kelime) return kelime
  if (kelime.includes('-')) {
    return kelime.split('-').map(trBaslikTekParca).join('-')
  }
  return trBaslikTekParca(kelime)
}

/**
 * Yazarken: boşluk/tire korunur (trim yok); Caps Lock açıkken bile her kelime başlık yazımına döner.
 */
export function trBaslikYazimYazarken(raw: string): string {
  const s = String(raw ?? '')
  let out = ''
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (/\s/.test(ch) || ch === '-') {
      out += ch
      i += 1
      continue
    }
    let j = i + 1
    while (j < s.length && !/\s/.test(s[j]) && s[j] !== '-') j += 1
    out += trBaslikTekParca(s.slice(i, j))
    i = j
  }
  return out
}

/** Kayıt / blur: boşlukları sadeleştirir; her kelimeyi Türkçe başlık biçimine çevirir. */
export function trBaslikYazim(raw: string): string {
  const collapsed = String(raw ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!collapsed) return ''
  return collapsed.split(' ').map(trBaslikKelime).join(' ')
}

/** trim sonrası boşsa null. */
export function trBaslikYazimNullable(raw: string | null | undefined): string | null {
  if (raw == null) return null
  const t = trBaslikYazim(String(raw))
  return t || null
}

const COCUK_BASLIK_ALANLARI = ['ad_soyad', 'baba_adi', 'ana_adi'] as const

/** aile_bildirimi.cocuklar_json içindeki ad alanlarını başlık yazımına çevirir. */
export function trBaslikCocuklarJson(cocuklar: unknown): Json {
  if (!Array.isArray(cocuklar)) return (cocuklar ?? []) as Json
  return cocuklar.map(c => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return c as Json
    const o: Record<string, Json | undefined> = { ...(c as Record<string, Json | undefined>) }
    for (const k of COCUK_BASLIK_ALANLARI) {
      if (k in o && o[k] != null) {
        o[k] = trBaslikYazimNullable(String(o[k]))
      }
    }
    return o as Json
  })
}
