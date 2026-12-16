import { NextResponse } from 'next/server'
import { performansEk5OnizleVeri } from '@/app/(dashboard)/performans/actions'
import { performansEk5PdfOlustur } from '@/lib/performans-ek5-pdf'
import { performansEk3TamamlanmisMi } from '@/lib/performans-ek3-rapor'
import { createClient } from '@/lib/supabase/server'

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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: durumRow } = await (supabase as any)
    .from('performans_degerlendirme')
    .select('durum, sicil_no')
    .eq('id', degId)
    .maybeSingle()
  if (!durumRow) return NextResponse.json({ hata: 'Kayıt bulunamadı.' }, { status: 404 })
  if (!performansEk3TamamlanmisMi(String(durumRow.durum ?? ''))) {
    return NextResponse.json({ hata: 'Değerlendirme tamamlanmamış.' }, { status: 400 })
  }

  const res = await performansEk5OnizleVeri(degId)
  if (res.hata || !res.veri) {
    return NextResponse.json({ hata: res.hata ?? 'Form yüklenemedi.' }, { status: 400 })
  }

  const buf = await performansEk5PdfOlustur(res.veri)
  const sicil = String(durumRow.sicil_no ?? res.veri.sicil_no).replace(/[^\w-]+/g, '_')
  const dosyaAdi = `Ek5_Performans_${sicil}.pdf`

  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${dosyaAdi}"`,
    },
  })
}
