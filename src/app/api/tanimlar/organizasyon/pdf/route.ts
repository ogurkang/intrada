import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchAllKadroHareketleri } from '@/lib/supabase-sayfala'
import {
  BIRIM_TURU_ETIKET,
  birimPersonelMetni,
  birimPersonelTelefonMetni,
  organizasyonAgacKur,
  organizasyonPersonelIndeksKur,
  type BirimTuru,
  type KadroUnvanSatir,
  type OrganizasyonBirimSatir,
} from '@/lib/organizasyon-birim'
import { organizasyonSemaPdfBuffer } from '@/lib/organizasyon-sema-pdf'

type BirimRow = {
  id: number
  mudurluk_id: number | null
  birim_turu: string
  personel_sicil_no: string | null
  ust_birim_id: number | null
  sira_no: number | null
  tanim_mudurluk: { mudurluk_adi: string } | null
}

export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ hata: 'Geçersiz id' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: organizasyon } = await supabase
    .from('tanim_organizasyon')
    .select('id, organizasyon_adi, aktif')
    .eq('id', id)
    .maybeSingle()
  if (!organizasyon) return NextResponse.json({ hata: 'Organizasyon bulunamadı' }, { status: 404 })

  const [{ data: birimRaw }, { data: kadroRaw }, { data: telefonRaw }] = await Promise.all([
    supabase
      .from('tanim_organizasyon_birim')
      .select('id, mudurluk_id, birim_turu, personel_sicil_no, ust_birim_id, sira_no, tanim_mudurluk ( mudurluk_adi )')
      .eq('organizasyon_id', id),
    fetchAllKadroHareketleri(
      supabase,
      'durumu, kadro_unvani, gorev_unvani, kadro_mudurlugu, gorev_mudurlugu, asil, vekil, asil_calisan:calisan!kadro_hareketleri_asil_fkey ( ad_soyad ), vekil_calisan:calisan!kadro_hareketleri_vekil_fkey ( ad_soyad )',
      q => q.in('durumu', ['Dolu', 'Vekil']),
    ),
    supabase.from('calisan').select('sicil_no, telefon'),
  ])

  const indeks = organizasyonPersonelIndeksKur((kadroRaw ?? []) as unknown as KadroUnvanSatir[])
  const sicilTelefon = new Map<string, string>()
  for (const t of telefonRaw ?? []) {
    const tel = String(t.telefon ?? '').trim()
    if (tel) sicilTelefon.set(String(t.sicil_no), tel)
  }

  const birimler: OrganizasyonBirimSatir[] = ((birimRaw ?? []) as unknown as BirimRow[]).map(b => {
    const birim_turu = (b.birim_turu as BirimTuru) ?? 'mudurluk'
    const mudurlukAdi = b.tanim_mudurluk?.mudurluk_adi ?? null
    const ad =
      birim_turu === 'mudurluk' ? (mudurlukAdi ?? '(silinmiş müdürlük)') : BIRIM_TURU_ETIKET[birim_turu]
    return {
      id: b.id,
      birim_turu,
      mudurluk_id: b.mudurluk_id,
      personel_sicil_no: b.personel_sicil_no,
      ad,
      personel_adi: birimPersonelMetni(indeks, birim_turu, mudurlukAdi, b.personel_sicil_no, true),
      personel_telefon: birimPersonelTelefonMetni(
        indeks,
        sicilTelefon,
        birim_turu,
        mudurlukAdi,
        b.personel_sicil_no,
        true,
      ),
      ust_birim_id: b.ust_birim_id,
      sira_no: b.sira_no ?? 0,
    }
  })

  const pdf = await organizasyonSemaPdfBuffer({
    organizasyonAdi: organizasyon.organizasyon_adi,
    aktif: organizasyon.aktif,
    agac: organizasyonAgacKur(birimler),
  })

  const guvenli = organizasyon.organizasyon_adi
    .replace(/[^\w\u00C0-\u024F\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60)
  const dosyaAdi = `${guvenli || `Organizasyon_${id}`}.pdf`
  // HTTP başlığı yalnızca ASCII taşır; Türkçe karakterler filename* ile iletilir.
  const asciiAd = dosyaAdi
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/[^\x20-\x7E]/g, '_')

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${asciiAd}"; filename*=UTF-8''${encodeURIComponent(dosyaAdi)}`,
    },
  })
}
