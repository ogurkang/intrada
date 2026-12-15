'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { performansSonucMesajBekleyenleriDene } from '@/lib/performans-ik-sms-bildirim'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Sb = any

const PATH = '/performans/tanimlar/sonuc-mesaji'
const HUB = '/performans/tanimlar'

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { supabase, hata: 'Oturum gerekli.' as const, user: null }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { supabase, hata: 'Bu işlem için yetkiniz yok.' as const, user: null }
  return { supabase, hata: null as null, user }
}

export async function performansSonucMesajMetinKaydet(metin: string): Promise<{ hata?: string }> {
  const gate = await requireAdmin()
  if (gate.hata) return { hata: gate.hata }
  const temiz = String(metin ?? '').trim()
  if (!temiz) return { hata: 'Mesaj metni boş olamaz.' }

  const { error } = await (gate.supabase as Sb)
    .from('performans_sms_ayar')
    .update({
      ik_tamamlanma_metin: temiz,
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
  if (error) return { hata: error.message }

  revalidatePath(PATH)
  revalidatePath(HUB)
  return {}
}

export async function performansSonucMesajAliciKaydet(
  siciller: string[],
): Promise<{ hata?: string; kayitSayisi?: number; bekleyenDenenen?: number }> {
  const gate = await requireAdmin()
  if (gate.hata) return { hata: gate.hata }
  const sb = gate.supabase as Sb

  const temiz = Array.from(
    new Set(
      siciller
        .map(s => String(s ?? '').trim())
        .filter(Boolean),
    ),
  )

  const { error: delErr } = await sb.from('performans_sonuc_mesaj_alici').delete().neq('id', 0)
  if (delErr) return { hata: delErr.message }

  if (temiz.length) {
    const payload = temiz.map((sicil_no, i) => ({ sicil_no, sira_no: i + 1 }))
    const { error: insErr } = await sb.from('performans_sonuc_mesaj_alici').insert(payload)
    if (insErr) return { hata: insErr.message }
  }

  let bekleyenDenenen = 0
  if (temiz.length && gate.user) {
    const bekleyen = await performansSonucMesajBekleyenleriDene(gate.supabase, {
      actorId: gate.user.id,
      actorEmail: gate.user.email ?? null,
    })
    bekleyenDenenen = bekleyen.denenen
  }

  revalidatePath(PATH)
  revalidatePath(HUB)
  return { kayitSayisi: temiz.length, bekleyenDenenen }
}
