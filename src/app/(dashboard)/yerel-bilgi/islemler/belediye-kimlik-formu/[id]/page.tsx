import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BelediyeKimlikFormuFormClient from '@/components/yerel-bilgi/BelediyeKimlikFormuFormClient'
import { belediyeBaskanSaltOku } from '../actions'
import { schemaGapClient } from '@/lib/supabase/schema-gap-client'

type BelediyeKimlikKayit = Record<string, unknown>

export default async function BelediyeKimlikFormuDetayPage({
  params,
}: {
  params: { id: string } | Promise<{ id: string }>
}) {
  const { id } = await Promise.resolve(params)
  const idNum = Number(id)
  if (!Number.isFinite(idNum) || idNum <= 0) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: dataRaw } = await schemaGapClient(supabase)
    .from('yerel_bilgi_belediye_kimlik_formu')
    .select('*')
    .eq('id', idNum)
    .maybeSingle()
  const data = dataRaw as BelediyeKimlikKayit | null
  if (!data) notFound()
  const ro = await belediyeBaskanSaltOku()

  return (
    <BelediyeKimlikFormuFormClient
      mode="detay"
      id={idNum}
      baslik="Belediye Kimlik Formu — Detay"
      geriHref="/yerel-bilgi/islemler/belediye-kimlik-formu"
      readonlyAd={ro.ad}
      readonlySoyad={ro.soyad}
      readonlyTelefon={ro.telefon}
      baslangic={{
        belediye_kurulus_yili: data.belediye_kurulus_tarihi
          ? String(data.belediye_kurulus_tarihi).slice(0, 4)
          : '',
        baskan_cinsiyeti: String(data.baskan_cinsiyeti ?? ''),
        baskan_secime_girdigi_parti: String(data.baskan_secime_girdigi_parti ?? ''),
        baskan_mevcut_parti: String(data.baskan_mevcut_parti ?? ''),
        baskan_donem: String(data.baskan_donem ?? ''),
        belediye_web_adresi: String(data.belediye_web_adresi ?? ''),
        belediye_e_posta: String(data.belediye_e_posta ?? ''),
        belediye_telefon_numarasi: String(data.belediye_telefon_numarasi ?? ''),
        belediye_faks_numarasi: String(data.belediye_faks_numarasi ?? ''),
        belediye_cagri_merkezi: String(data.belediye_cagri_merkezi ?? ''),
        belediye_onayli_sosyal_medya_hesabi: String(data.belediye_onayli_sosyal_medya_hesabi ?? ''),
        belediye_acik_adresi: String(data.belediye_acik_adresi ?? ''),
        mahalle_sayisi: data.mahalle_sayisi == null ? '' : String(data.mahalle_sayisi),
      }}
    />
  )
}

