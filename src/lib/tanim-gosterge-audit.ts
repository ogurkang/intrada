import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
  tanimGenericAuditSnapshot,
} from '@/lib/tanim-generic-audit'

export const TANIM_GOSTERGE_ALAN_ETIKETLERI: Record<string, string> = {
  derece: 'Derece',
  kademe: 'Kademe',
  gosterge: 'Gösterge',
  aktif: 'Durum',
}

const SNAPSHOT_ALANLARI = ['derece', 'kademe', 'gosterge', 'aktif']

export const tanimGostergeAuditDiffSatirlari = tanimGenericAuditDiffSatirlari(TANIM_GOSTERGE_ALAN_ETIKETLERI)

export const tanimGostergeAuditDegerGoster = tanimGenericAuditDegerGoster

export function tanimGostergeAuditSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return tanimGenericAuditSnapshot(row, SNAPSHOT_ALANLARI)
}