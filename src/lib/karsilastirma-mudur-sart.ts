import { unvanMuduruMi } from '@/lib/kazanc-mudur-th-overlay'
import { unvanBelediyeBaskanYardimcisiMi } from '@/lib/kazanc-ozel-kalem'

/**
 * Karşılaştırma ekranı — müdür kıyası için GY Yönetmeliği md. 7 öğrenim şartı uyarısı.
 * Hesap yine yapılır; atama/sınav Intrada’da doğrulanmaz.
 *
 * Kaynak: Belediye ve Bağlı Kuruluşları … Görevde Yükselme ve Unvan Değişikliği
 * Esaslarına Dair Yönetmelik md. 7/a: fakülte veya en az dört yıllık yüksekokul.
 */

/** Lisans / YL / doktora (4 yıl+); önlisans sayılmaz. */
export function karsilastirmaOgrenimLisansVeUstuMu(ogrenimTuru: string | null | undefined): boolean {
  const t = String(ogrenimTuru ?? '').trim()
  if (!t) return false
  if (/doktora|phd/i.test(t)) return true
  if (/y[uü]ksek\s*lisans|master|tezli|tezsiz/i.test(t)) return true
  if (/[oö]n\s*lisans|önlisans/i.test(t)) return false
  if (/lisans/i.test(t)) return true
  if (/fak[uü]lte|y[uü]ksek\s*okul|m[uü]hendis|mimar/i.test(t)) return true
  return false
}

export function karsilastirmaMudurKiyasMi(unvanAdi: string | null | undefined): boolean {
  return unvanMuduruMi(unvanAdi) || unvanBelediyeBaskanYardimcisiMi(unvanAdi)
}

/**
 * Müdür / BBY kıyasında uyarı metinleri (hesabı engellemez).
 * Dönüş: birleşik uyarı veya null.
 */
export function karsilastirmaMudurSartUyari(input: {
  kiyasUnvanAdi: string | null | undefined
  ogrenimTuru: string | null | undefined
  /** 4. dereceye çekildiyse bilgilendirme */
  dereceDortNotu?: string | null
}): string | null {
  if (!karsilastirmaMudurKiyasMi(input.kiyasUnvanAdi)) return null

  const uyari: string[] = []
  if (!karsilastirmaOgrenimLisansVeUstuMu(input.ogrenimTuru)) {
    uyari.push(
      'Müdür kıyası: mevzuatta fakülte / en az 4 yıllık yüksekokul (lisans) şartı vardır; kayıtlı öğrenim bunu karşılamıyor görünüyor.',
    )
  }
  if (input.dereceDortNotu) uyari.push(input.dereceDortNotu)
  uyari.push(
    'Görevde yükselme sınavı, alt görev ve toplam hizmet süresi bu ekranda doğrulanmaz; tutarlar senaryo kıyasıdır.',
  )
  return uyari.join(' ')
}

/**
 * Müdür kıyasında KHA veya kadro derecesi 4’ün altında (5, 6, …) ise
 * kazanç tanımı 4. dereceden okunur.
 */
export function karsilastirmaMudurKazancDerecesi(input: {
  kiyasUnvanAdi: string | null | undefined
  khaDerece: number
  kadroDerecesi: string | null | undefined
}): { derece: number; dortNotu: string | null } {
  if (!karsilastirmaMudurKiyasMi(input.kiyasUnvanAdi)) {
    return { derece: input.khaDerece, dortNotu: null }
  }
  const kadro = Number.parseInt(String(input.kadroDerecesi ?? '').trim(), 10)
  const khaAltinda = Number.isFinite(input.khaDerece) && input.khaDerece > 4
  const kadroAltinda = Number.isFinite(kadro) && kadro > 4
  if (!khaAltinda && !kadroAltinda) {
    return { derece: input.khaDerece, dortNotu: null }
  }
  const parcalar: string[] = []
  if (khaAltinda) parcalar.push(`KHA ${input.khaDerece}`)
  if (kadroAltinda) parcalar.push(`kadro ${kadro}`)
  return {
    derece: 4,
    dortNotu: `${parcalar.join(' ve ')} 4. derecenin altında olduğu için müdür kıyası 4. derece kazanç tanımından hesaplandı.`,
  }
}
