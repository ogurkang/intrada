'use server'

import { fetchAllFirmaCalisanlar } from '@/lib/supabase-sayfala'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { revalidateFirmaCalisanPaths } from '@/lib/revalidate-firma-calisan'
import {
  FIRMA_ALAN_ETIKETLERI,
  FIRMA_AUDIT_SELECT,
  firmaAuditSnapshot,
  writeFirmaAuditLogSafe,
} from '@/lib/firma-audit'
import {
  alanDegisiklikleriHesapla,
  degisiklikOzeti,
  degisiklikPayload,
} from '@/lib/personel-audit'
import {
  fetchMudurlukYerleskeTanimSatirlari,
  mudurlukYerleskeHaritasi,
  sirketYerleskeHaritasi,
  gecerliYerleskeIdKaynak,
  etkinYerleskeIdKaynak,
  normMudStr,
} from '@/lib/yerleske-adresi'
import { fetchSirketYerleskeTanimSatirlari } from '@/lib/personel-gorev-konum'
import { gorevYeriListeSenkronizeEt } from '@/lib/rapor-gorev-yerine-gore-liste-sync'
import { ayliksizIzinDonemiMi, gorevTuruTarihZorunlu } from '@/lib/gorev-bilgileri'

/** gg.aa.yyyy formatındaki tarihi yyyy-mm-dd'ye çevirir */
function parseTarihFromNeden(neden: string | null): string | null {
  if (!neden || !neden.trim()) return null
  const m = neden.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (!m) return null
  const [, g, a, y] = m
  const gun = g!.padStart(2, '0')
  const ay = a!.padStart(2, '0')
  return `${y}-${ay}-${gun}`
}

/** Client'tan tetiklenebilir: ayrılış nedeni gg.aa.yyyy ise ayrılış tarihine taşır. Render sırasında çağrılmamalı. */
export async function firmaAyrilisTarihiNormalize(): Promise<{ guncellenen: number }> {
  const supabase = await createClient()
  const { data: rows } = await fetchAllFirmaCalisanlar(supabase, 'id, ayrilis_tarihi, ayrilis_nedeni')
  let guncellenen = 0
  for (const r of rows ?? []) {
    if (r.ayrilis_tarihi && r.ayrilis_tarihi.trim()) continue
    const tarih = parseTarihFromNeden(r.ayrilis_nedeni)
    if (!tarih) continue
    await supabase.from('firma_calisanlar').update({ ayrilis_tarihi: tarih }).eq('id', r.id)
    guncellenen++
  }
  if (guncellenen > 0) revalidatePath('/firma-calisanlar')
  return { guncellenen }
}

function str(fd: FormData, key: string): string | null {
  const v = String(fd.get(key) ?? '').trim()
  return v || null
}

function tarih(fd: FormData, key: string): string | null {
  return str(fd, key)
}

function firmaGorevAlanlari(
  fd: FormData,
  onceki?: {
    gorev_turu?: string | null
    gorev_turu_tarihi?: string | null
    gorev_turu_bitis_tarihi?: string | null
  } | null,
): {
  hata?: string
  gorev_turu: string
  gorev_turu_tarihi: string | null
  gorev_turu_bitis_tarihi: string | null
  gorev_turu_aciklama: string | null
  gorev_turu_yemek_hakki: boolean | null
  gorev_durumu: string
} {
  const gorev_turu = str(fd, 'gorev_turu') ?? 'Çalışan'
  const koruAyliksizDonem = ayliksizIzinDonemiMi(
    onceki?.gorev_turu,
    onceki?.gorev_turu_tarihi,
    onceki?.gorev_turu_bitis_tarihi,
  )
  const gorev_turu_tarihi =
    gorev_turu === 'Çalışan'
      ? (koruAyliksizDonem ? onceki?.gorev_turu_tarihi ?? null : null)
      : str(fd, 'gorev_turu_tarihi')
  const gorev_turu_bitis_tarihi =
    gorev_turu === 'Çalışan'
      ? (koruAyliksizDonem ? onceki?.gorev_turu_bitis_tarihi ?? null : null)
      : str(fd, 'gorev_turu_bitis_tarihi')
  const gorev_turu_aciklama =
    gorev_turu === 'Geçici Görevlendirme' || gorev_turu === 'Kurum Görevlendirme'
      ? str(fd, 'gorev_turu_aciklama')
      : null
  const yemekHakkiRaw = str(fd, 'gorev_turu_yemek_hakki')
  const gorev_turu_yemek_hakki =
    gorev_turu === 'Geçici Görevlendirme' || gorev_turu === 'Kurum Görevlendirme'
      ? (yemekHakkiRaw === 'evet' ? true : yemekHakkiRaw === 'hayir' ? false : null)
      : null
  if (gorevTuruTarihZorunlu(gorev_turu) && !gorev_turu_tarihi) {
    return {
      hata: 'Seçilen görev türü için başlangıç tarihi zorunludur.',
      gorev_turu,
      gorev_turu_tarihi: null,
      gorev_turu_bitis_tarihi: null,
      gorev_turu_aciklama: null,
      gorev_turu_yemek_hakki: null,
      gorev_durumu: 'Diğer',
    }
  }
  return {
    gorev_turu,
    gorev_turu_tarihi,
    gorev_turu_bitis_tarihi,
    gorev_turu_aciklama,
    gorev_turu_yemek_hakki,
    gorev_durumu: str(fd, 'gorev_durumu') ?? 'Diğer',
  }
}

/**
 * Mevcut firma_calisanlar kayıtlarından bir sonraki ardışık sicil no'yu üretir.
 * ADABEL sicilleri kadro sicilleriyle çakışmasın diye 'A' önekiyle döner (örn. "A124").
 */
async function sonrakiSicilNo(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string> {
  const { data: rows } = await fetchAllFirmaCalisanlar(supabase, 'sicil_no', q => q.not('sicil_no', 'is', null))

  let maks = 0
  for (const r of rows ?? []) {
    const n = parseInt(String(r.sicil_no ?? '').replace(/\D/g, ''), 10)
    if (!isNaN(n) && n > maks) maks = n
  }
  return `A${maks + 1}`
}

async function firmaYerleskeHaritalariYukle(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [tanimSatirlar, sirketSatirlar] = await Promise.all([
    fetchMudurlukYerleskeTanimSatirlari(supabase),
    fetchSirketYerleskeTanimSatirlari(supabase),
  ])
  return {
    yerleskeHarita: mudurlukYerleskeHaritasi(tanimSatirlar),
    sirketYerleskeHarita: sirketYerleskeHaritasi(sirketSatirlar),
  }
}

function firmaYerleskeAta(input: {
  yerleskeHarita: ReturnType<typeof mudurlukYerleskeHaritasi>
  sirketYerleskeHarita: ReturnType<typeof sirketYerleskeHaritasi>
  gorevMud: string | null
  mevcutMud: string | null | undefined
  mevcutYerleskeId: number | null | undefined
  formYerleskeVar: boolean
  formYerleskeRaw: string
}): { yerleskeId: number | null; hata?: string } {
  const gorevMud = input.gorevMud
  const mudDegisti = normMudStr(input.mevcutMud) !== normMudStr(gorevMud)

  if (mudDegisti) {
    return {
      yerleskeId: etkinYerleskeIdKaynak(
        input.yerleskeHarita,
        input.sirketYerleskeHarita,
        'firma',
        gorevMud,
        null,
        gorevMud,
      ),
    }
  }

  if (input.formYerleskeVar) {
    if (!input.formYerleskeRaw) return { yerleskeId: null }
    const yId = Number(input.formYerleskeRaw)
    if (!Number.isInteger(yId) || yId <= 0) {
      return { yerleskeId: null, hata: 'Geçersiz yerleşke seçimi.' }
    }
    if (
      !gecerliYerleskeIdKaynak(
        input.yerleskeHarita,
        input.sirketYerleskeHarita,
        'firma',
        gorevMud,
        yId,
        gorevMud,
      )
    ) {
      return { yerleskeId: null, hata: 'Seçilen yerleşke, görev yeri ile eşleşmiyor.' }
    }
    return { yerleskeId: yId }
  }

  return {
    yerleskeId: etkinYerleskeIdKaynak(
      input.yerleskeHarita,
      input.sirketYerleskeHarita,
      'firma',
      gorevMud,
      input.mevcutYerleskeId ?? null,
      gorevMud,
    ),
  }
}

export async function firmaEkle(fd: FormData): Promise<{ hata?: string; id?: number; public_id?: string; gorev_yeri_liste_guncellendi?: boolean }> {
  const ad_soyad = str(fd, 'ad_soyad')
  if (!ad_soyad) return { hata: 'Ad soyad zorunludur.' }

  const supabase = await createClient()

  const sicil_no = await sonrakiSicilNo(supabase)
  const gorevMud = str(fd, 'gorev_mudurlugu')
  const gorevAlan = firmaGorevAlanlari(fd)
  if (gorevAlan.hata) return { hata: gorevAlan.hata }

  let yerleske_adresi_id: number | null = null
  if (gorevMud) {
    const { yerleskeHarita, sirketYerleskeHarita } = await firmaYerleskeHaritalariYukle(supabase)
    yerleske_adresi_id = etkinYerleskeIdKaynak(
      yerleskeHarita,
      sirketYerleskeHarita,
      'firma',
      gorevMud,
      null,
      gorevMud,
    )
  }

  const { data: inserted, error } = await supabase
    .from('firma_calisanlar')
    .insert({
      ad_soyad,
      sira_no:             str(fd, 'sira_no'),
      sicil_no,
      tckn:                str(fd, 'tckn'),
      cinsiyet:            str(fd, 'cinsiyet'),
      dogum_tarihi:        tarih(fd, 'dogum_tarihi'),
      ogrenim:             str(fd, 'ogrenim'),
      telefon:             str(fd, 'telefon'),
      e_posta:             str(fd, 'e_posta'),
      kuruma_giris_tarihi: tarih(fd, 'kuruma_giris_tarihi'),
      gorev_mudurlugu:     gorevMud,
      gorevi:              str(fd, 'gorevi'),
      meslegi:             str(fd, 'meslegi'),
      hakedis_mudurlugu:   str(fd, 'hakedis_mudurlugu'),
      yerleske_adresi_id,
      gorev_turu:              gorevAlan.gorev_turu,
      gorev_turu_tarihi:       gorevAlan.gorev_turu_tarihi,
      gorev_turu_bitis_tarihi: gorevAlan.gorev_turu_bitis_tarihi,
      gorev_turu_aciklama:     gorevAlan.gorev_turu_aciklama,
      gorev_turu_yemek_hakki:  gorevAlan.gorev_turu_yemek_hakki,
      gorev_durumu:            gorevAlan.gorev_durumu,
    })
    .select('id, public_id')
    .single()
  if (error) return { hata: error.message }

  if (inserted?.id) {
    const sonrakiSnap = firmaAuditSnapshot({
      sira_no:             str(fd, 'sira_no'),
      sicil_no,
      ad_soyad,
      tckn:                str(fd, 'tckn'),
      cinsiyet:            str(fd, 'cinsiyet'),
      dogum_tarihi:        tarih(fd, 'dogum_tarihi'),
      ogrenim:             str(fd, 'ogrenim'),
      telefon:             str(fd, 'telefon'),
      e_posta:             str(fd, 'e_posta'),
      kuruma_giris_tarihi: tarih(fd, 'kuruma_giris_tarihi'),
      gorev_mudurlugu:     gorevMud,
      gorevi:              str(fd, 'gorevi'),
      meslegi:             str(fd, 'meslegi'),
      hakedis_mudurlugu:   str(fd, 'hakedis_mudurlugu'),
      yerleske_adresi_id,
      gorev_turu:              gorevAlan.gorev_turu,
      gorev_turu_tarihi:       gorevAlan.gorev_turu_tarihi,
      gorev_turu_bitis_tarihi: gorevAlan.gorev_turu_bitis_tarihi,
      gorev_turu_aciklama:     gorevAlan.gorev_turu_aciklama,
      gorev_turu_yemek_hakki:  gorevAlan.gorev_turu_yemek_hakki,
      gorev_durumu:            gorevAlan.gorev_durumu,
    })
    await writeFirmaAuditLogSafe(supabase, {
      firmaId: inserted.id,
      islem: 'Ekle',
      ozet: `ADABEL personeli oluşturuldu (${ad_soyad}${sicil_no ? `, sicil ${sicil_no}` : ''}).`,
      sonraki: sonrakiSnap,
    })
  }

  if (inserted?.id) {
    await gorevYeriListeSenkronizeEt(supabase, {
      otomatikEkleKeys: [`firma:${inserted.id}`],
    })
  }

  revalidatePath('/firma-calisanlar')
  if (inserted?.id) await revalidateFirmaCalisanPaths(inserted.id)
  return {
    id: inserted?.id,
    public_id: inserted?.public_id,
    gorev_yeri_liste_guncellendi: true,
  }
}

export async function firmaGuncelle(id: number, fd: FormData): Promise<{ hata?: string }> {
  const ad_soyad = str(fd, 'ad_soyad')
  if (!ad_soyad) return { hata: 'Ad soyad zorunludur.' }

  let ayrilisTarihi = tarih(fd, 'ayrilis_tarihi')
  if (!ayrilisTarihi) {
    const neden = str(fd, 'ayrilis_nedeni')
    ayrilisTarihi = parseTarihFromNeden(neden ?? '') ?? null
  }

  const supabase = await createClient()
  const { data: mevcut } = await supabase
    .from('firma_calisanlar')
    .select(FIRMA_AUDIT_SELECT)
    .eq('id', id)
    .maybeSingle()

  const gorevMud = str(fd, 'gorev_mudurlugu')
  const gorevAlan = firmaGorevAlanlari(fd, mevcut)
  if (gorevAlan.hata) return { hata: gorevAlan.hata }

  const { yerleskeHarita, sirketYerleskeHarita } = await firmaYerleskeHaritalariYukle(supabase)
  const yerleskeSonuc = firmaYerleskeAta({
    yerleskeHarita,
    sirketYerleskeHarita,
    gorevMud,
    mevcutMud: mevcut?.gorev_mudurlugu,
    mevcutYerleskeId: (mevcut as { yerleske_adresi_id?: number | null } | null)?.yerleske_adresi_id,
    formYerleskeVar: fd.has('yerleske_adresi_id'),
    formYerleskeRaw: String(fd.get('yerleske_adresi_id') ?? '').trim(),
  })
  if (yerleskeSonuc.hata) return { hata: yerleskeSonuc.hata }
  const yerleske_adresi_id = yerleskeSonuc.yerleskeId

  const guncelleme = {
    ad_soyad,
    sira_no:             str(fd, 'sira_no'),
    sicil_no:            str(fd, 'sicil_no'),
    tckn:                str(fd, 'tckn'),
    cinsiyet:            str(fd, 'cinsiyet'),
    dogum_tarihi:        tarih(fd, 'dogum_tarihi'),
    ogrenim:             str(fd, 'ogrenim'),
    telefon:             str(fd, 'telefon'),
    e_posta:             str(fd, 'e_posta'),
    kuruma_giris_tarihi: tarih(fd, 'kuruma_giris_tarihi'),
    gorev_mudurlugu:     gorevMud,
    gorevi:              str(fd, 'gorevi'),
    meslegi:             str(fd, 'meslegi'),
    hakedis_mudurlugu:   str(fd, 'hakedis_mudurlugu'),
    ayrilis_tarihi:      ayrilisTarihi,
    ayrilis_nedeni:      str(fd, 'ayrilis_nedeni'),
    yerleske_adresi_id,
    gorev_turu:              gorevAlan.gorev_turu,
    gorev_turu_tarihi:       gorevAlan.gorev_turu_tarihi,
    gorev_turu_bitis_tarihi: gorevAlan.gorev_turu_bitis_tarihi,
    gorev_turu_aciklama:     gorevAlan.gorev_turu_aciklama,
    gorev_turu_yemek_hakki:  gorevAlan.gorev_turu_yemek_hakki,
    gorev_durumu:            gorevAlan.gorev_durumu,
  }

  const { error } = await supabase.from('firma_calisanlar').update(guncelleme).eq('id', id)
  if (error) return { hata: error.message }

  const oncekiSnap = firmaAuditSnapshot(mevcut ?? {})
  const sonrakiSnap = firmaAuditSnapshot({ ...mevcut, ...guncelleme })
  const degisiklikler = alanDegisiklikleriHesapla(oncekiSnap, sonrakiSnap, FIRMA_ALAN_ETIKETLERI)
  if (degisiklikler.length > 0) {
    const payload = degisiklikPayload(degisiklikler)
    await writeFirmaAuditLogSafe(supabase, {
      firmaId: id,
      islem: 'Güncelle',
      ozet: degisiklikOzeti(degisiklikler, 'ADABEL personeli güncellendi'),
      onceki: payload.onceki,
      sonraki: payload.sonraki,
    })
  }

  await gorevYeriListeSenkronizeEt(supabase, {
    otomatikEkleKeys: [`firma:${id}`],
  })

  revalidatePath('/firma-calisanlar')
  await revalidateFirmaCalisanPaths(id)
  return {}
}

export async function firmaSil(id: number): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const { data: mevcut } = await supabase
    .from('firma_calisanlar')
    .select(FIRMA_AUDIT_SELECT)
    .eq('id', id)
    .maybeSingle()

  const { error } = await supabase.from('firma_calisanlar').delete().eq('id', id)
  if (error) return { hata: error.message }

  if (mevcut) {
    const oncekiSnap = firmaAuditSnapshot(mevcut)
    const ad = String(mevcut.ad_soyad ?? '').trim() || `#${id}`
    await writeFirmaAuditLogSafe(supabase, {
      firmaId: id,
      islem: 'Sil',
      ozet: `ADABEL personeli silindi (${ad}).`,
      onceki: oncekiSnap,
    })
  }

  await gorevYeriListeSenkronizeEt(supabase)

  revalidatePath('/firma-calisanlar')
  return {}
}
