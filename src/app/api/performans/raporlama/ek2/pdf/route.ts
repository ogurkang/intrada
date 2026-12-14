import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { hayaletProfilDurumCoz } from '@/lib/hayalet-profil-server'
import { resolvePerformansOturum } from '@/lib/performans-oturum'
import { performansEk2FormFromRow, performansEk2ZorunluMu } from '@/lib/performans-ek2'
import { performansEk2PdfOlustur } from '@/lib/performans-ek2-pdf'
import { performansEk3TamamlanmisMi } from '@/lib/performans-ek3-rapor'
import {
  performansOrgBaglamiYukle,
  performansDegerlendirmeErisimVar,
} from '@/lib/performans-degerlendirme-amir-canli'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const degId = Number(url.searchParams.get('degerlendirme_id') ?? '0')
  if (!degId) {
    return NextResponse.json({ hata: 'degerlendirme_id gerekli.' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ hata: 'Oturum gerekli.' }, { status: 401 })

  const access = await getAppAccess(supabase, user.id)
  const hayaletDurum = await hayaletProfilDurumCoz(supabase, access)
  const oturum = await resolvePerformansOturum(supabase, user.id, access, hayaletDurum)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any
  const { data: deg, error } = await db
    .from('performans_degerlendirme')
    .select(
      'id, sicil_no, mudurluk_adi, durum, tek_amir, ortalama, amir1_sicil, amir2_sicil, ek2_guclu_yonler, ek2_gelistirilmesi_gereken, ek2_egitim_is_basinda, ek2_egitim_rotasyon, ek2_egitim_is_zenginlestirme, ek2_egitim_is_disinda, ek2_egitim_diger, ek2_egitim_diger_metin, ek2_egitim_notlar',
    )
    .eq('id', degId)
    .maybeSingle()

  if (error) return NextResponse.json({ hata: error.message }, { status: 500 })
  if (!deg) return NextResponse.json({ hata: 'Kayıt bulunamadı.' }, { status: 404 })
  if (!performansEk3TamamlanmisMi(deg.durum)) {
    return NextResponse.json({ hata: 'Değerlendirme tamamlanmamış.' }, { status: 400 })
  }
  if (!performansEk2ZorunluMu(deg.ortalama)) {
    return NextResponse.json(
      { hata: 'Bu kayıt Ek-2 kapsamında değil (ortalama > 59).' },
      { status: 400 },
    )
  }

  if (!oturum.adminBypass) {
    if (!oturum.sicil) {
      return NextResponse.json({ hata: 'Yetkiniz yok.' }, { status: 403 })
    }
    const baglam = await performansOrgBaglamiYukle(supabase)
    const erisim = performansDegerlendirmeErisimVar(
      oturum.sicil,
      { sicil_no: deg.sicil_no, mudurluk_adi: deg.mudurluk_adi },
      baglam,
    )
    if (!erisim) {
      return NextResponse.json({ hata: 'Yetkiniz yok.' }, { status: 403 })
    }
  }

  const siciller = [deg.sicil_no, deg.amir1_sicil, deg.amir2_sicil].filter(Boolean) as string[]
  const { data: calRows } = await supabase
    .from('calisan')
    .select('sicil_no, ad_soyad')
    .in('sicil_no', siciller)
  const adMap: Record<string, string> = {}
  ;(calRows ?? []).forEach(c => {
    if (c.sicil_no) adMap[c.sicil_no] = c.ad_soyad ?? c.sicil_no
  })

  const pdf = await performansEk2PdfOlustur({
    ad_soyad: adMap[deg.sicil_no] ?? deg.sicil_no,
    amir1_ad: deg.amir1_sicil ? (adMap[deg.amir1_sicil] ?? deg.amir1_sicil) : null,
    amir2_ad: deg.amir2_sicil ? (adMap[deg.amir2_sicil] ?? deg.amir2_sicil) : null,
    ortalama: deg.ortalama,
    ek2: performansEk2FormFromRow(deg),
  })

  const adGuvenli = String(adMap[deg.sicil_no] ?? deg.sicil_no)
    .replace(/[^\w\u00C0-\u024F\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
  const dosya = `Ek2_${deg.sicil_no}_${adGuvenli || 'form'}.pdf`

  return new NextResponse(new Uint8Array(pdf), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${dosya}"; filename*=UTF-8''${encodeURIComponent(dosya)}`,
      'Cache-Control': 'no-store',
    },
  })
}
