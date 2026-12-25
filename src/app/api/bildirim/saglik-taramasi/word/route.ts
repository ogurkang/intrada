import { bildirimYoneticiMi, bildirimSayfaErisimAl } from '@/lib/bildirim-erisim'
import { NextResponse } from 'next/server'
import { Packer } from 'docx'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { saglikTaramasiFormOku } from '@/lib/saglik-taramasi'
import { saglikTaramasiPersonelDoldur } from '@/lib/saglik-taramasi-on-doldur'
import { saglikTaramasiWordDocument } from '@/lib/saglik-taramasi-word'

export async function GET(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Oturum gerekli.' }, { status: 401 })

    const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
    const { searchParams } = new URL(req.url)
    const id = parseInt(String(searchParams.get('id') ?? ''), 10)
    if (!Number.isFinite(id)) return NextResponse.json({ error: 'Kayıt belirtilmedi.' }, { status: 400 })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: kayit } = await (supabase as any)
      .from('saglik_taramasi_bildirimleri')
      .select('id, sicil_no, ad_soyad, tckn, form_json')
      .eq('id', id)
      .maybeSingle()

    if (!kayit) return NextResponse.json({ error: 'Kayıt bulunamadı.' }, { status: 404 })

    if (!bildirimYoneticiMi(access)) {
      if (
        access.mode !== 'kullanici' ||
        String(access.sicilNo ?? '').trim() !== String(kayit.sicil_no ?? '').trim()
      ) {
        return NextResponse.json({ error: 'Bu işlem için yetkiniz yok.' }, { status: 403 })
      }
    }

    const form = saglikTaramasiFormOku(kayit.form_json)
    if (!form.ad_soyad) form.ad_soyad = String(kayit.ad_soyad ?? '')
    if (!form.tckn) form.tckn = String(kayit.tckn ?? '')
    // Eğitim/okul adı güncel öğrenim kaydından gelsin (eski form_json'da eksik olabilir).
    const guncel = await saglikTaramasiPersonelDoldur(supabase, String(kayit.sicil_no ?? ''))
    if (guncel?.egitim) form.egitim = guncel.egitim
    const doc = saglikTaramasiWordDocument(form)
    const buf = await Packer.toBuffer(doc)
    const safeKey = String(kayit.sicil_no || kayit.tckn || kayit.id)
    const filename = `Saglik_Taramasi_Kontrol_Formu_${safeKey}.docx`

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="Saglik_Taramasi_Kontrol_Formu.docx"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      },
    })
  } catch (err) {
    console.error('SAGLIK_TARAMASI_WORD_HATA', err)
    return NextResponse.json({ error: 'Belge oluşturulamadı.' }, { status: 500 })
  }
}
