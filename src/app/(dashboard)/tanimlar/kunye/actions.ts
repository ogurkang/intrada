'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { requireTanimlarYazma } from '@/lib/tanimlar-yazma-guard'
import { writeTanimAuditLogSafe } from '@/lib/personel-audit'

const SAYFA = '/tanimlar/kunye'

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? '').trim()
}

function tabloYok(mesaj: string): boolean {
  return mesaj.includes('tanim_kunye') || mesaj.includes('schema cache') || mesaj.includes('does not exist')
}

export async function kunyeKaydet(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const supabase = await createClient()
  const sonraki = {
    unvan: str(formData, 'unvan'),
    adres: str(formData, 'adres'),
    tel: str(formData, 'tel'),
    faks: str(formData, 'faks'),
    eposta: str(formData, 'eposta'),
    updated_at: new Date().toISOString(),
  }
  if (!sonraki.unvan) return { hata: 'Unvan girilmelidir.' }

  const { data: onceki } = await supabase
    .from('tanim_kunye')
    .select('unvan, adres, tel, faks, eposta')
    .eq('id', 1)
    .maybeSingle()

  const { error } = await supabase.from('tanim_kunye').upsert({ id: 1, ...sonraki })
  if (error) {
    return {
      hata: tabloYok(error.message)
        ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
        : error.message,
    }
  }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: onceki ? 'Güncelle' : 'Ekle',
    ozet: 'Künye bilgileri kaydedildi.',
    ref_table: 'tanim_kunye',
    ref_id: '1',
    onceki: onceki ?? null,
    sonraki,
  })

  revalidatePath(SAYFA)
  revalidatePath('/bildirim/saglik-taramasi/yeni')
  return {}
}

/** Tüm müdürlük → SGK eşlemelerini tek seferde senkronlar (aynı SGK birden fazla müdürlüğe bağlanabilir). */
export async function kunyeSgkTopluKaydet(formData: FormData): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  let satirlar: { mudurluk_id: number; sgk_sicil_no: string }[] = []
  try {
    const ham = JSON.parse(str(formData, 'satirlar') || '[]') as unknown
    if (!Array.isArray(ham)) return { hata: 'SGK satırları okunamadı.' }
    satirlar = ham
      .map(s => {
        const row = s as Record<string, unknown>
        return {
          mudurluk_id: Number(row.mudurluk_id),
          sgk_sicil_no: String(row.sgk_sicil_no ?? '').trim(),
        }
      })
      .filter(s => Number.isInteger(s.mudurluk_id) && s.mudurluk_id > 0)
  } catch {
    return { hata: 'SGK satırları okunamadı.' }
  }

  const gruplar = new Map<string, number[]>()
  for (const s of satirlar) {
    if (!s.sgk_sicil_no) continue
    const liste = gruplar.get(s.sgk_sicil_no) ?? []
    liste.push(s.mudurluk_id)
    gruplar.set(s.sgk_sicil_no, liste)
  }

  const supabase = await createClient()
  const { data: onceki } = await supabase.from('tanim_kunye_sgk').select('id, sgk_sicil_no')

  const { error: silHata } = await supabase.from('tanim_kunye_sgk').delete().neq('id', 0)
  if (silHata) {
    return {
      hata: tabloYok(silHata.message)
        ? 'Künye tablosu henüz yok. supabase/migrations/20261207190000_tanim_kunye.sql dosyasını çalıştırın.'
        : silHata.message,
    }
  }

  for (const [sgk, mudurlukIds] of gruplar) {
    const benzersiz = [...new Set(mudurlukIds)]
    const { data: inserted, error } = await supabase
      .from('tanim_kunye_sgk')
      .insert({ sgk_sicil_no: sgk })
      .select('id')
      .single()
    if (error || !inserted) return { hata: error?.message ?? 'SGK sicil numarası kaydedilemedi.' }

    const { error: ekleHata } = await supabase.from('tanim_kunye_sgk_mudurluk').insert(
      benzersiz.map(mudurluk_id => ({ sgk_id: inserted.id, mudurluk_id })),
    )
    if (ekleHata) return { hata: ekleHata.message }
  }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: 'Güncelle',
    ozet: `Künye SGK eşlemeleri güncellendi (${gruplar.size} SGK / ${[...gruplar.values()].flat().length} müdürlük).`,
    ref_table: 'tanim_kunye',
    ref_id: '1',
    onceki: { sgk: onceki ?? [] },
    sonraki: {
      sgk: [...gruplar.entries()].map(([sgk_sicil_no, mudurluk_ids]) => ({
        sgk_sicil_no,
        mudurluk_ids,
      })),
    },
  })

  revalidatePath(SAYFA)
  revalidatePath('/bildirim/saglik-taramasi/yeni')
  return {}
}

export async function kunyeSgkSil(id: number): Promise<{ hata?: string }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }
  if (!Number.isInteger(id) || id <= 0) return { hata: 'Kayıt bulunamadı.' }

  const supabase = await createClient()
  const { data: onceki } = await supabase.from('tanim_kunye_sgk').select('id, sgk_sicil_no').eq('id', id).maybeSingle()
  const { error } = await supabase.from('tanim_kunye_sgk').delete().eq('id', id)
  if (error) return { hata: error.message }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: 'Sil',
    ozet: `${onceki?.sgk_sicil_no ?? id} SGK sicil numarası silindi.`,
    ref_table: 'tanim_kunye_sgk',
    ref_id: String(id),
    onceki: onceki ?? null,
  })

  revalidatePath(SAYFA)
  return {}
}

/** Tüm SGK eşlemelerini ve künye temel alanlarını temizler. */
export async function kunyeTumunuTemizle(): Promise<{ hata?: string; silinen?: number }> {
  const g = await requireTanimlarYazma()
  if (!g.ok) return { hata: g.hata }

  const supabase = await createClient()
  const { data: oncekiSgk } = await supabase.from('tanim_kunye_sgk').select('id, sgk_sicil_no')
  const { error: sgkHata } = await supabase.from('tanim_kunye_sgk').delete().neq('id', 0)
  if (sgkHata) return { hata: sgkHata.message }

  const bos = {
    unvan: '',
    adres: '',
    tel: '',
    faks: '',
    eposta: '',
    updated_at: new Date().toISOString(),
  }
  const { error: kunyeHata } = await supabase.from('tanim_kunye').upsert({ id: 1, ...bos })
  if (kunyeHata) return { hata: kunyeHata.message }

  await writeTanimAuditLogSafe(supabase, {
    modul: 'tanim_kunye',
    islem: 'Sil',
    ozet: `Tüm künye bilgileri temizlendi (${(oncekiSgk ?? []).length} SGK kaydı).`,
    ref_table: 'tanim_kunye',
    ref_id: '1',
    onceki: { sgk: oncekiSgk ?? [] },
    sonraki: bos,
  })

  revalidatePath(SAYFA)
  revalidatePath('/bildirim/saglik-taramasi/yeni')
  return { silinen: (oncekiSgk ?? []).length }
}
