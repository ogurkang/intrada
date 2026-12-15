'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { writePersonelAuditLogSafe } from '@/lib/personel-audit'

const SAYFA = '/iletisim-yonetimi/sms-islemleri/grup'

export interface GrupActionSonuc {
  ok?: boolean
  hata?: string
  id?: number
}

async function yetkiKontrol() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { hata: 'Oturum gerekli.' as const }
  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) return { hata: 'Bu işlem için yetkiniz yok.' as const }
  return { supabase, user }
}

export async function grupOlustur(ad: string, aciklama?: string): Promise<GrupActionSonuc> {
  const ctx = await yetkiKontrol()
  if ('hata' in ctx) return { hata: ctx.hata }
  const { supabase } = ctx

  const temizAd = String(ad ?? '').trim()
  if (!temizAd) return { hata: 'Grup adı boş olamaz.' }

  const { data, error } = await supabase
    .from('iletisim_sms_grup')
    .insert({ ad: temizAd, aciklama: String(aciklama ?? '').trim() || null })
    .select('id')
    .single()
  if (error) return { hata: error.message }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: 'iletisim_sms',
    islem: 'SMS Grup Oluştur',
    ozet: `«${temizAd}» grubu oluşturuldu.`,
    ref_table: 'iletisim_sms_grup',
    ref_id: String(data.id),
    onceki: null,
    sonraki: { ad: temizAd },
  })

  revalidatePath(SAYFA)
  return { ok: true, id: data.id }
}

export async function grupYenidenAdlandir(id: number, ad: string, aciklama?: string): Promise<GrupActionSonuc> {
  const ctx = await yetkiKontrol()
  if ('hata' in ctx) return { hata: ctx.hata }
  const { supabase } = ctx

  const temizAd = String(ad ?? '').trim()
  if (!temizAd) return { hata: 'Grup adı boş olamaz.' }

  const { error } = await supabase
    .from('iletisim_sms_grup')
    .update({ ad: temizAd, aciklama: String(aciklama ?? '').trim() || null, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { hata: error.message }

  revalidatePath(SAYFA)
  return { ok: true, id }
}

const FIRMA_UYE_AYAR = (grupId: number) => `sms_grup_uye_firma:${grupId}`

export async function grupSil(id: number): Promise<GrupActionSonuc> {
  const ctx = await yetkiKontrol()
  if ('hata' in ctx) return { hata: ctx.hata }
  const { supabase } = ctx

  const { data: mevcut } = await supabase.from('iletisim_sms_grup').select('ad').eq('id', id).maybeSingle()
  const { error } = await supabase.from('iletisim_sms_grup').delete().eq('id', id)
  if (error) return { hata: error.message }

  await supabase.from('uygulama_ayar').delete().eq('anahtar', FIRMA_UYE_AYAR(id))

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: 'iletisim_sms',
    islem: 'SMS Grup Sil',
    ozet: `«${mevcut?.ad ?? id}» grubu silindi.`,
    ref_table: 'iletisim_sms_grup',
    ref_id: String(id),
    onceki: { ad: mevcut?.ad ?? null },
    sonraki: null,
  })

  revalidatePath(SAYFA)
  return { ok: true }
}

export async function grupUyeleriKaydet(id: number, sicilNolar: string[]): Promise<GrupActionSonuc> {
  const ctx = await yetkiKontrol()
  if ('hata' in ctx) return { hata: ctx.hata }
  const { supabase } = ctx

  const aday = [...new Set((sicilNolar ?? []).map(s => String(s).trim()).filter(Boolean))]

  // Belediye (calisan) + ADABEL (firma_calisanlar). Eski kod yalnızca calisan
  // doğruladığı için SAĞLIK TARAMASI gibi gruplar 0 kişi olarak «kaydediliyordu».
  const calisanSet = new Set<string>()
  const firmaSet = new Set<string>()
  if (aday.length) {
    for (let i = 0; i < aday.length; i += 200) {
      const chunk = aday.slice(i, i + 200)
      const [{ data: cal }, { data: firma }] = await Promise.all([
        supabase.from('calisan').select('sicil_no').in('sicil_no', chunk),
        supabase.from('firma_calisanlar').select('sicil_no').in('sicil_no', chunk),
      ])
      for (const c of cal ?? []) calisanSet.add(String(c.sicil_no))
      for (const f of firma ?? []) {
        const s = String(f.sicil_no ?? '').trim()
        if (s) firmaSet.add(s)
      }
    }
  }

  const temiz = aday.filter(s => calisanSet.has(s) || firmaSet.has(s))
  if (aday.length && temiz.length === 0) {
    return { hata: 'Seçilen personelin hiçbiri kayıtlı sicil olarak bulunamadı.' }
  }

  // Tablo FK hâlâ calisan'a bağlı olabilir → belediye üyeleri tabloda,
  // yalnızca ADABEL olanlar uygulama_ayar yedek anahtarında tutulur.
  const tabloHedef = temiz.filter(s => calisanSet.has(s))
  const firmaHedef = temiz.filter(s => !calisanSet.has(s) && firmaSet.has(s))

  const { data: mevcutRaw, error: mevcutErr } = await supabase
    .from('iletisim_sms_grup_uye')
    .select('sicil_no')
    .eq('grup_id', id)
  if (mevcutErr) return { hata: mevcutErr.message }

  const mevcut = new Set((mevcutRaw ?? []).map(r => String(r.sicil_no)))
  const tabloSet = new Set(tabloHedef)
  const eklenecek = tabloHedef.filter(s => !mevcut.has(s))
  const silinecek = [...mevcut].filter(s => !tabloSet.has(s))

  if (silinecek.length) {
    const { error: silErr } = await supabase
      .from('iletisim_sms_grup_uye')
      .delete()
      .eq('grup_id', id)
      .in('sicil_no', silinecek)
    if (silErr) return { hata: silErr.message }
  }

  if (eklenecek.length) {
    // Önce toplu dene; FK/partial hata olursa tek tek (firma sızmışsa)
    const { error: ekleErr } = await supabase
      .from('iletisim_sms_grup_uye')
      .insert(eklenecek.map(s => ({ grup_id: id, sicil_no: s })))
    if (ekleErr) {
      for (const s of eklenecek) {
        const { error: tekErr } = await supabase
          .from('iletisim_sms_grup_uye')
          .insert({ grup_id: id, sicil_no: s })
        if (tekErr) {
          // FK: calisan'da yok → firma yedeğine taşı
          if (!firmaHedef.includes(s)) firmaHedef.push(s)
        }
      }
    }
  }

  // ADABEL (ve FK'ya takılan) üyeler
  const ayarKey = FIRMA_UYE_AYAR(id)
  if (firmaHedef.length) {
    const { error: ayarErr } = await supabase.from('uygulama_ayar').upsert(
      { anahtar: ayarKey, deger: JSON.stringify(firmaHedef) },
      { onConflict: 'anahtar' },
    )
    if (ayarErr) return { hata: ayarErr.message }
  } else {
    await supabase.from('uygulama_ayar').delete().eq('anahtar', ayarKey)
  }

  await writePersonelAuditLogSafe(supabase, {
    sicil_no: null,
    modul: 'iletisim_sms',
    islem: 'SMS Grup Üyeleri',
    ozet: `Grup üyeleri güncellendi (${temiz.length} kişi).`,
    ref_table: 'iletisim_sms_grup',
    ref_id: String(id),
    onceki: { uye_sayisi: mevcut.size },
    sonraki: { uye_sayisi: temiz.length, belediye: tabloHedef.length, adabel: firmaHedef.length },
  })

  revalidatePath(SAYFA)
  revalidatePath(`${SAYFA}/${id}`)
  return { ok: true }
}
