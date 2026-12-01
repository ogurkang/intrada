'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath, revalidateTag } from 'next/cache'
import { revalidatePersonelDetayPaths } from '@/lib/revalidate-personel'
import {
  writePersonelAuditLogSafe,
  alanDegisiklikleriHesapla,
  degisiklikOzeti,
  degisiklikPayload,
} from '@/lib/personel-audit'

export type KadroDereceSureKayit = {
  sicil_no: string
  kadro_derece_suresi_yil: number
  kadro_derece_suresi_ay: number
  kadro_derece_suresi_gun: number
}

function parseNonNegInt(v: unknown): number {
  const n = parseInt(String(v ?? '').trim(), 10)
  if (!Number.isFinite(n) || n < 0) return 0
  return n
}

async function revalidateKadroDerece(sicil_no: string) {
  await revalidatePersonelDetayPaths(sicil_no)
  revalidatePath('/personel')
  revalidatePath('/personel/kadro-derece-suresi')
  revalidatePath('/personel/hizmet-sureleri-giris')
  revalidatePath('/', 'layout')
  revalidateTag('kadro-derece-sure', { expire: 0 })
}

export async function kadroDereceSureSatirKaydet(
  sicil_no: string,
  fd: FormData,
): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const { data: row, error: selErr } = await supabase
    .from('calisan')
    .select(
      'gorev_turu, kadro_derece_suresi_yil, kadro_derece_suresi_ay, kadro_derece_suresi_gun, kadro_derece_suresi_giris_tamam',
    )
    .eq('sicil_no', sicil_no)
    .maybeSingle()
  if (selErr) return { hata: selErr.message }
  if ((row?.gorev_turu ?? 'Çalışan') === 'Aylıksız İzin') {
    return { hata: 'Görev türü Aylıksız İzin olan personelde süre bu ekrandan güncellenmez.' }
  }

  const temel = {
    kadro_derece_suresi_yil: parseNonNegInt(fd.get('kadro_derece_suresi_yil')),
    kadro_derece_suresi_ay: parseNonNegInt(fd.get('kadro_derece_suresi_ay')),
    kadro_derece_suresi_gun: parseNonNegInt(fd.get('kadro_derece_suresi_gun')),
    kadro_derece_suresi_giris_tamam: true,
  }

  const { error } = await supabase.from('calisan').update(temel).eq('sicil_no', sicil_no)
  if (error) return { hata: error.message }

  const degisiklikler = alanDegisiklikleriHesapla(
    (row ?? null) as Record<string, unknown> | null,
    temel,
    {
      kadro_derece_suresi_yil: 'Kadro derece süre yıl',
      kadro_derece_suresi_ay: 'Kadro derece süre ay',
      kadro_derece_suresi_gun: 'Kadro derece süre gün',
      kadro_derece_suresi_giris_tamam: 'Süre girişi tamam',
    },
  )
  if (degisiklikler.length > 0) {
    const p = degisiklikPayload(degisiklikler)
    await writePersonelAuditLogSafe(supabase, {
      sicil_no,
      modul: 'görevlendirme bilgileri',
      islem: 'Güncelle',
      ozet: degisiklikOzeti(degisiklikler, 'Kadro derecesine sayılan süre kaydedildi'),
      ref_table: 'calisan',
      ref_id: sicil_no,
      onceki: p.onceki,
      sonraki: p.sonraki,
    })
  }

  await revalidateKadroDerece(sicil_no)
  return {}
}

export async function kadroDereceSureTopluKaydet(
  satirlar: KadroDereceSureKayit[],
): Promise<{ hata?: string; kaydedilen?: number; atlanan?: number }> {
  if (!satirlar.length) return { kaydedilen: 0, atlanan: 0 }
  const supabase = await createClient()
  const guncellenen: string[] = []
  let atlanan = 0

  for (const s of satirlar) {
    const { data: row, error: selErr } = await supabase
      .from('calisan')
      .select('gorev_turu')
      .eq('sicil_no', s.sicil_no)
      .maybeSingle()
    if (selErr) return { hata: selErr.message }
    if ((row?.gorev_turu ?? 'Çalışan') === 'Aylıksız İzin') {
      atlanan++
      continue
    }
    const { error } = await supabase
      .from('calisan')
      .update({
        kadro_derece_suresi_yil: Math.max(0, Math.floor(s.kadro_derece_suresi_yil)),
        kadro_derece_suresi_ay: Math.max(0, Math.floor(s.kadro_derece_suresi_ay)),
        kadro_derece_suresi_gun: Math.max(0, Math.floor(s.kadro_derece_suresi_gun)),
        kadro_derece_suresi_giris_tamam: true,
      })
      .eq('sicil_no', s.sicil_no)
    if (error) return { hata: error.message }
    guncellenen.push(s.sicil_no)
  }

  for (const sicil of new Set(guncellenen)) {
    await revalidateKadroDerece(sicil)
  }
  return { kaydedilen: guncellenen.length, atlanan }
}
