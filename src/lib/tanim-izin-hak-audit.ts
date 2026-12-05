import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_IZIN_HAK_ALAN_ETIKETLERI: Record<string, string> = {
  statu: 'Statü',
  hak_edilen_gun: 'Hak Edilen Gün',
  en_az: 'En Az',
  en_cok: 'En Çok',
  gecerlilik_suresi_yil: 'Geçerlilik Süresi (Yıl)',
  durum: 'Durum',
}

const SNAPSHOT_ALANLARI = ['statu', 'hak_edilen_gun', 'en_az', 'en_cok', 'gecerlilik_suresi_yil', 'durum']

export const tanimIzinHakAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_IZIN_HAK_ALAN_ETIKETLERI)

export const tanimIzinHakAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimIzinHakAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}