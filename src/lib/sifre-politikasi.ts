/**
 * Yeni şifre: tam 6 karakter; yalnızca Latin harf (A–Z, a–z) ve rakam (0–9).
 * Özel karakter, boşluk veya Türkçe harf yok (Türkçe klavye ile yazılan ı, ş vb. kabul edilmez).
 * Supabase Auth da en az 6 karakter ister; uygulama kuralı bununla hizalıdır.
 */
export const SIFRE_MIN_UZUNLUK = 6
export const SIFRE_MAX_UZUNLUK = 6

/** Sadece ASCII harf + rakam, uzunluk min–max (trim sonrası) */
const SIFRE_REGEX = /^[A-Za-z0-9]+$/

export function yeniSifreNormalize(sifre: string): string {
  return String(sifre ?? '').trim()
}

export function yeniSifreGecerliMi(sifre: string): boolean {
  const t = yeniSifreNormalize(sifre)
  if (t.length < SIFRE_MIN_UZUNLUK || t.length > SIFRE_MAX_UZUNLUK) return false
  return SIFRE_REGEX.test(t)
}

export function yeniSifreHataMetni(): string {
  return 'Şifre 6 karakter olmalı; yalnızca harf (A–Z, a–z) ve rakam (0–9). Boşluk ve özel karakter kullanılamaz.'
}

/** Auth / tarayıcı İngilizce şifre hatalarını Türkçeye çevirir. */
export function authSifreHataTurkce(mesaj: string | null | undefined): string {
  const m = String(mesaj ?? '').trim()
  if (!m) return 'Şifre kaydedilemedi. Lütfen tekrar deneyin.'
  const low = m.toLowerCase()
  if (
    low.includes('at least 6') ||
    low.includes('least 6 character') ||
    low.includes('minimum 6') ||
    low.includes('password should be at least')
  ) {
    return yeniSifreHataMetni()
  }
  if (low.includes('password') && (low.includes('weak') || low.includes('too short') || low.includes('length'))) {
    return yeniSifreHataMetni()
  }
  if (low.includes('password') && low.includes('same')) {
    return 'Yeni şifre mevcut şifrenizle aynı olamaz.'
  }
  return m
}
