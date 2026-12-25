import { bildirimYoneticiMi, bildirimSayfaErisimAl } from '@/lib/bildirim-erisim'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAppAccess } from '@/lib/app-access'
import { dereceYukseltmePdf } from '@/lib/derece-yukseltme-pdf'
import {
  hesapla68B,
  type HedefKadro,
  type HizmetTuru,
} from '@/lib/derece-yukseltme-68b'
import { askerlikDurumuGoster, askerlikSuresiMetni } from '@/lib/askerlik-suresi'
import { yagMetin } from '@/lib/derece-yukseltme-gorunum'
import { yuklePersonelHareketImzaAdlari } from '@/lib/personel-hareket-yan-alanlar'

export async function GET(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!Number.isFinite(id) || id < 1) {
    return NextResponse.json({ hata: 'Geçersiz id' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ hata: 'Oturum gerekli' }, { status: 401 })
  const access = bildirimSayfaErisimAl(true, await getAppAccess(supabase, user.id))
  if (!bildirimYoneticiMi(access)) return NextResponse.json({ hata: 'Bu işlem için yetkiniz yok' }, { status: 403 })
  const { data: hesap } = await supabase
    .from('derece_yukseltme_hesap')
    .select('id, sicil_no, hedef_kadro')
    .eq('id', id)
    .maybeSingle()
  if (!hesap) return NextResponse.json({ hata: 'Kayıt yok' }, { status: 404 })

  const [{ data: hizmetler }, { data: calisan }, { data: ogrenimler }, { data: ozet }, imzaAdlari] =
    await Promise.all([
      supabase
        .from('derece_yukseltme_hizmet')
        .select('*')
        .eq('hesap_id', id)
        .order('sira_no'),
      supabase
        .from('calisan')
        .select(
          'ad_soyad, askerlik_durumu, askerlik_baslama_tarihi, askerlik_terhis_tarihi, hizmet_suresi_yil, hizmet_suresi_ay, hizmet_suresi_gun',
        )
        .eq('sicil_no', hesap.sicil_no)
        .maybeSingle(),
      supabase
        .from('calisan_ogrenim')
        .select('ogrenim_turu, mezuniyet_tarihi, mezuniyet_yili, okul_adi, bolum')
        .eq('sicil_no', hesap.sicil_no),
      supabase
        .from('personel_kadro_ozet')
        .select('kadro_mudurlugu, gorev_mudurlugu')
        .eq('sicil_no', hesap.sicil_no)
        .limit(1)
        .maybeSingle(),
      yuklePersonelHareketImzaAdlari(supabase),
    ])

  const ogrenimKayit = ogrenimler ?? []
  const sonuc = hesapla68B({
    donemler: (hizmetler ?? []).map(h => ({
      sira_no: h.sira_no,
      hizmet_turu: h.hizmet_turu as HizmetTuru,
      ise_giris_tarihi: h.ise_giris_tarihi,
      isten_cikis_tarihi: h.isten_cikis_tarihi,
      aciklama: h.aciklama,
      elle_giris: Boolean((h as { elle_giris?: boolean }).elle_giris),
      pgs_gun: (h as { pgs_gun?: number | null }).pgs_gun ?? null,
    })),
    ogrenimler: ogrenimKayit,
    hedefKadro: hesap.hedef_kadro as HedefKadro,
    askerlikBaslama: calisan?.askerlik_baslama_tarihi,
    askerlikTerhis: calisan?.askerlik_terhis_tarihi,
  })

  const askerlikSure =
    askerlikSuresiMetni(calisan?.askerlik_baslama_tarihi, calisan?.askerlik_terhis_tarihi) ||
    (sonuc.askerlikGun > 0 ? yagMetin(sonuc.askerlikGun) : '—')

  const pdf = await dereceYukseltmePdf({
    ad_soyad: calisan?.ad_soyad ?? hesap.sicil_no,
    sicil_no: hesap.sicil_no,
    mudurluk: ozet?.gorev_mudurlugu || ozet?.kadro_mudurlugu || '—',
    askerlik:
      askerlikDurumuGoster(
        calisan?.askerlik_durumu,
        calisan?.askerlik_baslama_tarihi,
        calisan?.askerlik_terhis_tarihi,
        { sureParantez: false },
      ) ||
      calisan?.askerlik_durumu ||
      '—',
    askerlikSure,
    kidem: `${calisan?.hizmet_suresi_yil ?? 0} yıl ${calisan?.hizmet_suresi_ay ?? 0} ay ${calisan?.hizmet_suresi_gun ?? 0} gün`,
    ogrenimler: ogrenimKayit,
    sonuc,
    imza: {
      duzenleyen: imzaAdlari.islemYapanAd,
      mudur: imzaAdlari.ikMudurAd,
    },
  })

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="derece-yukseltme-${hesap.sicil_no}.pdf"`,
    },
  })
}
