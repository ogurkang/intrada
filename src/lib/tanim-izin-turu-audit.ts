import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_IZIN_TURU_ALAN_ETIKETLERI: Record<string, string> = {
  tur_adi: 'Tür Adı',
  kod: 'Kod',
  izin_hakki_kullanimi: 'İzin Hakkı Kullanımı',
  durum: 'Durum',
}

const SNAPSHOT_ALANLARI = ['tur_adi', 'kod', 'izin_hakki_kullanimi', 'durum']

export const tanimIzinTuruAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_IZIN_TURU_ALAN_ETIKETLERI)

export const tanimIzinTuruAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimIzinTuruAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}