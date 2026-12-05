import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_MUDURLUK_ALAN_ETIKETLERI: Record<string, string> = {
  mudurluk_adi: 'Müdürlük Adı',
  tehlike_sinifi: 'Tehlike Sınıfı',
  zorunlu_mu: 'Zorunlu mu',
  yerleske_eslemeleri: 'Yerleşkeler',
  aktif: 'Durum',
}

export const tanimMudurlukAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_MUDURLUK_ALAN_ETIKETLERI)

export const tanimMudurlukAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimMudurlukAuditSnapshot(
  row: Record<string, unknown>,
  yerleskeEslemeleriMetni = '',
): Record<string, unknown> {
  const snap = tanimGenericAuditSnapshot(row, ['mudurluk_adi', 'tehlike_sinifi', 'zorunlu_mu', 'aktif'])
  snap.yerleske_eslemeleri = yerleskeEslemeleriMetni
  return snap
}