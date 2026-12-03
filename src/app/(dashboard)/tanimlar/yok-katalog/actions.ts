'use server'

import { createClient } from '@/lib/supabase/server'

export type YokSecenek = { id: number; adi: string; ekstra?: string | null }

/**
 * @param duzey Atlas düzey filtresi: `LISANS` | `ÖNLISANS`
 * Önlisans/Lisans: ilgili programı olan üniversiteler.
 * Yüksek lisans / doktora için `duzey` vermeyin — tüm YÖK üniversiteleri (Atlas lisansüstü program yayınlamaz).
 */
export async function yokUniversiteAra(
  q: string,
  limit = 40,
  duzey?: string | null,
): Promise<YokSecenek[]> {
  const supabase = await createClient()
  const t = q.trim()

  if (duzey === 'LISANS' || duzey === 'ÖNLISANS' || duzey === 'ONLISANS') {
    let pq = supabase
      .from('yok_program')
      .select('universite_id, yok_universite!inner(id, adi, turu, aktif)')
      .eq('aktif', true)
      .eq('yok_universite.aktif', true)
      .limit(800)
    if (duzey === 'LISANS') {
      pq = pq.ilike('duzey', '%LISANS%').not('duzey', 'ilike', '%ÖNL%').not('duzey', 'ilike', '%ONL%')
    } else {
      pq = pq.or('duzey.ilike.%ÖNL%,duzey.ilike.%ONL%')
    }
    if (t) pq = pq.ilike('yok_universite.adi', `%${t}%`)
    const { data, error } = await pq
    if (error) throw new Error(error.message)
    const map = new Map<number, YokSecenek>()
    for (const row of data ?? []) {
      const u = row.yok_universite as unknown as { id: number; adi: string; turu: string | null }
      if (u?.id != null && !map.has(u.id)) map.set(u.id, { id: u.id, adi: u.adi, ekstra: u.turu })
    }
    return [...map.values()]
      .sort((a, b) => a.adi.localeCompare(b.adi, 'tr'))
      .slice(0, limit)
  }

  let query = supabase
    .from('yok_universite')
    .select('id, adi, turu')
    .eq('aktif', true)
    .order('adi')
    .limit(limit)
  if (t) query = query.ilike('adi', `%${t}%`)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []).map(r => ({ id: r.id, adi: r.adi, ekstra: r.turu }))
}

/**
 * Akademik birimler. `duzey` verilirse yalnız o düzeyde programı olan birimler döner
 * (ör. Lisans → MYO gelmez; MYO 2547’ye göre önlisans verir).
 */
export async function yokBirimListele(
  universiteId: number,
  q = '',
  limit = 80,
  duzey?: string | null,
): Promise<YokSecenek[]> {
  const supabase = await createClient()
  const t = q.trim()

  if (duzey === 'LISANS' || duzey === 'ÖNLISANS' || duzey === 'ONLISANS') {
    let pq = supabase
      .from('yok_program')
      .select('akademik_birim_id, yok_akademik_birim!inner(id, adi, turu, aktif)')
      .eq('universite_id', universiteId)
      .eq('aktif', true)
      .eq('yok_akademik_birim.aktif', true)
      .not('akademik_birim_id', 'is', null)
      .limit(800)
    if (duzey === 'LISANS') {
      pq = pq.ilike('duzey', '%LISANS%').not('duzey', 'ilike', '%ÖNL%').not('duzey', 'ilike', '%ONL%')
    } else {
      pq = pq.or('duzey.ilike.%ÖNL%,duzey.ilike.%ONL%')
    }
    if (t) pq = pq.ilike('yok_akademik_birim.adi', `%${t}%`)
    const { data, error } = await pq
    if (error) throw new Error(error.message)
    const map = new Map<number, YokSecenek>()
    for (const row of data ?? []) {
      const b = row.yok_akademik_birim as unknown as { id: number; adi: string; turu: string | null }
      if (b?.id != null && !map.has(b.id)) map.set(b.id, { id: b.id, adi: b.adi, ekstra: b.turu })
    }
    return [...map.values()]
      .sort((a, b) => a.adi.localeCompare(b.adi, 'tr'))
      .slice(0, limit)
  }

  let query = supabase
    .from('yok_akademik_birim')
    .select('id, adi, turu')
    .eq('universite_id', universiteId)
    .eq('aktif', true)
    .order('adi')
    .limit(limit)
  if (t) query = query.ilike('adi', `%${t}%`)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []).map(r => ({ id: r.id, adi: r.adi, ekstra: r.turu }))
}

export async function yokProgramListele(opts: {
  universiteId: number
  birimId?: number | null
  q?: string
  limit?: number
  /** `LISANS` | `ÖNLISANS` */
  duzey?: string | null
}): Promise<Array<YokSecenek & { ogrenim_suresi_yil: number | null; duzey: string | null }>> {
  const supabase = await createClient()
  let query = supabase
    .from('yok_program')
    .select('id, adi, ogrenim_suresi_yil, duzey, burs_orani_adi')
    .eq('universite_id', opts.universiteId)
    .eq('aktif', true)
    .order('adi')
    .limit(opts.limit ?? 100)
  if (opts.birimId) query = query.eq('akademik_birim_id', opts.birimId)
  if (opts.duzey === 'LISANS') {
    query = query.ilike('duzey', '%LISANS%').not('duzey', 'ilike', '%ÖNL%').not('duzey', 'ilike', '%ONL%')
  } else if (opts.duzey === 'ÖNLISANS' || opts.duzey === 'ONLISANS') {
    query = query.or('duzey.ilike.%ÖNL%,duzey.ilike.%ONL%')
  }
  const t = (opts.q ?? '').trim()
  if (t) query = query.ilike('adi', `%${t}%`)
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (data ?? []).map(r => ({
    id: r.id,
    adi: r.burs_orani_adi ? `${r.adi} (${r.burs_orani_adi})` : r.adi,
    ekstra: r.duzey,
    ogrenim_suresi_yil: r.ogrenim_suresi_yil,
    duzey: r.duzey,
  }))
}

export async function yokProgramGetir(id: number) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('yok_program')
    .select(
      'id, adi, ogrenim_suresi_yil, duzey, universite_id, akademik_birim_id, yok_universite(adi), yok_akademik_birim(adi)',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return null
  return {
    id: data.id,
    adi: data.adi,
    ogrenim_suresi_yil: data.ogrenim_suresi_yil,
    duzey: data.duzey,
    universite_id: data.universite_id,
    akademik_birim_id: data.akademik_birim_id,
    universite_adi: (data.yok_universite as { adi: string } | null)?.adi ?? null,
    birim_adi: (data.yok_akademik_birim as { adi: string } | null)?.adi ?? null,
  }
}
