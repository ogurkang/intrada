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
}): string | null {
  if (!karsilastirmaMudurKiyasMi(input.kiyasUnvanAdi)) return null

  const uyari: string[] = []
  if (!karsilastirmaOgrenimLisansVeUstuMu(input.ogrenimTuru)) {
    uyari.push(
      'Müdür kıyası: mevzuatta fakülte / en az 4 yıllık yüksekokul (lisans) şartı vardır; kayıtlı öğrenim bunu karşılamıyor görünüyor.',
    )
  }
  uyari.push(
    'Görevde yükselme sınavı, alt görev ve toplam hizmet süresi bu ekranda doğrulanmaz; tutarlar senaryo kıyasıdır.',
  )
  return uyari.join(' ')
}
