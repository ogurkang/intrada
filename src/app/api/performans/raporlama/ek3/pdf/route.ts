import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { hayaletProfilDurumCoz } from '@/lib/hayalet-profil-server'
import { resolvePerformansOturum } from '@/lib/performans-oturum'
import { performansRaporlamaVeriYukle } from '@/lib/performans-raporlama-yukle'
import { performansEk3PdfBuffer } from '@/lib/performans-ek3-pdf'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const donemId = Number(req.nextUrl.searchParams.get('donem_id'))
  const mudurlukFiltre = req.nextUrl.searchParams.get('mudurluk')?.trim() ?? ''
  if (!Number.isFinite(donemId) || donemId <= 0) {
    return NextResponse.json({ hata: 'donem_id gerekli.' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ hata: 'Oturum gerekli.' }, { status: 401 })

  const access = await getAppAccess(supabase, user.id)
  const hayaletDurum = await hayaletProfilDurumCoz(supabase, access)
  const oturum = await resolvePerformansOturum(supabase, user.id, access, hayaletDurum)

  const { hata, veri } = await performansRaporlamaVeriYukle(supabase, donemId, {
    currentSicil: oturum.sicil,
    adminBypass: oturum.adminBypass,
  })
  if (hata || !veri) {
    return NextResponse.json({ hata: hata ?? 'Veri yüklenemedi.' }, { status: 400 })
  }
  if (!veri.erisimVar) {
    return NextResponse.json({ hata: 'Bu işlem için yetkiniz yok.' }, { status: 403 })
  }

  let satirlar = veri.ek3FlatListe
  if (mudurlukFiltre) {
    satirlar = satirlar.filter(s => (s.mudurluk_adi ?? '') === mudurlukFiltre)
  }

  const donemEtiket = veri.donem.sira_no
    ? `${veri.donem.yil} / ${veri.donem.sira_no}`
    : String(veri.donem.yil)
  const dosyaDonem = veri.donem.sira_no
    ? `${veri.donem.yil}_${veri.donem.sira_no.replace(/\//g, '-')}`
    : String(veri.donem.yil)

  const buf = await performansEk3PdfBuffer({
    donemEtiket,
    mudurlukFiltre: mudurlukFiltre || undefined,
    satirlar: satirlar.map((s, i) => ({ ...s, sira: i + 1 })),
  })

  const dosyaAdi = `Ek3_Performans_Cetveli_${dosyaDonem}.pdf`
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${dosyaAdi}"`,
    },
  })
}
