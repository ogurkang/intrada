import type { createClient } from '@/lib/supabase/server'
import { askerlikDurumuGoster } from '@/lib/askerlik-suresi'
import { ogrenimYeriParcalari } from '@/lib/ogrenim-yeri-goster'
import { toGgAayyyy } from '@/lib/tarih'
import type { Tables } from '@/types/database'

type SupabaseServer = Awaited<ReturnType<typeof createClient>>

export type PersonelHareketOgrenimSatir = {
  ogrenim_turu?: string | null
  okul_adi?: string | null
  bolum?: string | null
  meslegi?: string | null
  mezuniyet_tarihi?: string | null
  mezuniyet_yili?: number | null
  akademik_birim_adi?: string | null
  yok_akademik_birim?: { adi?: string | null } | null
}

/** Görüntüle / Değiştir / Excel için ortak öğrenim metni (`/` ile birleşik). */
export function personelHareketOgrenimDurumuMetni(
  ogrenim: PersonelHareketOgrenimSatir | null | undefined,
): string | null {
  if (!ogrenim) return null
  const akademik =
    ogrenim.akademik_birim_adi ??
    (ogrenim.yok_akademik_birim?.adi != null ? String(ogrenim.yok_akademik_birim.adi) : null)
  const yer = ogrenimYeriParcalari({
    okul_adi: ogrenim.okul_adi,
    akademik_birim_adi: akademik,
    bolum: ogrenim.bolum,
  })
  const parcalar: string[] = []
  if (ogrenim.ogrenim_turu) parcalar.push(String(ogrenim.ogrenim_turu).trim())
  parcalar.push(...yer)
  if (ogrenim.meslegi) parcalar.push(String(ogrenim.meslegi).trim())
  const mezuniyet = ogrenim.mezuniyet_tarihi
    ? toGgAayyyy(ogrenim.mezuniyet_tarihi)
    : ogrenim.mezuniyet_yili
      ? `01.01.${ogrenim.mezuniyet_yili}`
      : ''
  if (mezuniyet) parcalar.push(`Mezuniyet: ${mezuniyet}`)
  return parcalar.length ? parcalar.filter(Boolean).join(' / ') : null
}

export async function yuklePersonelHareketOgrenimDurumu(
  supabase: SupabaseServer,
  sicil_no: string,
): Promise<string | null> {
  const sicil = sicil_no.trim()
  if (!sicil) return null
  const { data } = await supabase
    .from('calisan_ogrenim')
    .select(
      'ogrenim_turu, okul_adi, bolum, meslegi, mezuniyet_tarihi, mezuniyet_yili, varsayilan, kayit_zamani, yok_akademik_birim(adi)',
    )
    .eq('sicil_no', sicil)
    .eq('aktif', true)
    .order('varsayilan', { ascending: false })
    .order('kayit_zamani', { ascending: false })
    .limit(1)
  return personelHareketOgrenimDurumuMetni((data ?? [])[0] as PersonelHareketOgrenimSatir | undefined)
}

export function personelHareketAskerlikMetni(
  personel: Pick<Tables<'calisan'>, 'askerlik_durumu' | 'askerlik_baslama_tarihi' | 'askerlik_terhis_tarihi'> | null | undefined,
): string {
  if (!personel) return ''
  return askerlikDurumuGoster(
    personel.askerlik_durumu,
    personel.askerlik_baslama_tarihi,
    personel.askerlik_terhis_tarihi,
    { kisaltma: true },
  )
}

export async function yuklePersonelHareketImzaAdlari(
  supabase: SupabaseServer,
): Promise<{ islemYapanAd: string; ikMudurAd: string }> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  let islemYapanAd = ''
  if (user?.id) {
    const { data: profil } = await supabase
      .from('app_profiles')
      .select('ad_soyad, sicil_no')
      .eq('id', user.id)
      .maybeSingle()
    islemYapanAd = String(profil?.ad_soyad ?? '').trim()
    if (!islemYapanAd && profil?.sicil_no) {
      const { data: c } = await supabase
        .from('calisan')
        .select('ad_soyad')
        .eq('sicil_no', profil.sicil_no)
        .maybeSingle()
      islemYapanAd = String(c?.ad_soyad ?? '').trim()
    }
  }

  const { data: ikMudurKadro } = await supabase
    .from('kadro_hareketleri')
    .select('asil, vekil, gorev_unvani, kadro_unvani')
    .is('ayrilis_tarihi', null)
    .or(
      'kadro_unvani.ilike.%İnsan Kaynakları ve Eğitim Müdürü%,gorev_unvani.ilike.%İnsan Kaynakları ve Eğitim Müdürü%,kadro_unvani.ilike.%İnsan Kaynakları%Müdür%,gorev_unvani.ilike.%İnsan Kaynakları%Müdür%',
    )
    .limit(5)

  let ikMudurAd = ''
  for (const row of ikMudurKadro ?? []) {
    const unvan = `${row.kadro_unvani ?? ''} ${row.gorev_unvani ?? ''}`.toLocaleLowerCase('tr-TR')
    if (!unvan.includes('müdür') || (!unvan.includes('eğitim') && !unvan.includes('kaynak'))) continue
    const sic = String(row.asil ?? '').trim() || String(row.vekil ?? '').trim()
    if (!sic) continue
    const { data: c } = await supabase.from('calisan').select('ad_soyad').eq('sicil_no', sic).maybeSingle()
    ikMudurAd = String(c?.ad_soyad ?? '').trim()
    if (ikMudurAd) break
  }

  return { islemYapanAd, ikMudurAd }
}
