import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_SIRKET_ALAN_ETIKETLERI: Record<string, string> = {
  sirket_adi: 'Şirket Adı',
  yerleske_eslemeleri: 'Yerleşkeler',
  aktif: 'Durum',
}

export const tanimSirketAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_SIRKET_ALAN_ETIKETLERI)

export const tanimSirketAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimSirketAuditSnapshot(
  row: Record<string, unknown>,
  yerleskeEslemeleriMetni = '',
): Record<string, unknown> {
  const snap = tanimGenericAuditSnapshot(row, ['sirket_adi', 'aktif'])
  snap.yerleske_eslemeleri = yerleskeEslemeleriMetni
  return snap
}