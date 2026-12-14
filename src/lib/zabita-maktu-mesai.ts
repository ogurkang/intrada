import { trNormalize } from '@/lib/turkce-search'

/**
 * 5393/51 + yılı bütçe (K) cetveli: zabıta/itfaiye maktu fazla çalışma üst sınırı.
 * Adapazarı, Sakarya büyükşehir ilçe belediyesi olduğundan
 * «Ankara–İstanbul–İzmir dışındaki diğer büyükşehir sınırları» dilimi uygulanır
 * (ÇŞİDB Yerel Yönetimler GM görüşü; nüfus dilimi değil).
 *
 * Kaynak: 2025 (K) cetveli 3.129 TL; 2026 (K) cetveli 4.045 TL
 * (mevzuatinyeri.com — 2026 maktu fazla çalışma ücretleri).
 */
const ADAPAZARI_BUYUKSEHIR_ILCE_UST: Record<number, number> = {
  2025: 3129,
  2026: 4045,
}

/** Meclis üst sınırı aşamaz; Intrada karşılaştırmada üst sınır kullanılır. */
export function adapazariZabitaMaktuMesaiTutar(tarihIso?: string | null): number {
  const yil = (() => {
    const t = String(tarihIso ?? '').trim().slice(0, 4)
    const n = Number.parseInt(t, 10)
    if (Number.isFinite(n) && n >= 2020) return n
    return new Date().getFullYear()
  })()
  if (ADAPAZARI_BUYUKSEHIR_ILCE_UST[yil] != null) return ADAPAZARI_BUYUKSEHIR_ILCE_UST[yil]
  // Bilinmeyen yıl: en son bilinen dilim
  const yillar = Object.keys(ADAPAZARI_BUYUKSEHIR_ILCE_UST)
    .map(Number)
    .sort((a, b) => a - b)
  if (yil < yillar[0]) return ADAPAZARI_BUYUKSEHIR_ILCE_UST[yillar[0]]
  return ADAPAZARI_BUYUKSEHIR_ILCE_UST[yillar[yillar.length - 1]]
}

/** Zabıta Memuru / Amiri / Komiseri (müdür vb. hariç). */
export function zabitaMaktuMesaiUnvanMi(unvanAdi: string | null | undefined): boolean {
  const u = trNormalize(unvanAdi ?? '')
  if (!u) return false
  if (!u.includes('zabita')) return false
  if (u.includes('mudur')) return false
  if (u.includes('destek') || u.includes('sefreter') || u.includes('sekreter')) return false
  return (
    u.includes('memur') ||
    u.includes('amir') ||
    u.includes('komiser')
  )
}

export type ZabitaMaktuMesaiFark = {
  tutar: number
  yil: number
  mevcut: boolean
  kiyaslanan: boolean
  /** kıyas − mevcut; ikisi de yoksa null */
  tlFark: number | null
  etiket: string
}

export function zabitaMaktuMesaiFarki(input: {
  mevcutUnvanAdi: string | null | undefined
  kiyasUnvanAdi: string | null | undefined
  tarihIso?: string | null
}): ZabitaMaktuMesaiFark | null {
  const mevcut = zabitaMaktuMesaiUnvanMi(input.mevcutUnvanAdi)
  const kiyaslanan = zabitaMaktuMesaiUnvanMi(input.kiyasUnvanAdi)
  if (!mevcut && !kiyaslanan) return null

  const yil = (() => {
    const t = String(input.tarihIso ?? '').trim().slice(0, 4)
    const n = Number.parseInt(t, 10)
    if (Number.isFinite(n) && n >= 2020) return n
    return new Date().getFullYear()
  })()
  const tutar = adapazariZabitaMaktuMesaiTutar(input.tarihIso)
  const mM = mevcut ? tutar : 0
  const mK = kiyaslanan ? tutar : 0
  return {
    tutar,
    yil,
    mevcut,
    kiyaslanan,
    tlFark: excelRound2(mK - mM),
    etiket: `Zabıta maktu mesai (üst sınır ${tutar.toLocaleString('tr-TR')} TL · ${yil})`,
  }
}

function excelRound2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
