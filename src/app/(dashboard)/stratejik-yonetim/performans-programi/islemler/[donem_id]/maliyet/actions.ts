'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getKullaniciGorevMudurlukleri } from '@/lib/kullanici-mudurluk'
import { isAdminLike } from '@/lib/app-access'
import { ppMaliyetSeciciMi, ppNorm, ppOturum } from '@/lib/pp-erisim'

export async function ppOdenekKaydet(input: {
  yil: number
  faaliyetId: number
  mudurluk: string
  butceKoduId: number
  tutar: number
  sonraki1: number | null
  sonraki2: number | null
}): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const ot = await ppOturum(supabase)
  if (!ot) return { hata: 'Oturum gerekli.' }
  const mudurluk = input.mudurluk.trim()
  if (!mudurluk) return { hata: 'Müdürlük seçin.' }
  const secici = await ppMaliyetSeciciMi(supabase, ot.access)
  if (!secici) {
    if (ot.access.mode !== 'kullanici') return { hata: 'Bu kayıt için yetkiniz yok.' }
    const { mudurlukler } = await getKullaniciGorevMudurlukleri(supabase, ot.access.sicilNo)
    if (!mudurlukler.some(m => ppNorm(m) === ppNorm(mudurluk))) return { hata: 'Bu müdürlük için yetkiniz yok.' }
  }
  if (!isAdminLike(ot.access) && !secici && ot.access.mode !== 'kullanici') {
    return { hata: 'Bu kayıt için yetkiniz yok.' }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const { data: bag } = await sb
    .from('performans_programi_faaliyet_mudurluk')
    .select('mudurluk')
    .eq('faaliyet_id', input.faaliyetId)
  const bagli = (bag ?? []).some((b: { mudurluk: string }) => ppNorm(b.mudurluk) === ppNorm(mudurluk))
  if (!bagli) return { hata: 'Bu faaliyet seçilen müdürlüğe bağlı değil.' }

  const { error } = await sb.from('performans_programi_faaliyet_odenek').upsert({
    faaliyet_id: input.faaliyetId,
    butce_kodu_id: input.butceKoduId,
    yil: input.yil,
    mudurluk,
    tutar: input.tutar,
    sonraki_yil_1: input.sonraki1,
    sonraki_yil_2: input.sonraki2,
  }, { onConflict: 'faaliyet_id,butce_kodu_id,yil,mudurluk' })
  if (error) return { hata: error.message }
  revalidatePath(`/stratejik-yonetim/performans-programi/islemler/${input.yil}/maliyet`)
  return {}
}
