import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_UNVAN_ALAN_ETIKETLERI: Record<string, string> = {
  sira_no: 'Sıra No',
  unvan_kodu: 'Unvan Kodu',
  unvan_adi: 'Unvan Adı',
  sinif_adi: 'Sınıf',
  arazi: 'Arazi',
  destek_yardimci_birim: 'Destek/Yardımcı Birim',
  mudur_mu: 'Müdür mü',
  kadro_turu: 'Kadro Türü',
  kat_sayi: 'Kat Sayı',
  aktif: 'Durum',
}

const SNAPSHOT_ALANLARI = [
  'sira_no',
  'unvan_kodu',
  'unvan_adi',
  'sinif_adi',
  'arazi',
  'destek_yardimci_birim',
  'mudur_mu',
  'kadro_turu',
  'kat_sayi',
  'aktif',
]

const KADRO_TURU_ETIKET: Record<string, string> = {
  diger: 'Diğer',
  idari: 'İdari',
  zorunlu: 'Zorunlu',
}

export const tanimUnvanAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_UNVAN_ALAN_ETIKETLERI)

export function tanimUnvanAuditDegerGoster(alan: string, deger: unknown): string {
  if (alan === 'kadro_turu' && deger != null && deger !== '') {
    return KADRO_TURU_ETIKET[String(deger)] ?? String(deger)
  }
  return tanimGenericAuditDegerGoster(alan, deger)
}

export function tanimUnvanAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}