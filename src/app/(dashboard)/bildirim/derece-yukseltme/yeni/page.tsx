import { requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import DereceYukseltmeFormClient from '@/components/bildirim/DereceYukseltmeFormClient'
import { listMemurPersonelForMal } from '@/lib/bildirim-personel'
import type { OgrenimKayit } from '@/lib/derece-yukseltme-68b'
interface Props {
  searchParams: Promise<{ sicil?: string }>
}

export default async function DereceYukseltmeYeniPage({ searchParams }: Props) {
  await requireBildirimAdminSayfa()
  const { sicil: sicilParam } = await searchParams
  const onSecilenSicil = String(sicilParam ?? '').trim()

  const supabase = await createClient()
  const memurlar = await listMemurPersonelForMal(supabase)
  const siciller = memurlar.map(p => p.sicil_no)

  const mudurlukBySicil = new Map<string, string | null>()
  if (siciller.length) {
    const { data: ozet } = await supabase
      .from('personel_kadro_ozet')
      .select('sicil_no, kadro_mudurlugu, gorev_mudurlugu')
      .in('sicil_no', siciller)
    for (const r of ozet ?? []) {
      if (mudurlukBySicil.has(r.sicil_no)) continue
      mudurlukBySicil.set(r.sicil_no, r.gorev_mudurlugu || r.kadro_mudurlugu || null)
    }
  }

  const personeller = memurlar.map(p => ({
    sicil_no: p.sicil_no,
    ad_soyad: p.ad_soyad,
    mudurluk: mudurlukBySicil.get(p.sicil_no) ?? null,
  }))

  const personelOnizlemeBySicil: Record<
    string,
    {
      ogrenimler: OgrenimKayit[]
      askerlik_durumu: string | null
      askerlik_baslama: string | null
      askerlik_terhis: string | null
      mudurluk: string | null
      kidem_yil: number
      kidem_ay: number
      kidem_gun: number
    }
  > = {}

  for (const s of siciller) {
    personelOnizlemeBySicil[s] = {
      ogrenimler: [],
      askerlik_durumu: null,
      askerlik_baslama: null,
      askerlik_terhis: null,
      mudurluk: mudurlukBySicil.get(s) ?? null,
      kidem_yil: 0,
      kidem_ay: 0,
      kidem_gun: 0,
    }
  }

  if (siciller.length) {
    const [{ data: ogrenimler }, { data: calisanlar }] = await Promise.all([
      supabase
        .from('calisan_ogrenim')
        .select('sicil_no, ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
        .in('sicil_no', siciller),
      supabase
        .from('calisan')
        .select(
          'sicil_no, askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi, hizmet_suresi_yil, hizmet_suresi_ay, hizmet_suresi_gun',
        )
        .in('sicil_no', siciller),
    ])
    for (const o of ogrenimler ?? []) {
      const slot = personelOnizlemeBySicil[o.sicil_no]
      if (!slot) continue
      slot.ogrenimler.push({
        ogrenim_turu: o.ogrenim_turu,
        mezuniyet_tarihi: o.mezuniyet_tarihi,
        mezuniyet_yili: o.mezuniyet_yili,
        okul_adi: o.okul_adi,
        bolum: o.bolum,
      })
    }
    for (const c of calisanlar ?? []) {
      const slot = personelOnizlemeBySicil[c.sicil_no]
      if (!slot) continue
      slot.askerlik_durumu = c.askerlik_durumu
      slot.askerlik_baslama = c.askerlik_baslama_tarihi
      slot.askerlik_terhis = c.askerlik_terhis_tarihi
      slot.kidem_yil = c.hizmet_suresi_yil ?? 0
      slot.kidem_ay = c.hizmet_suresi_ay ?? 0
      slot.kidem_gun = c.hizmet_suresi_gun ?? 0
    }
  }

  const onSecilen = onSecilenSicil
    ? personeller.find(p => p.sicil_no === onSecilenSicil) ?? null
    : null

  return (
    <div className="w-full p-4 md:p-6">
      <DereceYukseltmeFormClient
        mode="yeni"
        personeller={personeller}
        personelOnizlemeBySicil={personelOnizlemeBySicil}
        baslangic={
          onSecilen
            ? {
                sicil_no: onSecilen.sicil_no,
                ad_soyad: onSecilen.ad_soyad,
                hedef_kadro: 'derece_3_4',
                aciklama: '',
                satirlar: [],
              }
            : undefined
        }
      />
    </div>
  )
}
