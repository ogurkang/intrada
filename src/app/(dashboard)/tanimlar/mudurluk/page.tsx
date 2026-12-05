import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import MudurlukTanimClient from '@/components/tanimlar/MudurlukTanimClient'
import { mudurlukEkle, mudurlukGuncelle, mudurlukToggleAktif } from './actions'
import type { Tables } from '@/types/database'
import type { MudurlukYerleskeEsleme } from '@/components/tanimlar/MudurlukTanimClient'
import { mudurlukEslesmeBaz, mudurlukBazTamEslesir } from '@/lib/organizasyon-birim'

type MudurlukRow = Tables<'tanim_mudurluk'>

const KADRO_DURUMU_ETIKET: Record<string, string> = {
  diger: 'Diğer',
  idari: 'İdari',
  zorunlu: 'Zorunlu',
}

export type MudurlukKayit = MudurlukRow & {
  yerleske_eslemeleri: MudurlukYerleskeEsleme[]
  yerleske_adi_goster: string
  /** Eşleşen müdür unvanındaki Kadro Durumu (kadro_turu). */
  kadro_durumu: string | null
  kadro_durumu_etiket: string
}

type YerleskeLinkRow = {
  yerleske_adresi_id: number
  konum: string
  tanim_yerleske_adresi: { yerleske_adi: string } | null
}

function yerleskeGosterim(links: YerleskeLinkRow[]): string {
  if (links.length === 0) return '—'
  return links
    .map(l => {
      const ad = l.tanim_yerleske_adresi?.yerleske_adi
      if (!ad) return null
      const konum = l.konum === 'Dış' ? 'Dış' : l.konum === 'İç' ? 'İç' : l.konum
      return `${ad} (${konum})`
    })
    .filter((s): s is string => !!s)
    .join(', ')
}

export default async function MudurlukPage() {
  const supabase = await createClient()

  const [{ data, error }, { data: yerleskeRaw }, { data: unvanRaw }] = await Promise.all([
    supabase
      .from('tanim_mudurluk')
      .select(`
        *,
        tanim_mudurluk_yerleske (
          yerleske_adresi_id,
          konum,
          tanim_yerleske_adresi ( yerleske_adi )
        )
      `)
      .order('mudurluk_adi'),
    supabase
      .from('tanim_yerleske_adresi')
      .select('id, yerleske_adi')
      .eq('aktif', true)
      .order('yerleske_adi'),
    supabase
      .from('tanim_unvan')
      .select('unvan_adi, kadro_turu')
      .eq('aktif', true),
  ])

  const unvanKadroByBaz = new Map<string, string>()
  for (const u of unvanRaw ?? []) {
    const tur = String(u.kadro_turu ?? '').trim()
    if (!tur) continue
    const baz = mudurlukEslesmeBaz(u.unvan_adi)
    if (!baz) continue
    if (!unvanKadroByBaz.has(baz)) unvanKadroByBaz.set(baz, tur)
  }

  function kadroDurumuBul(mudurlukAdi: string): string | null {
    const baz = mudurlukEslesmeBaz(mudurlukAdi)
    if (!baz) return null
    for (const [k, v] of unvanKadroByBaz) {
      if (mudurlukBazTamEslesir(baz, k)) return v
    }
    return null
  }

  const kayitlar: MudurlukKayit[] = (data ?? []).map((row) => {
    const { tanim_mudurluk_yerleske, ...rest } = row as typeof row & {
      tanim_mudurluk_yerleske?: YerleskeLinkRow[]
    }
    const links = (tanim_mudurluk_yerleske ?? []) as YerleskeLinkRow[]
    const yerleske_eslemeleri: MudurlukYerleskeEsleme[] = links
      .filter(l => l.tanim_yerleske_adresi?.yerleske_adi)
      .map(l => ({
        yerleske_adresi_id: l.yerleske_adresi_id,
        yerleske_adi: l.tanim_yerleske_adresi!.yerleske_adi,
        konum: l.konum === 'Dış' ? 'Dış' : 'İç',
      }))
    const kadro_durumu = kadroDurumuBul(rest.mudurluk_adi)
    return {
      ...rest,
      yerleske_eslemeleri,
      yerleske_adi_goster: yerleskeGosterim(links),
      kadro_durumu,
      kadro_durumu_etiket: kadro_durumu
        ? (KADRO_DURUMU_ETIKET[kadro_durumu] ?? kadro_durumu)
        : '—',
    }
  })

  const yerleskeSecenekleri = (yerleskeRaw ?? []).map(y => ({
    id: y.id,
    label: y.yerleske_adi,
  }))

  const ids = kayitlar.map(r => String(r.id))
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(supabase, 'tanim_mudurluk', ids)

  return (
    <>
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          Veri yüklenirken hata: {error.message}
        </div>
      )}
      <MudurlukTanimClient
        data={kayitlar}
        auditLoglarByRefId={auditLoglarByRefId}
        yerleskeSecenekleri={yerleskeSecenekleri}
        onAdd={mudurlukEkle}
        onUpdate={mudurlukGuncelle}
        onToggle={mudurlukToggleAktif}
      />
    </>
  )
}
