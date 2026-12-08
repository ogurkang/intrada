'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { bildirimTcknGecerliMi } from '@/lib/bildirim-belge-ortak'
import { getBildirimFormPersonel } from '@/lib/bildirim-form-personel'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'

export interface KimlikKartiTalepActionSonuc {
  ok?: boolean
  hata?: string
  id?: number
}

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? '').trim()
}

async function bildirimSicilCoz(formData: FormData): Promise<{ hata?: string; sicil?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const access = await getAppAccess(supabase, user.id)
  let sicil = str(formData, 'sicil_no')
  if (!isAdminLike(access)) {
    if (access.mode === 'kullanici') sicil = String(access.sicilNo ?? '').trim()
    else return { hata: 'Bu işlem için yetkiniz yok.' }
  }
  if (!sicil) return { hata: 'Personel seçilmedi.' }
  return { sicil }
}

export async function kimlikKartiTalepEkle(formData: FormData): Promise<KimlikKartiTalepActionSonuc> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const sicilSonuc = await bildirimSicilCoz(formData)
  if (sicilSonuc.hata || !sicilSonuc.sicil) return { hata: sicilSonuc.hata ?? 'Personel seçilmedi.' }
  const sicil = sicilSonuc.sicil

  const personel = await getBildirimFormPersonel(supabase, sicil)
  if (!personel) return { hata: 'Personel bulunamadı.' }

  const tckn = String(personel.tckn ?? '').trim()
  if (!bildirimTcknGecerliMi(tckn)) {
    return { hata: 'Personel kaydında geçerli T.C. kimlik numarası bulunamadı.' }
  }

  const unvan = String(personel.unvan ?? '').trim()
  const mudurluk = String(personel.mudurluk ?? '').trim()
  if (!unvan || !mudurluk) {
    return { hata: 'Personelin kadro unvan ve müdürlük bilgisi bulunamadı.' }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: inserted, error } = await (supabase as any)
    .from('kimlik_karti_talep_bildirimleri')
    .insert({
      sicil_no: sicil,
      ad_soyad: personel.ad_soyad,
      tckn,
      unvan,
      mudurluk,
      created_by: user.id,
      created_by_email: user.email ?? null,
    })
    .select('id')
    .single()

  if (error) {
    const mesaj = String(error.message ?? '')
    return {
      hata:
        mesaj.includes('kimlik_karti_talep') ||
        mesaj.includes('schema cache') ||
        mesaj.includes('does not exist')
          ? 'Kimlik kartı talep tablosu henüz yok. 20261208143000_bildirim_kimlik_karti_talep dosyasını çalıştırın.'
          : mesaj,
    }
  }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: sicil,
    modul: 'kimlik-karti-talep',
    islem: 'Ekle',
    ozet: `${personel.ad_soyad} için kimlik kartı talep bildirimi oluşturuldu.`,
    ref_table: 'kimlik_karti_talep_bildirimleri',
    ref_id: String(inserted?.id ?? ''),
    sonraki: { ad_soyad: personel.ad_soyad, tckn, unvan, mudurluk },
  })

  revalidatePath('/bildirim/kimlik-karti-talep')
  revalidatePath('/bildirim')
  return { ok: true, id: inserted?.id as number }
}
