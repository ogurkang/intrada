'use server'

import { bildirimIslemTamamlanamadi } from '@/lib/bildirim-islem-mesaj'

import { bildirimYoneticiMi, bildirimSayfaErisimAl } from '@/lib/bildirim-erisim'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { bildirimTarihDb, bildirimTarihParse } from '@/lib/bildirim-belge-ortak'
import { bildirimTcknGecerliMi } from '@/lib/bildirim-belge-ortak'
import { getBildirimFormPersonel } from '@/lib/bildirim-form-personel'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'

export interface AyliksizIzinDonusActionSonuc {
  ok?: boolean
  hata?: string
  id?: number
}

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? '').trim()
}

export async function ayliksizIzinDonusEkle(formData: FormData): Promise<AyliksizIzinDonusActionSonuc> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' }

  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  let sicil = str(formData, 'sicil_no')
  if (!bildirimYoneticiMi(access)) {
    if (access.mode === 'kullanici') sicil = String(access.sicilNo ?? '').trim()
    else return { hata: 'Bu işlem için yetkiniz yok.' }
  }
  if (!sicil) return { hata: 'Personel seçilmedi.' }

  const izinBaslangicDb = bildirimTarihDb(str(formData, 'izin_baslangic_tarihi'))
  if (!izinBaslangicDb) return { hata: 'Geçerli bir izin başlangıç tarihi girin.' }

  const izinBitisDb = bildirimTarihDb(str(formData, 'izin_bitis_tarihi'))
  if (!izinBitisDb) return { hata: 'Geçerli bir izin bitiş tarihi girin.' }

  const iseDonusDb = bildirimTarihDb(str(formData, 'ise_donus_tarihi'))
  if (!iseDonusDb) return { hata: 'Geçerli bir işe dönüş tarihi girin.' }

  const basDate = bildirimTarihParse(izinBaslangicDb)
  const bitDate = bildirimTarihParse(izinBitisDb)
  const donusDate = bildirimTarihParse(iseDonusDb)
  if (basDate && bitDate && bitDate.getTime() < basDate.getTime()) {
    return { hata: 'İzin bitiş tarihi başlangıç tarihinden önce olamaz.' }
  }
  if (bitDate && donusDate && donusDate.getTime() < bitDate.getTime()) {
    return { hata: 'İşe dönüş tarihi izin bitiş tarihinden önce olamaz.' }
  }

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
    .from('ayliksiz_izin_donus_bildirimleri')
    .insert({
      sicil_no: sicil,
      ad_soyad: personel.ad_soyad,
      tckn,
      unvan,
      mudurluk,
      izin_baslangic_tarihi: izinBaslangicDb,
      izin_bitis_tarihi: izinBitisDb,
      ise_donus_tarihi: iseDonusDb,
      created_by: user.id,
      created_by_email: user.email ?? null,
    })
    .select('id')
    .single()

  if (error) return bildirimIslemTamamlanamadi()

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: sicil,
    modul: 'ayliksiz-izin-donus',
    islem: 'Ekle',
    ozet: `${personel.ad_soyad} için aylıksız izin dönüş bildirimi oluşturuldu.`,
    ref_table: 'ayliksiz_izin_donus_bildirimleri',
    ref_id: String(inserted?.id ?? ''),
    sonraki: {
      ad_soyad: personel.ad_soyad,
      tckn,
      unvan,
      mudurluk,
      izin_baslangic_tarihi: izinBaslangicDb,
      izin_bitis_tarihi: izinBitisDb,
      ise_donus_tarihi: iseDonusDb,
    },
  })

  revalidatePath('/bildirim/ayliksiz-izin-donus')
  return { ok: true, id: inserted?.id as number }
}
