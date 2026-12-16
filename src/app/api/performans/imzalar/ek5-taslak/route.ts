import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { performansAmirListesiYukle } from '@/lib/performans-amir-listesi'
import { performansKriterKodlari } from '@/lib/performans'
import { performansEk5TaslakVeri, type Ek5TaslakKriter } from '@/lib/performans-ek5-taslak'
import { performansEk5PdfOlustur } from '@/lib/performans-ek5-pdf'
import { PERFORMANS_IMZA_BUCKET } from '@/lib/performans-amir-imza'

export const runtime = 'nodejs'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function imzaIndir(supabase: any, sicil: string) {
  const { data } = await supabase
    .from('performans_amir_imza')
    .select('storage_path')
    .eq('sicil_no', sicil)
    .maybeSingle()
  if (!data?.storage_path) return null
  const { data: blob, error } = await supabase.storage.from(PERFORMANS_IMZA_BUCKET).download(String(data.storage_path))
  if (error || !blob) return null
  return Buffer.from(await blob.arrayBuffer())
}

export async function GET(req: Request) {
  const url = new URL(req.url)
  const sicil = String(url.searchParams.get('sicil') ?? '').trim()
  if (!sicil) return NextResponse.json({ hata: 'sicil gerekli.' }, { status: 400 })

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ hata: 'Oturum gerekli.' }, { status: 401 })

  const access = await getAppAccess(supabase, user.id)
  if (!isAdminLike(access)) {
    return NextResponse.json({ hata: 'Yetki yok.' }, { status: 403 })
  }

  const amirler = await performansAmirListesiYukle(supabase)
  const hedef = amirler.find(a => a.sicil_no === sicil)
  if (!hedef) return NextResponse.json({ hata: 'Amir bulunamadı.' }, { status: 404 })

  // İncelenen imza her zaman 1. amir kolonunda; varsa başka bir 2. amir de eklenir
  const amir2 =
    amirler.find(a => a.sicil_no !== sicil && a.roller.includes('2. amir') && a.imza_url) ??
    amirler.find(a => a.sicil_no !== sicil && a.roller.includes('2. amir')) ??
    null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kriterRaw } = await (supabase as any)
    .from('performans_kriter')
    .select('kod, baslik, aciklama, aktif')
    .order('kod')

  const tum: Ek5TaslakKriter[] = ((kriterRaw ?? []) as {
    kod: number
    baslik: string
    aciklama: string | null
    aktif?: boolean
  }[])
    .filter(k => k.aktif !== false)
    .map(k => ({
      kod: Number(k.kod),
      baslik: String(k.baslik),
      aciklama: k.aciklama != null ? String(k.aciklama) : null,
    }))

  const yoneticiKod = new Set(performansKriterKodlari('yonetici'))
  const yonetici = tum.filter(k => yoneticiKod.has(k.kod))
  const kriterler = yonetici.length > 0 ? yonetici : tum
  if (!kriterler.length) {
    return NextResponse.json({ hata: 'Aktif kriter yok.' }, { status: 400 })
  }

  const veri = performansEk5TaslakVeri({
    kriterler,
    amir1: {
      sicil_no: hedef.sicil_no,
      ad_soyad: hedef.ad_soyad,
      unvan: hedef.unvan,
      imza_url: hedef.imza_url,
    },
    amir2: amir2
      ? {
          sicil_no: amir2.sicil_no,
          ad_soyad: amir2.ad_soyad,
          unvan: amir2.unvan,
          imza_url: amir2.imza_url,
        }
      : null,
  })

  const [buf1, buf2] = await Promise.all([
    imzaIndir(supabase, hedef.sicil_no),
    amir2 ? imzaIndir(supabase, amir2.sicil_no) : Promise.resolve(null),
  ])

  const pdf = await performansEk5PdfOlustur(veri, { amir1: buf1, amir2: buf2 })
  const dosyaAdi = `Ek5_Imza_Taslak_${sicil.replace(/[^\w-]+/g, '_')}.pdf`

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      // Yeni sekmede görüntüleme
      'Content-Disposition': `inline; filename="${dosyaAdi}"`,
    },
  })
}
