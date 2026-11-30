'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { revalidatePersonelDetayPaths } from '@/lib/revalidate-personel'
import { ggAayyyyToIso } from '@/lib/tarih'
import { dogrulaAyrilisAlanlari, personelPasifMi } from '@/lib/personel-ayrilis'
import { kadroDurumuHesapla, kadroPersonelHareketSecilebilirMi } from '@/lib/kadro-durum'
import { kadroPasifeAlPersonelIcin } from '@/lib/kadro-ayrilis-personel'
import { writeKadroBosaltmaAuditLoglari } from '@/lib/kadro-audit'
import {
  TERFI_AUDIT_SELECT,
  TERFI_KATSAYI_ALAN_ETIKETLERI,
  logTerfiDegisiklikSafe,
  terfiAuditSnapshot,
} from '@/lib/terfi-audit'
import {
  writePersonelAuditLogSafe,
  alanDegisiklikleriHesapla,
  degisiklikOzeti,
  degisiklikPayload,
} from '@/lib/personel-audit'
import { personelHareketIslemNoUret } from '@/lib/personel-hareket-islem-no'
import { aktifKadroAtamasiAyniTip } from '@/lib/personel-hareket-kadro'
import {
  type PersonelHareketDegistirVeri,
  yuklePersonelHareketDegistirVeri,
} from '@/lib/personel-hareket-degistir-yukle'
import { terfiKaydiBul, terfiRolEtiketi, type TerfiKadroBaglam } from '@/lib/terfi-kadro-esleme'
import { sortTanimOgrenimByIsim } from '@/lib/ogrenim-sira'
import { teknisyenEkGostergeBaglamKur } from '@/lib/kazanc-teknisyen-ek-gosterge'
import type { KazancPuan } from '@/lib/terfi-ettir-hesap'
import {
  personelHareketKazancKiyasHesapla,
  type PersonelHareketKazancKiyasSonuc,
} from '@/lib/personel-hareket-kazanc-kiyas'
import { kazancLookupYedekOgrenimIds } from '@/lib/kazanc-ogrenim-sec'
import { kazancLookupOzelKalemIle, ozelKalemUnvanIdleri } from '@/lib/kazanc-ozel-kalem'
import { yuruttuguUnvanKolonuYokMu } from '@/lib/kazanc-yuruttugu-unvan'
import { gorevYeriListeSicilSenkronizeEt } from '@/lib/rapor-gorev-yerine-gore-liste-sync'
import { uygulaVekilMudurFarkSicil } from '@/lib/kazanc-vekil-mudur-fark-uygula'
import {
  personelHareketiOncesiOrgSemaDondur,
  personelHareketiSonrasiOrgSemaSurumu,
} from '@/lib/organizasyon-sema-surum'

const HAREKET_ALAN_ETIKETLERI: Record<string, string> = {
  hareket_tipi:         'Hareket Tipi',
  yururluk_tarihi:      'Yürürlük Tarihi',
  kadro_sira_no:        'Kadro Sıra No',
  yeni_gorev_yeri:      'Yeni Görev Yeri',
  yeni_unvan:           'Yeni Unvan',
  yeni_sinif:           'Yeni Sınıf',
  yeni_kadro_derecesi:  'Yeni Kadro Derecesi',
  yeni_kha_derece:      'KHA Derece',
  yeni_kha_kademe:      'KHA Kademe',
  yeni_ekea_derece:     'EKEA Derece',
  yeni_ekea_kademe:     'EKEA Kademe',
  yeni_kidem_yili:      'Kıdem Yılı',
  yeni_oht:             'ÖHT',
  yeni_igz:             'Yan Ödeme',
  yeni_ek_odeme:        'Ek Ödeme',
  yeni_ek_gosterge:     'Ek Gösterge',
  ise_baslama_tarihi:   'İşe Başlama Tarihi',
  ayrilis_tarihi:       'Ayrılış Tarihi',
  ayrilis_nedeni:       'Ayrılış Nedeni',
  dayanak:              'Dayanak',
  aciklama:             'Açıklama',
  dagitim_mudurlukleri: 'Dağıtım Müdürlükleri',
}

function trTarih(v: string | null): string {
  if (!v) return ''
  const [y, m, d] = v.slice(0, 10).split('-')
  return d && m && y ? `${d}.${m}.${y}` : v
}

function hedefKadroKaydi(input: {
  onceki_kadro_id: number | null
  onceki_kadro_rol: 'asil' | 'vekil'
  yeni_kadro_id: number | null
  yeni_kadro_rol: 'asil' | 'vekil'
  kadro_bosalt?: boolean
}): { kadro_id: number | null; kadro_rol: 'asil' | 'vekil' | null } {
  if (input.yeni_kadro_id) return { kadro_id: input.yeni_kadro_id, kadro_rol: input.yeni_kadro_rol }
  // İlişkilendirilen kadroyu boşalt: önceki kadroya bağlama; ilişki koparılır.
  if (input.kadro_bosalt) return { kadro_id: null, kadro_rol: null }
  if (input.onceki_kadro_id) return { kadro_id: input.onceki_kadro_id, kadro_rol: input.onceki_kadro_rol }
  return { kadro_id: null, kadro_rol: null }
}

function formOncekiKadro(
  formData: FormData,
  yedek: { kadro_id: number | null; kadro_rol: 'asil' | 'vekil' },
): { kadro_id: number | null; kadro_rol: 'asil' | 'vekil' } {
  const raw = String(formData.get('onceki_kadro_id') ?? '').trim()
  const parsed = raw ? Number.parseInt(raw, 10) : NaN
  const id = Number.isFinite(parsed) && parsed > 0 ? parsed : null
  const rol = String(formData.get('onceki_kadro_rol') ?? '').trim().toLowerCase() === 'vekil' ? 'vekil' : 'asil'
  if (id) return { kadro_id: id, kadro_rol: rol }
  return yedek
}

function str(fd: FormData, key: string): string | null {
  const v = String(fd.get(key) ?? '').trim()
  return v || null
}

function tarihStr(fd: FormData, key: string): string | null {
  const v = str(fd, key)
  if (!v) return null
  return ggAayyyyToIso(v) ?? v
}

async function terfiSenkronPersonelHareketinden(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sicil_no: string,
  hareketId: number,
  guncelleme: Record<string, string | null>,
  ctx: TerfiKadroBaglam,
): Promise<string | undefined> {
  const rolEtiket = terfiRolEtiketi(ctx.kadro_rol)
  let sonTerfi = await terfiKaydiBul(supabase, sicil_no, ctx, { yalnizAyniRol: true })
  if (sonTerfi && rolEtiket && terfiRolEtiketi(sonTerfi.rol) !== rolEtiket) {
    sonTerfi = null
  }

  if (!sonTerfi?.id) {
    const { data: inserted, error: insertErr } = await supabase
      .from('terfi_hareketleri')
      .insert({
        sicil_no,
        rol: rolEtiket,
        kadro_id: ctx.kadro_id ?? null,
        kadro_sira_no: ctx.kadro_sira_no ?? null,
        ...guncelleme,
      })
      .select(`id, ${TERFI_AUDIT_SELECT}`)
      .single()
    if (insertErr) return insertErr.message
    sonTerfi = inserted as NonNullable<typeof sonTerfi>
    await logTerfiDegisiklikSafe(supabase, {
      sicil_no,
      terfiId: inserted!.id,
      islem: 'Hareket Senkron',
      ozetBaslik: 'Personel hareketi ile yeni terfi kaydı oluşturuldu',
      onceki: {},
      sonraki: terfiAuditSnapshot({ ...inserted, ...guncelleme }, TERFI_KATSAYI_ALAN_ETIKETLERI),
      ozetEk: hareketId > 0 ? `(hareket #${hareketId})` : undefined,
    })
    return undefined
  }

  const oncekiSnap = terfiAuditSnapshot(sonTerfi, TERFI_KATSAYI_ALAN_ETIKETLERI)
  const metaGuncelleme: Record<string, string | number | null> = {}
  if (rolEtiket && sonTerfi.rol !== rolEtiket) metaGuncelleme.rol = rolEtiket
  if (ctx.kadro_sira_no && sonTerfi.kadro_sira_no !== ctx.kadro_sira_no) {
    metaGuncelleme.kadro_sira_no = ctx.kadro_sira_no
  }
  if (ctx.kadro_id && sonTerfi.kadro_id !== ctx.kadro_id) metaGuncelleme.kadro_id = ctx.kadro_id

  const { error: terfiErr } = await supabase
    .from('terfi_hareketleri')
    .update({ ...metaGuncelleme, ...guncelleme })
    .eq('id', sonTerfi.id)
  if (terfiErr) return terfiErr.message

  await logTerfiDegisiklikSafe(supabase, {
    sicil_no,
    terfiId: sonTerfi.id,
    islem: 'Hareket Senkron',
    ozetBaslik: 'Personel hareketi ile terfi senkronize edildi',
    onceki: oncekiSnap,
    sonraki: terfiAuditSnapshot({ ...sonTerfi, ...metaGuncelleme, ...guncelleme }, TERFI_KATSAYI_ALAN_ETIKETLERI),
    ozetEk: hareketId > 0 ? `(hareket #${hareketId})` : undefined,
  })
  return undefined
}

/** Yeni kayıt ekranında personel seçimi — tam sayfa yenilemesi olmadan veri yükler */
export async function personelHareketPersonelYukle(
  sicil_no: string,
): Promise<{ hata?: string } & Partial<PersonelHareketDegistirVeri>> {
  const sicil = String(sicil_no ?? '').trim()
  if (!sicil) return { hata: 'Sicil no gerekli.' }
  const supabase = await createClient()
  const veri = await yuklePersonelHareketDegistirVeri(supabase, sicil, { yeniKayit: true, hafif: false })
  if (!veri.personel) return { hata: 'Personel bulunamadı.' }
  return veri
}

async function kadroAtamasiniGuncelle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  input: {
    sicil_no: string | null | undefined
    onceki_kadro_id: number | null
    onceki_kadro_rol: 'asil' | 'vekil'
    yeni_kadro_id: number | null
    yeni_kadro_rol: 'asil' | 'vekil'
  },
): Promise<{ hata?: string }> {
  const sicil = String(input.sicil_no ?? '').trim()
  if (!sicil) return {}

  const yeniKadroId = input.yeni_kadro_id
  const yeniRol = input.yeni_kadro_rol === 'vekil' ? 'vekil' : 'asil'

  async function yeniKadroyaAta(kadroId: number): Promise<{ hata?: string }> {
    const { data: yeni, error: yeniErr } = await supabase
      .from('kadro_hareketleri')
      .select('id, statu, durumu')
      .eq('id', kadroId)
      .limit(1)
      .maybeSingle()
    if (yeniErr) return { hata: yeniErr.message }
    if (!yeni) return { hata: 'Yeni kadro kaydı bulunamadı.' }

    if (!kadroPersonelHareketSecilebilirMi(yeni)) {
      return { hata: 'Seçilen kadro boş olmalıdır. Lütfen listeyi yenileyin.' }
    }

    const yeniUpdate: {
      asil?: string | null
      vekil?: string | null
      durumu?: 'Dolu' | 'Vekil' | 'Boş'
      ayrilis_tarihi?: string | null
      ayrilis_nedeni?: string | null
    } = {
      ayrilis_tarihi: null,
      ayrilis_nedeni: null,
    }

    if (yeniRol === 'asil') {
      yeniUpdate.asil = sicil
      yeniUpdate.durumu = 'Dolu'
    } else {
      yeniUpdate.vekil = sicil
      yeniUpdate.durumu = 'Vekil'
    }

    const { error: yeniUpErr } = await supabase
      .from('kadro_hareketleri')
      .update(yeniUpdate)
      .eq('id', yeni.id)
    if (yeniUpErr) return { hata: yeniUpErr.message }
    return {}
  }

  // İlk atama: önceki kadro yok
  if (!input.onceki_kadro_id) {
    if (!yeniKadroId) return {}
    return yeniKadroyaAta(yeniKadroId)
  }

  const oncekiRol = input.onceki_kadro_rol
  if (yeniKadroId && yeniKadroId === input.onceki_kadro_id) return {}

  const { data: onceki, error: oncekiErr } = await supabase
    .from('kadro_hareketleri')
    .select('id, asil, vekil')
    .eq('id', input.onceki_kadro_id)
    .limit(1)
    .maybeSingle()
  if (oncekiErr) return { hata: oncekiErr.message }
  if (!onceki) return { hata: 'Mevcut kadro kaydı bulunamadı.' }

  const oncekiAsil = String(onceki.asil ?? '').trim()
  const oncekiVekil = String(onceki.vekil ?? '').trim()
  const oncekiUpdate: { asil?: string | null; vekil?: string | null; durumu?: 'Dolu' | 'Vekil' | 'Boş' } = {}
  if (oncekiRol === 'asil' && oncekiAsil === sicil) oncekiUpdate.asil = null
  if (oncekiRol === 'vekil' && oncekiVekil === sicil) oncekiUpdate.vekil = null

  const asilSon = oncekiUpdate.asil === null ? '' : oncekiAsil
  const vekilSon = oncekiUpdate.vekil === null ? '' : oncekiVekil
  oncekiUpdate.durumu = kadroDurumuHesapla(asilSon || null, vekilSon || null)

  const { error: oncekiUpErr } = await supabase
    .from('kadro_hareketleri')
    .update(oncekiUpdate)
    .eq('id', onceki.id)
  if (oncekiUpErr) return { hata: oncekiUpErr.message }

  if (!yeniKadroId) return {}
  return yeniKadroyaAta(yeniKadroId)
}

async function kadroMudurlukleriniEsitle(
  supabase: Awaited<ReturnType<typeof createClient>>,
  sicil_no: string | null | undefined,
  kadro_sira_no: string | null | undefined,
  yeni_gorev_yeri: string | null | undefined,
): Promise<{ hata?: string }> {
  if (!sicil_no || !kadro_sira_no || !yeni_gorev_yeri) return {}
  const sicil = sicil_no.trim()
  const kadroNo = kadro_sira_no.trim()
  const mudurluk = yeni_gorev_yeri.trim()
  if (!sicil || !kadroNo || !mudurluk) return {}

  const { data: byKadroNo, error: byKadroNoErr } = await supabase
    .from('kadro_hareketleri')
    .update({
      kadro_mudurlugu: mudurluk,
      gorev_mudurlugu: mudurluk,
    })
    .eq('kadro_sira_no', kadroNo)
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .is('ayrilis_tarihi', null)
    .select('id')
  if (byKadroNoErr) return { hata: byKadroNoErr.message }
  if ((byKadroNo ?? []).length > 0) return {}

  // Kadro sıra no birebir eşleşmezse (eski/boş/format farkı), personelin aktif kadrolarını güncelle.
  const { data: byAktif, error: byAktifErr } = await supabase
    .from('kadro_hareketleri')
    .update({
      kadro_mudurlugu: mudurluk,
      gorev_mudurlugu: mudurluk,
    })
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .is('ayrilis_tarihi', null)
    .select('id')
  if (byAktifErr) return { hata: byAktifErr.message }
  if ((byAktif ?? []).length > 0) return {}

  // Son çare: ayrılışlı eski satırlar dahil personelin tüm kadrolarında aynı sıra no varsa güncelle.
  const { data: byAll, error: byAllErr } = await supabase
    .from('kadro_hareketleri')
    .update({
      kadro_mudurlugu: mudurluk,
      gorev_mudurlugu: mudurluk,
    })
    .eq('kadro_sira_no', kadroNo)
    .or(`asil.eq.${sicil},vekil.eq.${sicil}`)
    .select('id')
  if (byAllErr) return { hata: byAllErr.message }
  if ((byAll ?? []).length > 0) return {}

  return {
    hata:
      'Kadro müdürlüğü güncellenemedi: personel için eşleşen kadro satırı bulunamadı. (Sicil/Kadro Sıra No kontrol edin.)',
  }
  return {}
}

export async function personelHareketiGuncelle(
  id: number,
  formData: FormData
): Promise<{ hata?: string }> {
  const supabase = await createClient()
  const hareket_tipi = str(formData, 'hareket_tipi')
  if (!hareket_tipi) return { hata: 'Hareket Tipi seçimini tamamlayınız.' }
  const { data: row } = await supabase
    .from('personel_hareketleri')
    .select(`sicil_no, ${Object.keys(HAREKET_ALAN_ETIKETLERI).join(', ')}`)
    .eq('id', id)
    .single()
  const oncekiHareket = (row ?? null) as Record<string, unknown> | null
  const sicil_no = oncekiHareket?.sicil_no as string | undefined
  const yeni_kha_derece = str(formData, 'yeni_kha_derece')
  const yeni_kha_kademe = str(formData, 'yeni_kha_kademe')
  const yeni_ekea_derece = str(formData, 'yeni_ekea_derece')
  const yeni_ekea_kademe = str(formData, 'yeni_ekea_kademe')
  const yeni_kidem_yili = str(formData, 'yeni_kidem_yili')
  const yeni_kha_tarihi = tarihStr(formData, 'yeni_kha_tarihi')
  const yeni_ekea_tarihi = tarihStr(formData, 'yeni_ekea_tarihi')
  const yeni_kidem_tarihi = tarihStr(formData, 'yeni_kidem_tarihi')
  const yeni_iyi_hal_terfi_tarihi = tarihStr(formData, 'yeni_iyi_hal_terfi_tarihi')
  const yeni_oht = str(formData, 'yeni_oht')
  const yeni_yan_odeme = str(formData, 'yeni_igz')
  const yeni_ek_odeme = str(formData, 'yeni_ek_odeme')
  const yeni_ek_gosterge = str(formData, 'yeni_ek_gosterge')
  const yeni_sds_orani = str(formData, 'yeni_sds_orani')
  const kadro_sira_no = str(formData, 'kadro_sira_no')
  const yeni_gorev_yeri = str(formData, 'yeni_gorev_yeri')
  const kadro_bosalt = String(formData.get('kadro_bosalt') ?? '').trim() === '1'
  const yeni_kadro_id_raw = String(formData.get('yeni_kadro_id') ?? '').trim()
  const yeni_kadro_id_parsed = yeni_kadro_id_raw ? Number.parseInt(yeni_kadro_id_raw, 10) : NaN
  const yeni_kadro_id =
    kadro_bosalt
      ? null
      : Number.isFinite(yeni_kadro_id_parsed) && yeni_kadro_id_parsed > 0
        ? yeni_kadro_id_parsed
        : null
  const yeni_kadro_rol = String(formData.get('yeni_kadro_rol') ?? '').trim().toLowerCase() === 'vekil' ? 'vekil' : 'asil'
  const ayniTipAtama = sicil_no
    ? await aktifKadroAtamasiAyniTip(supabase, sicil_no, yeni_kadro_rol)
    : null
  const oncekiVarsayilan = {
    kadro_id: ayniTipAtama?.kadro_id ?? null,
    kadro_rol: (ayniTipAtama?.kadro_rol ?? yeni_kadro_rol) as 'asil' | 'vekil',
  }
  const onceki = kadro_bosalt
    ? formOncekiKadro(formData, oncekiVarsayilan)
    : oncekiVarsayilan
  const onceki_kadro_id = onceki.kadro_id
  const onceki_kadro_rol = onceki.kadro_rol
  const ayrilis_tarihi = tarihStr(formData, 'ayrilis_tarihi')
  const ayrilis_nedeni = str(formData, 'ayrilis_nedeni')
  const ayrilisHata = dogrulaAyrilisAlanlari(ayrilis_tarihi, ayrilis_nedeni)
  if (ayrilisHata) return { hata: ayrilisHata }

  const kadroKaydi = hedefKadroKaydi({
    onceki_kadro_id,
    onceki_kadro_rol,
    yeni_kadro_id,
    yeni_kadro_rol,
    kadro_bosalt,
  })

  const guncellemePayload = {
    hareket_tipi,
    yururluk_tarihi:       tarihStr(formData, 'yururluk_tarihi'),
    kadro_sira_no:         kadro_bosalt ? null : str(formData, 'kadro_sira_no'),
    kadro_id:              kadroKaydi.kadro_id,
    kadro_rol:             kadroKaydi.kadro_rol,
    yeni_gorev_yeri:       kadro_bosalt ? null : str(formData, 'yeni_gorev_yeri'),
    yeni_unvan:            kadro_bosalt ? null : str(formData, 'yeni_unvan'),
    yeni_sinif:            kadro_bosalt ? null : str(formData, 'yeni_sinif'),
    yeni_kadro_derecesi:   kadro_bosalt ? null : str(formData, 'yeni_kadro_derecesi'),
    yeni_kha_derece:       kadro_bosalt ? null : yeni_kha_derece,
    yeni_kha_kademe:       kadro_bosalt ? null : yeni_kha_kademe,
    yeni_ekea_derece:      kadro_bosalt ? null : yeni_ekea_derece,
    yeni_ekea_kademe:      kadro_bosalt ? null : yeni_ekea_kademe,
    yeni_kidem_yili:       kadro_bosalt ? null : yeni_kidem_yili,
    yeni_oht:              kadro_bosalt ? null : yeni_oht,
    yeni_igz:              kadro_bosalt ? null : yeni_yan_odeme,
    yeni_ek_odeme:         kadro_bosalt ? null : yeni_ek_odeme,
    yeni_ek_gosterge:      kadro_bosalt ? null : yeni_ek_gosterge,
    ise_baslama_tarihi:    tarihStr(formData, 'ise_baslama_tarihi'),
    ayrilis_tarihi,
    ayrilis_nedeni,
    dayanak:               str(formData, 'dayanak'),
    aciklama:              str(formData, 'aciklama'),
    dagitim_mudurlukleri:  str(formData, 'dagitim_mudurlukleri'),
  }
  const { data: updated, error } = await supabase.from('personel_hareketleri')
    .update(guncellemePayload).eq('id', id).select('public_id').single()

  if (error) return { hata: error.message }

  await supabase
    .from('personel_hareketleri')
    .update({ kayit_no: personelHareketIslemNoUret(id) })
    .eq('id', id)

  if (sicil_no) {
    const degisiklikler = alanDegisiklikleriHesapla(oncekiHareket, guncellemePayload, HAREKET_ALAN_ETIKETLERI)
    if (degisiklikler.length > 0) {
      const payload = degisiklikPayload(degisiklikler)
      await writePersonelAuditLogSafe(supabase, {
        sicil_no,
        modul: 'personel',
        islem: 'Hareket Güncelle',
        ozet: degisiklikOzeti(degisiklikler, 'Personel hareketi güncellendi'),
        ref_table: 'personel_hareketleri',
        ref_id: String(id),
        onceki: payload.onceki,
        sonraki: payload.sonraki,
      })
    }
  }

  const orgSurumOpts = {
    islemTarihi: new Date().toISOString(),
    oncekiKadroId: onceki_kadro_id,
    yeniKadroId: yeni_kadro_id,
    eskiUnvan: str(formData, 'eski_unvan'),
    yeniUnvan: kadro_bosalt ? null : str(formData, 'yeni_unvan'),
  }
  const orgDonduruldu = await personelHareketiOncesiOrgSemaDondur(supabase, orgSurumOpts)

  const pasif = personelPasifMi({ ayrilis_tarihi, ayrilis_nedeni })
  if (pasif && sicil_no && ayrilis_tarihi && ayrilis_nedeni) {
    const kadroAyrilis = await kadroPasifeAlPersonelIcin(supabase, sicil_no, ayrilis_tarihi, ayrilis_nedeni)
    if (kadroAyrilis.hata) return { hata: kadroAyrilis.hata }
    if ((kadroAyrilis.bosaltmaKayitlari ?? []).length > 0) {
      await writeKadroBosaltmaAuditLoglari(supabase, {
        sicil_no,
        ayrilis_nedeni,
        ayrilis_tarihi,
        kayitlar: kadroAyrilis.bosaltmaKayitlari!,
      })
    }
  } else {
    const kadroAtama = await kadroAtamasiniGuncelle(supabase, {
      sicil_no,
      onceki_kadro_id,
      onceki_kadro_rol,
      yeni_kadro_id,
      yeni_kadro_rol,
    })
    if (kadroAtama.hata) return { hata: kadroAtama.hata }
    if (!kadro_bosalt) {
      const kadroSync = await kadroMudurlukleriniEsitle(supabase, sicil_no, kadro_sira_no, yeni_gorev_yeri)
      if (kadroSync.hata) return { hata: kadroSync.hata }
    }
  }

  // Kadro boşaltma: yalnızca ilişki koparılır; terfi/kazanç senkronu ve vekil-müdür hesabı çalışmaz.
  if (!kadro_bosalt && sicil_no) {
    const terfiHata = await terfiSenkronPersonelHareketinden(supabase, sicil_no, id, {
      kha_derece: yeni_kha_derece,
      kha_kademe: yeni_kha_kademe,
      ekea_derece: yeni_ekea_derece,
      ekea_kademe: yeni_ekea_kademe,
      kha_tarihi: yeni_kha_tarihi,
      ekea_tarihi: yeni_ekea_tarihi,
      kidem_yili: yeni_kidem_yili,
      kidem_tarihi: yeni_kidem_tarihi,
      iyi_hal_terfi_tarihi: yeni_iyi_hal_terfi_tarihi,
      oht: yeni_oht,
      yan_odeme: yeni_yan_odeme,
      ek_odeme: yeni_ek_odeme,
      ek_gosterge: yeni_ek_gosterge,
      sds_orani: yeni_sds_orani,
    }, {
      kadro_id: kadroKaydi.kadro_id,
      kadro_rol: kadroKaydi.kadro_rol,
      kadro_sira_no: kadro_sira_no,
    })
    if (terfiHata) return { hata: terfiHata }
  }

  if (!kadro_bosalt && sicil_no) await uygulaVekilMudurFarkSicil(supabase, sicil_no)

  await gorevYeriListeSicilSenkronizeEt(supabase, sicil_no)

  await personelHareketiSonrasiOrgSemaSurumu(supabase, {
    ...orgSurumOpts,
    donduruldu: orgDonduruldu,
  })

  revalidatePath('/personel-hareketleri')
  revalidatePath('/personel')
  revalidatePath('/personel/ayrilanlar')
  revalidatePath('/kadro')
  revalidatePath('/terfi/bilgiler')
  revalidatePath('/tanimlar/organizasyon')
  if (updated?.public_id) revalidatePath(`/link/${updated.public_id}`)
  if (sicil_no) await revalidatePersonelDetayPaths(sicil_no)
  return {}
}

/** Personel Hareketleri Değiştir: Yeni personel_hareketleri kaydı oluşturur (GAS personelHareketiKaydet karşılığı) */
export async function personelHareketiEkle(formData: FormData): Promise<{ hata?: string }> {
  const sicil_no = str(formData, 'sicil_no')
  if (!sicil_no) return { hata: 'Sicil No gerekli.' }
  const hareket_tipi = str(formData, 'hareket_tipi')
  if (!hareket_tipi) return { hata: 'Hareket Tipi seçimini tamamlayınız.' }

  const supabase = await createClient()
  const yeni_kha_derece = str(formData, 'yeni_kha_derece')
  const yeni_kha_kademe = str(formData, 'yeni_kha_kademe')
  const yeni_ekea_derece = str(formData, 'yeni_ekea_derece')
  const yeni_ekea_kademe = str(formData, 'yeni_ekea_kademe')
  const yeni_kidem_yili = str(formData, 'yeni_kidem_yili')
  const yeni_kha_tarihi = tarihStr(formData, 'yeni_kha_tarihi')
  const yeni_ekea_tarihi = tarihStr(formData, 'yeni_ekea_tarihi')
  const yeni_kidem_tarihi = tarihStr(formData, 'yeni_kidem_tarihi')
  const yeni_iyi_hal_terfi_tarihi = tarihStr(formData, 'yeni_iyi_hal_terfi_tarihi')
  const yeni_oht = str(formData, 'yeni_oht')
  const yeni_yan_odeme = str(formData, 'yeni_igz')
  const yeni_ek_odeme = str(formData, 'yeni_ek_odeme')
  const yeni_ek_gosterge = str(formData, 'yeni_ek_gosterge')
  const yeni_sds_orani = str(formData, 'yeni_sds_orani')
  const kadro_bosalt = String(formData.get('kadro_bosalt') ?? '').trim() === '1'
  const kadro_sira_no = kadro_bosalt ? null : str(formData, 'kadro_sira_no')
  const yeni_gorev_yeri = kadro_bosalt ? null : str(formData, 'yeni_gorev_yeri')
  const yeni_kadro_id_raw = String(formData.get('yeni_kadro_id') ?? '').trim()
  const yeni_kadro_id_parsed = yeni_kadro_id_raw ? Number.parseInt(yeni_kadro_id_raw, 10) : NaN
  const yeni_kadro_id =
    kadro_bosalt
      ? null
      : Number.isFinite(yeni_kadro_id_parsed) && yeni_kadro_id_parsed > 0
        ? yeni_kadro_id_parsed
        : null
  const yeni_kadro_rol = String(formData.get('yeni_kadro_rol') ?? '').trim().toLowerCase() === 'vekil' ? 'vekil' : 'asil'
  const ayniTipAtama = await aktifKadroAtamasiAyniTip(supabase, sicil_no, yeni_kadro_rol)
  const oncekiVarsayilan = {
    kadro_id: ayniTipAtama?.kadro_id ?? null,
    kadro_rol: (ayniTipAtama?.kadro_rol ?? yeni_kadro_rol) as 'asil' | 'vekil',
  }
  const onceki = kadro_bosalt
    ? formOncekiKadro(formData, oncekiVarsayilan)
    : oncekiVarsayilan
  const onceki_kadro_id = onceki.kadro_id
  const onceki_kadro_rol = onceki.kadro_rol
  const ayrilis_tarihi = tarihStr(formData, 'ayrilis_tarihi')
  const ayrilis_nedeni = str(formData, 'ayrilis_nedeni')
  const ayrilisHata = dogrulaAyrilisAlanlari(ayrilis_tarihi, ayrilis_nedeni)
  if (ayrilisHata) return { hata: ayrilisHata }

  const kadroKaydi = hedefKadroKaydi({
    onceki_kadro_id,
    onceki_kadro_rol,
    yeni_kadro_id,
    yeni_kadro_rol,
    kadro_bosalt,
  })

  const { data: inserted, error } = await supabase.from('personel_hareketleri').insert({
    sicil_no,
    hareket_tipi,
    kadro_sira_no,
    kadro_id:                       kadroKaydi.kadro_id,
    kadro_rol:                      kadroKaydi.kadro_rol,
    yururluk_tarihi:                tarihStr(formData, 'yururluk_tarihi'),
    adaylik_suresi:                 str(formData, 'adaylik_suresi'),
    asli_memuriyete_atanma_tarihi:  tarihStr(formData, 'asli_memuriyete_atanma_tarihi'),
    eski_gorev_yeri:                str(formData, 'eski_gorev_yeri'),
    eski_unvan:                     str(formData, 'eski_unvan'),
    eski_sinif:                     str(formData, 'eski_sinif'),
    eski_kadro_derecesi:            str(formData, 'eski_kadro_derecesi'),
    eski_kha_derece:                str(formData, 'eski_kha_derece'),
    eski_kha_kademe:                str(formData, 'eski_kha_kademe'),
    eski_ekea_derece:               str(formData, 'eski_ekea_derece'),
    eski_ekea_kademe:               str(formData, 'eski_ekea_kademe'),
    eski_kidem_yili:                str(formData, 'eski_kidem_yili'),
    eski_oht:                       str(formData, 'eski_oht'),
    eski_igz:                       str(formData, 'eski_igz'),
    eski_ek_odeme:                  str(formData, 'eski_ek_odeme'),
    eski_ek_gosterge:               str(formData, 'eski_ek_gosterge'),
    eski_sds_orani:                 str(formData, 'eski_sds_orani'),
    yeni_gorev_yeri,
    yeni_unvan:                     kadro_bosalt ? null : str(formData, 'yeni_unvan'),
    yeni_sinif:                     kadro_bosalt ? null : str(formData, 'yeni_sinif'),
    yeni_kadro_derecesi:            kadro_bosalt ? null : str(formData, 'yeni_kadro_derecesi'),
    yeni_kha_derece:                kadro_bosalt ? null : yeni_kha_derece,
    yeni_kha_kademe:                kadro_bosalt ? null : yeni_kha_kademe,
    yeni_ekea_derece:               kadro_bosalt ? null : yeni_ekea_derece,
    yeni_ekea_kademe:               kadro_bosalt ? null : yeni_ekea_kademe,
    yeni_kidem_yili:                kadro_bosalt ? null : yeni_kidem_yili,
    yeni_oht:                       kadro_bosalt ? null : yeni_oht,
    yeni_igz:                       kadro_bosalt ? null : yeni_yan_odeme,
    yeni_ek_odeme:                  kadro_bosalt ? null : yeni_ek_odeme,
    yeni_ek_gosterge:               kadro_bosalt ? null : yeni_ek_gosterge,
    yeni_sds_orani:                 kadro_bosalt ? null : yeni_sds_orani,
    dayanak:                        str(formData, 'dayanak'),
    aciklama:                       str(formData, 'aciklama'),
    teklif_eden:                    str(formData, 'teklif_eden'),
    onaylayan:                      str(formData, 'onaylayan'),
    ise_baslama_tarihi:             tarihStr(formData, 'ise_baslama_tarihi'),
    ayrilis_tarihi,
    ayrilis_nedeni,
    kayit_tarihi:                   null,
    kayit_no:                       null,
    dagitim_mudurlukleri:           (formData.getAll('dagitim_mudurlukleri') as string[]).filter(Boolean).join('; ') || null,
    kayit_zamani:                   new Date().toISOString(),
  }).select('id, public_id').single()

  if (error) return { hata: error.message }

  if (inserted?.id) {
    await supabase
      .from('personel_hareketleri')
      .update({ kayit_no: personelHareketIslemNoUret(inserted.id) })
      .eq('id', inserted.id)
  }

  const ayrilisOzet = ayrilis_tarihi && ayrilis_nedeni
    ? ` Ayrılış kaydedildi (${ayrilis_nedeni}, ${trTarih(ayrilis_tarihi)}).`
    : ''
  const bosaltOzet = kadro_bosalt ? ' İlişkilendirilen kadro boşaltıldı.' : ''
  await writePersonelAuditLogSafe(supabase, {
    sicil_no,
    modul: 'personel',
    islem: 'Hareket Ekle',
    ozet: `${hareket_tipi} hareketi kaydedildi.${bosaltOzet}${ayrilisOzet}`,
    ref_table: 'personel_hareketleri',
    ref_id: String(inserted?.id ?? ''),
    sonraki: {
      hareket_tipi,
      kadro_sira_no,
      yeni_gorev_yeri,
      yeni_unvan: kadro_bosalt ? null : str(formData, 'yeni_unvan'),
      yeni_sinif: kadro_bosalt ? null : str(formData, 'yeni_sinif'),
      yeni_kadro_derecesi: kadro_bosalt ? null : str(formData, 'yeni_kadro_derecesi'),
      ise_baslama_tarihi: tarihStr(formData, 'ise_baslama_tarihi'),
      ayrilis_tarihi,
      ayrilis_nedeni,
      kadro_bosalt,
    },
  })

  const orgSurumOpts = {
    islemTarihi: new Date().toISOString(),
    oncekiKadroId: onceki_kadro_id,
    yeniKadroId: yeni_kadro_id,
    eskiUnvan: str(formData, 'eski_unvan'),
    yeniUnvan: kadro_bosalt ? null : str(formData, 'yeni_unvan'),
  }
  const orgDonduruldu = await personelHareketiOncesiOrgSemaDondur(supabase, orgSurumOpts)

  const pasif = personelPasifMi({ ayrilis_tarihi, ayrilis_nedeni })
  if (pasif && ayrilis_tarihi && ayrilis_nedeni) {
    const kadroAyrilis = await kadroPasifeAlPersonelIcin(supabase, sicil_no, ayrilis_tarihi, ayrilis_nedeni)
    if (kadroAyrilis.hata) return { hata: kadroAyrilis.hata }
    if ((kadroAyrilis.bosaltmaKayitlari ?? []).length > 0) {
      await writeKadroBosaltmaAuditLoglari(supabase, {
        sicil_no,
        ayrilis_nedeni,
        ayrilis_tarihi,
        kayitlar: kadroAyrilis.bosaltmaKayitlari!,
      })
    }
  } else {
    const kadroAtama = await kadroAtamasiniGuncelle(supabase, {
      sicil_no,
      onceki_kadro_id,
      onceki_kadro_rol,
      yeni_kadro_id,
      yeni_kadro_rol,
    })
    if (kadroAtama.hata) return { hata: kadroAtama.hata }
    if (!kadro_bosalt) {
      const kadroSync = await kadroMudurlukleriniEsitle(supabase, sicil_no, kadro_sira_no, yeni_gorev_yeri)
      if (kadroSync.hata) return { hata: kadroSync.hata }
    }
  }

  if (!kadro_bosalt) {
    const terfiHata = await terfiSenkronPersonelHareketinden(supabase, sicil_no, inserted?.id ?? 0, {
      kha_derece: yeni_kha_derece,
      kha_kademe: yeni_kha_kademe,
      ekea_derece: yeni_ekea_derece,
      ekea_kademe: yeni_ekea_kademe,
      kha_tarihi: yeni_kha_tarihi,
      ekea_tarihi: yeni_ekea_tarihi,
      kidem_yili: yeni_kidem_yili,
      kidem_tarihi: yeni_kidem_tarihi,
      iyi_hal_terfi_tarihi: yeni_iyi_hal_terfi_tarihi,
      oht: yeni_oht,
      yan_odeme: yeni_yan_odeme,
      ek_odeme: yeni_ek_odeme,
      ek_gosterge: yeni_ek_gosterge,
      sds_orani: yeni_sds_orani,
    }, {
      kadro_id: kadroKaydi.kadro_id,
      kadro_rol: kadroKaydi.kadro_rol,
      kadro_sira_no: kadro_sira_no,
    })
    if (terfiHata) return { hata: terfiHata }

    await uygulaVekilMudurFarkSicil(supabase, sicil_no)
  }

  await gorevYeriListeSicilSenkronizeEt(supabase, sicil_no)

  await personelHareketiSonrasiOrgSemaSurumu(supabase, {
    ...orgSurumOpts,
    donduruldu: orgDonduruldu,
  })

  revalidatePath('/personel-hareketleri')
  revalidatePath('/personel')
  revalidatePath('/personel/ayrilanlar')
  revalidatePath('/kadro')
  revalidatePath('/terfi/bilgiler')
  revalidatePath('/tanimlar/organizasyon')
  if (inserted?.public_id) revalidatePath(`/link/${inserted.public_id}`)
  await revalidatePersonelDetayPaths(sicil_no)
  return {}
}

export async function personelHareketKazancKiyasla(
  formData: FormData,
): Promise<{ hata?: string } & Partial<PersonelHareketKazancKiyasSonuc>> {
  const sicil_no = str(formData, 'sicil_no')
  if (!sicil_no) return { hata: 'Personel seçilmedi.' }

  const supabase = await createClient()
  const [
    { data: ogRes },
    { data: tanimOg },
    { data: unvanAdRaw },
    { data: kazancRaw },
    calisanIlk,
    { data: kadroRaw },
  ] = await Promise.all([
    supabase
      .from('calisan_ogrenim')
      .select('ogrenim_turu, kadrosu_ile_ilgili, teknik_ogrenim, varsayilan, kayit_zamani, meslegi, bolum, aktif')
      .eq('sicil_no', sicil_no),
    supabase.from('tanim_ogrenim').select('id, isim').eq('aktif', true),
    supabase.from('tanim_unvan').select('id, unvan_adi, sinif_adi, destek_yardimci_birim').eq('aktif', true),
    supabase.from('tanim_kazanc_bilgisi').select('*'),
    supabase
      .from('calisan')
      .select('th_hizmet_baslangic, bilgisayar_kullaniyor, yuruttugu_unvan_id')
      .eq('sicil_no', sicil_no)
      .maybeSingle(),
    supabase
      .from('kadro_hareketleri')
      .select('asil, vekil, kadro_unvani, gorev_unvani, kadro_derecesi, ayrilis_tarihi')
      .or(`asil.eq.${sicil_no},vekil.eq.${sicil_no}`),
  ])
  const calisan = yuruttuguUnvanKolonuYokMu(calisanIlk.error?.message)
    ? (await supabase
        .from('calisan')
        .select('th_hizmet_baslangic, bilgisayar_kullaniyor')
        .eq('sicil_no', sicil_no)
        .maybeSingle()).data
    : calisanIlk.data

  const tanimOgList = sortTanimOgrenimByIsim((tanimOg ?? []).map(o => ({ id: o.id, isim: o.isim })))
  const baglam = teknisyenEkGostergeBaglamKur({
    unvanlar: (unvanAdRaw ?? []).map(u => ({ id: u.id, unvan_adi: u.unvan_adi })),
    tanimOgList,
  })
  const kazancMap = new Map<string, KazancPuan>()
  for (const row of kazancRaw ?? []) {
    kazancMap.set(`${row.unvan_id}-${row.ogrenim_id}-${row.derece}`, {
      ek_gosterge: row.ek_gosterge,
      ek_odeme: row.ek_odeme,
      oht: row.oht,
      yan_odeme: row.yan_odeme,
      yan_odeme_eksi5: row.yan_odeme_eksi5,
      yan_odeme_bilgisayarsiz: row.yan_odeme_bilgisayarsiz,
      sds_orani: row.sds_orani,
    })
  }
  const kazancLookupHam = (unvanId: number, ogrenimId: number, derece: number): KazancPuan | null =>
    kazancMap.get(`${unvanId}-${ogrenimId}-${derece}`) ?? null
  const lisansGrupIds = baglam.lisansOnlisansOgrenimIds
  const kazancLookupYedek = (unvanId: number, ogrenimId: number, derece: number): KazancPuan | null => {
    const row = kazancLookupHam(unvanId, ogrenimId, derece)
    if (row) return row
    for (const ogId of kazancLookupYedekOgrenimIds(ogrenimId, tanimOgList, lisansGrupIds)) {
      if (ogId === ogrenimId) continue
      const alt = kazancLookupHam(unvanId, ogId, derece)
      if (alt) return alt
    }
    return null
  }
  const kazancLookup = kazancLookupOzelKalemIle(
    kazancLookupYedek,
    ozelKalemUnvanIdleri((unvanAdRaw ?? []).map(u => ({ id: u.id, unvan_adi: u.unvan_adi }))),
  )

  const kadroRol = String(formData.get('yeni_kadro_rol') ?? '').trim().toLowerCase() === 'vekil' ? 'vekil' : 'asil'
  const bugun = new Date().toISOString().slice(0, 10)
  const asilKadro = (kadroRaw ?? []).find(k => {
    const t = String(k.ayrilis_tarihi ?? '').trim().slice(0, 10)
    const aktif = !t || t > bugun
    return aktif && (k.asil ?? '').trim() === sicil_no
  })
  const sonuc = personelHareketKazancKiyasHesapla({
    giris: {
      unvanAdi: str(formData, 'yeni_unvan') ?? str(formData, 'eski_unvan'),
      kadroDerecesi: str(formData, 'yeni_kadro_derecesi') ?? str(formData, 'eski_kadro_derecesi'),
      khaDerece: str(formData, 'yeni_kha_derece'),
      asilMi: kadroRol === 'asil',
      kidemYili: str(formData, 'yeni_kidem_yili'),
      ekGosterge: str(formData, 'yeni_ek_gosterge'),
      ekOdeme: str(formData, 'yeni_ek_odeme'),
      oht: str(formData, 'yeni_oht'),
      yanOdeme: str(formData, 'yeni_igz'),
      sdsOrani: str(formData, 'yeni_sds_orani'),
    },
    ogrenimRows: ogRes ?? [],
    tanimOgList,
    unvanlar: (unvanAdRaw ?? []).map(u => ({
      id: u.id,
      unvan_adi: u.unvan_adi,
      sinif_adi: u.sinif_adi,
      destek_yardimci_birim: u.destek_yardimci_birim,
    })),
    kazancLookup,
    baglam,
    thHizmetBaslangic: calisan?.th_hizmet_baslangic ?? null,
    bilgisayarKullaniyor: calisan?.bilgisayar_kullaniyor ?? null,
    yuruttuguUnvanId: (calisan as { yuruttugu_unvan_id?: number | null } | null)?.yuruttugu_unvan_id ?? null,
    kendiUnvanAdi: asilKadro
      ? String(asilKadro.kadro_unvani ?? asilKadro.gorev_unvani ?? '').trim() || str(formData, 'eski_unvan')
      : str(formData, 'eski_unvan'),
    kendiKadroDerecesi: asilKadro?.kadro_derecesi ?? str(formData, 'eski_kadro_derecesi'),
  })
  if (sonuc.satirlar.length === 0) {
    return {
      hata: sonuc.aciklama ?? 'Kazanç kuralı hesaplanamadı. Eksik bilgileri tamamlamadan personel hareketi kaydedilemez.',
    }
  }
  return sonuc
}
