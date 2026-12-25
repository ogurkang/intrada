import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import DereceYukseltmeClient, {
  type DereceYukseltmeListeSatir,
} from '@/components/bildirim/DereceYukseltmeClient'
import {
  hesapla68B,
  hedefKadroEtiket,
  type HedefKadro,
  type HizmetTuru,
} from '@/lib/derece-yukseltme-68b'
import { yukleKadroDereceSureBekleyenler } from '@/lib/kadro-derece-sure-data'
export default async function DereceYukseltmePage() {
  await requireBildirimAdminSayfa()
  const supabase = await createClient()

  const { data: memurListe } = await yukleKadroDereceSureBekleyenler(supabase, {
    sadeceGirisEksik: false,
    siralama: 'sicil',
  })

  const siciller = memurListe.map(m => m.sicil_no)
  const { data: hesaplar } = siciller.length
    ? await supabase
        .from('derece_yukseltme_hesap')
        .select('id, sicil_no, hedef_kadro, updated_at')
        .in('sicil_no', siciller)
    : { data: [] as { id: number; sicil_no: string; hedef_kadro: string; updated_at: string }[] }

  const hesapBySicil = new Map<string, { id: number; hedef_kadro: string; updated_at: string }>()
  for (const h of hesaplar ?? []) {
    const onceki = hesapBySicil.get(h.sicil_no)
    if (!onceki || h.updated_at > onceki.updated_at) {
      hesapBySicil.set(h.sicil_no, {
        id: h.id,
        hedef_kadro: h.hedef_kadro,
        updated_at: h.updated_at,
      })
    }
  }

  const hesapIds = [...hesapBySicil.values()].map(h => h.id)
  const hizmetByHesap = new Map<
    number,
    {
      sira_no: number
      hizmet_turu: string
      ise_giris_tarihi: string
      isten_cikis_tarihi: string | null
      aciklama: string | null
    }[]
  >()

  if (hesapIds.length) {
    const { data: hizmetler } = await supabase
      .from('derece_yukseltme_hizmet')
      .select('hesap_id, sira_no, hizmet_turu, ise_giris_tarihi, isten_cikis_tarihi, aciklama')
      .in('hesap_id', hesapIds)
      .order('sira_no')
    for (const h of hizmetler ?? []) {
      const list = hizmetByHesap.get(h.hesap_id) ?? []
      list.push(h)
      hizmetByHesap.set(h.hesap_id, list)
    }
  }

  const ogrenimBySicil = new Map<
    string,
    {
      ogrenim_turu: string | null
      mezuniyet_tarihi: string | null
      mezuniyet_yili: number | null
      okul_adi: string | null
      bolum: string | null
    }[]
  >()
  const askerlikBySicil = new Map<
    string,
    {
      askerlik_baslama_tarihi: string | null
      askerlik_terhis_tarihi: string | null
    }
  >()

  if (siciller.length) {
    const [{ data: ogrenimler }, { data: calisanlar }] = await Promise.all([
      supabase
        .from('calisan_ogrenim')
        .select('sicil_no, ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
        .in('sicil_no', siciller),
      supabase
        .from('calisan')
        .select('sicil_no, askerlik_baslama_tarihi, askerlik_terhis_tarihi')
        .in('sicil_no', siciller),
    ])
    for (const o of ogrenimler ?? []) {
      const list = ogrenimBySicil.get(o.sicil_no) ?? []
      list.push(o)
      ogrenimBySicil.set(o.sicil_no, list)
    }
    for (const c of calisanlar ?? []) {
      askerlikBySicil.set(c.sicil_no, c)
    }
  }

  const kayitlar: DereceYukseltmeListeSatir[] = memurListe.map(m => {
    const hesap = hesapBySicil.get(m.sicil_no) ?? null
    if (!hesap) {
      const sureVar =
        (m.kadro_derece_suresi_yil ?? 0) > 0 ||
        (m.kadro_derece_suresi_ay ?? 0) > 0 ||
        (m.kadro_derece_suresi_gun ?? 0) > 0
      return {
        id: null,
        sicil_no: m.sicil_no,
        ad_soyad: m.ad_soyad,
        kidem_yili: m.kidem_yili,
        hedef_etiket: '—',
        donem_sayisi: 0,
        toplam_etiket: sureVar
          ? `${m.kadro_derece_suresi_yil} yıl ${m.kadro_derece_suresi_ay} ay ${m.kadro_derece_suresi_gun} gün`
          : 'Girilmedi',
        sart_mesaj: '—',
        updated_at: '',
      }
    }

    const donemler = (hizmetByHesap.get(hesap.id) ?? []).map(d => ({
      sira_no: d.sira_no,
      hizmet_turu: d.hizmet_turu as HizmetTuru,
      ise_giris_tarihi: d.ise_giris_tarihi,
      isten_cikis_tarihi: d.isten_cikis_tarihi,
      aciklama: d.aciklama,
    }))
    const ask = askerlikBySicil.get(m.sicil_no)
    const sonuc = hesapla68B({
      donemler,
      ogrenimler: ogrenimBySicil.get(m.sicil_no) ?? [],
      hedefKadro: hesap.hedef_kadro as HedefKadro,
      askerlikBaslama: ask?.askerlik_baslama_tarihi,
      askerlikTerhis: ask?.askerlik_terhis_tarihi,
    })
    return {
      id: hesap.id,
      sicil_no: m.sicil_no,
      ad_soyad: m.ad_soyad,
      kidem_yili: m.kidem_yili,
      hedef_etiket: hedefKadroEtiket(hesap.hedef_kadro as HedefKadro),
      donem_sayisi: donemler.length,
      toplam_etiket: sonuc.toplamEtiket,
      sart_mesaj: sonuc.sart.mesaj,
      updated_at: hesap.updated_at,
    }
  })

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'derece_yukseltme_hesap',
    kayitlar.filter(k => k.id != null).map(k => String(k.id)),
  )

  return <DereceYukseltmeClient kayitlar={kayitlar} auditLoglarByRefId={auditLoglarByRefId} />
}
