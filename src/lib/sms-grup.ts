import type { SupabaseClient } from '@supabase/supabase-js'

export interface SmsGrup {
  id: number
  ad: string
  aciklama: string | null
  uyeler: string[]
}

const FIRMA_UYE_PREFIX = 'sms_grup_uye_firma:'

function parseFirmaUyeler(deger: string | null | undefined): string[] {
  if (!deger) return []
  try {
    const parsed = JSON.parse(deger) as unknown
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.map(s => String(s).trim()).filter(Boolean))]
  } catch {
    return []
  }
}

export async function fetchSmsGruplari(supabase: SupabaseClient): Promise<SmsGrup[]> {
  const [{ data: grupRaw }, { data: uyeRaw }, { data: ayarRaw }] = await Promise.all([
    supabase.from('iletisim_sms_grup').select('id, ad, aciklama').order('ad'),
    supabase.from('iletisim_sms_grup_uye').select('grup_id, sicil_no'),
    supabase.from('uygulama_ayar').select('anahtar, deger').like('anahtar', `${FIRMA_UYE_PREFIX}%`),
  ])

  const uyelerByGrup = new Map<number, string[]>()
  for (const u of uyeRaw ?? []) {
    const list = uyelerByGrup.get(u.grup_id) ?? []
    list.push(String(u.sicil_no))
    uyelerByGrup.set(u.grup_id, list)
  }

  for (const a of ayarRaw ?? []) {
    const idStr = String(a.anahtar ?? '').slice(FIRMA_UYE_PREFIX.length)
    const grupId = Number(idStr)
    if (!Number.isFinite(grupId)) continue
    const ekstra = parseFirmaUyeler(a.deger)
    if (!ekstra.length) continue
    const list = uyelerByGrup.get(grupId) ?? []
    for (const s of ekstra) {
      if (!list.includes(s)) list.push(s)
    }
    uyelerByGrup.set(grupId, list)
  }

  return (grupRaw ?? []).map(g => ({
    id: g.id,
    ad: g.ad,
    aciklama: g.aciklama ?? null,
    uyeler: uyelerByGrup.get(g.id) ?? [],
  }))
}
