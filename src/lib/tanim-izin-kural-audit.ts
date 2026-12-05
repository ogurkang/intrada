import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_IZIN_KURAL_ALAN_ETIKETLERI: Record<string, string> = {
  statu: 'Statü',
  cumartesi: 'Cumartesi',
  pazar: 'Pazar',
  haftaici_tatil: 'Hafta İçi Tatil',
  tatil_haftasonu: 'Tatil Hafta Sonu',
  durum: 'Durum',
}

const SNAPSHOT_ALANLARI = ['statu', 'cumartesi', 'pazar', 'haftaici_tatil', 'tatil_haftasonu', 'durum']

export const tanimIzinKuralAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_IZIN_KURAL_ALAN_ETIKETLERI)

export const tanimIzinKuralAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimIzinKuralAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}