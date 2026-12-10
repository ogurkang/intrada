'use server'

import { revalidatePath } from 'next/cache'
import { ICK_YETKI_YOK, ickSayfa } from '@/lib/ick/erisim'
import { ICK_SMS_TEST_MODU, ICK_SMS_TEST_TELEFON, ickSmsGonder, type IckSmsSecim } from '@/lib/ick/hatirlatma'
import { ickSicilAdlari } from '@/lib/ick/yukle'
import { createClient } from '@/lib/supabase/server'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export async function ickSmsGonderAction(secim: IckSmsSecim[]): Promise<{ hata?: string; mesaj?: string }> {
  const { db, yetki, hata } = await ickSayfa()
  if (!yetki.okuyabilir) return { hata: hata ?? ICK_YETKI_YOK }
  if (yetki.onizleme) return { hata: 'Salt okunur bakışta SMS gönderilemez.' }
  if (!yetki.admin && !yetki.koordinator) return { hata: 'SMS göndermek için iç kontrol koordinatörü veya yönetici olmalısınız.' }

  const liste = (Array.isArray(secim) ? secim : [])
    .map(s => ({ eylemId: Number(s?.eylemId), sicil: String(s?.sicil ?? '').trim() }))
    .filter(s => Number.isFinite(s.eylemId) && s.sicil)
  if (!liste.length) return { hata: 'Gönderilecek satır seçilmedi.' }

  const servis = tryCreateServiceRoleClient()
  if (!servis) return { hata: 'Servis anahtarı tanımlı değil.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum bulunamadı.' }

  const sonuc = await ickSmsGonder(servis, siciller => ickSicilAdlari(db, siciller), liste, { id: user.id, email: user.email ?? null })
  revalidatePath('/ic-kontrol/gonderilecek-sms')
  revalidatePath('/iletisim-yonetimi/gecmis-gonderimler')
  if (sonuc.hata) return { hata: sonuc.hata }
  const hedef = ICK_SMS_TEST_MODU ? ` (test modu: tümü ${ICK_SMS_TEST_TELEFON} numarasına gitti)` : ''
  return { mesaj: `${sonuc.gonderilen} kişiye SMS gönderildi${sonuc.atlanan ? `, ${sonuc.atlanan} satır atlandı` : ''}${hedef}.` }
}
