import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_TATIL_ALAN_ETIKETLERI: Record<string, string> = {
  tatil_adi: 'Tatil Adı',
  tatil_turu: 'Tatil Türü',
  tatil_yapisi: 'Tatil Yapısı',
  tatil_baslangici: 'Başlangıç',
  tatil_bitisi: 'Bitiş',
  durum: 'Durum',
}

const SNAPSHOT_ALANLARI = [
  'tatil_adi',
  'tatil_turu',
  'tatil_yapisi',
  'tatil_baslangici',
  'tatil_bitisi',
  'durum',
]

export const tanimTatilAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_TATIL_ALAN_ETIKETLERI)

export const tanimTatilAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimTatilAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}