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

export default async function DereceYukseltmePage() {
  const supabase = await createClient()
  const { data: hesaplar } = await supabase
    .from('derece_yukseltme_hesap')
    .select('id, sicil_no, hedef_kadro, updated_at, calisan(ad_soyad)')
    .order('updated_at', { ascending: false })

  const ids = (hesaplar ?? []).map(h => h.id)
  const hizmetByHesap = new Map<number, {
    sira_no: number
    hizmet_turu: string
    ise_giris_tarihi: string
    isten_cikis_tarihi: string | null
    aciklama: string | null
  }[]>()

  if (ids.length) {
    const { data: hizmetler } = await supabase
      .from('derece_yukseltme_hizmet')
      .select('hesap_id, sira_no, hizmet_turu, ise_giris_tarihi, isten_cikis_tarihi, aciklama')
      .in('hesap_id', ids)
      .order('sira_no')
    for (const h of hizmetler ?? []) {
      const list = hizmetByHesap.get(h.hesap_id) ?? []
      list.push(h)
      hizmetByHesap.set(h.hesap_id, list)
    }
  }

  const siciller = [...new Set((hesaplar ?? []).map(h => h.sicil_no))]
  const ogrenimBySicil = new Map<string, {
    ogrenim_turu: string | null
    mezuniyet_tarihi: string | null
    mezuniyet_yili: number | null
    okul_adi: string | null
    bolum: string | null
  }[]>()
  const askerlikBySicil = new Map<string, {
    askerlik_baslama_tarihi: string | null
    askerlik_terhis_tarihi: string | null
  }>()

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

  const kayitlar: DereceYukseltmeListeSatir[] = (hesaplar ?? []).map(h => {
    const donemler = (hizmetByHesap.get(h.id) ?? []).map(d => ({
      sira_no: d.sira_no,
      hizmet_turu: d.hizmet_turu as HizmetTuru,
      ise_giris_tarihi: d.ise_giris_tarihi,
      isten_cikis_tarihi: d.isten_cikis_tarihi,
      aciklama: d.aciklama,
    }))
    const ask = askerlikBySicil.get(h.sicil_no)
    const sonuc = hesapla68B({
      donemler,
      ogrenimler: ogrenimBySicil.get(h.sicil_no) ?? [],
      hedefKadro: h.hedef_kadro as HedefKadro,
      askerlikBaslama: ask?.askerlik_baslama_tarihi,
      askerlikTerhis: ask?.askerlik_terhis_tarihi,
    })
    const calisan = h.calisan as { ad_soyad: string | null } | null
    return {
      id: h.id,
      sicil_no: h.sicil_no,
      ad_soyad: calisan?.ad_soyad ?? null,
      hedef_etiket: hedefKadroEtiket(h.hedef_kadro as HedefKadro),
      donem_sayisi: donemler.length,
      toplam_etiket: sonuc.toplamEtiket,
      sart_mesaj: sonuc.sart.mesaj,
      updated_at: h.updated_at,
    }
  })

  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'derece_yukseltme_hesap',
    kayitlar.map(k => String(k.id)),
  )

  return <DereceYukseltmeClient kayitlar={kayitlar} auditLoglarByRefId={auditLoglarByRefId} />
}
