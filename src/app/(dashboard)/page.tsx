import { createClient } from '@/lib/supabase/server'
import DashboardClient from '@/components/dashboard/DashboardClient'
import KullaniciAnaSayfa from '@/components/dashboard/KullaniciAnaSayfa'
import KullaniciAnaSayfaDeneme from '@/components/dashboard/KullaniciAnaSayfaDeneme'
import AdabelAnaSayfa from '@/components/dashboard/AdabelAnaSayfa'
import type { GorevHatirlaticiItem } from '@/components/dashboard/GorevHatirlaticiWidget'
import { getGelistirmelerCount } from '@/lib/gelistirmeler-server'
import { getAppAccess } from '@/lib/app-access'
import { anaSayfaOzetYukle } from '@/lib/ana-sayfa-ozet-yukle'
import { dashboardStatuSayilariHesapla, dashboardKadroSatirlariYukle } from '@/lib/dashboard-statu-sayilari'
import { fetchAllIzinHareketleriByYil } from '@/lib/izin-hareketleri-load'
import { fetchAllFirmaCalisanlar, fetchAllPaged } from '@/lib/supabase-sayfala'
import { isFirmaCalisanAktif } from '@/lib/firma-calisan-durum'
import { izinDurumDegistir } from './izin/actions'
import { izinHakkiAuditRefId } from '@/lib/izin-hakki-audit'
import { personelAktifMi, sonAyrilisHaritasiOlustur } from '@/lib/personel-ayrilis'
import {
  izinHakArtisGecmisi,
  izinHakkiOnerilenHesapla,
  type IzinHakArtisGecmis,
  type IzinHakKural,
} from '@/lib/izin-hakki-artis'
import type {
  IzinIstatistik, BekleyenIzin,
  YaklaşanTatil, IzindekiPersonel, IzinArtisAdayi,
} from '@/components/dashboard/DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }

  /** Detaylı/Özet yalnızca kullanıcı rolü (Adabel / admin / denetçi hariç) */
  if (user && access.mode === 'kullanici') {
    const { data: pref } = await supabase
      .from('app_profiles')
      .select('ana_sayfa_gorunum')
      .eq('id', user.id)
      .maybeSingle()
    if (pref?.ana_sayfa_gorunum === 'ozet') {
      const ozet = await anaSayfaOzetYukle(supabase, access)
      return (
        <KullaniciAnaSayfaDeneme
          sicilNo={ozet.sicilNo}
          menuIzinleri={ozet.menuIzinleri}
          tumModuller={ozet.tumModuller}
          karsilamaAd={ozet.karsilamaAd}
          izinOzet={ozet.izinOzet}
          organizasyon={ozet.organizasyon}
          orgZincir={ozet.orgZincir}
          egitimOzet={ozet.egitimOzet}
        />
      )
    }
    return (
      <KullaniciAnaSayfa
        sicilNo={access.sicilNo}
        menuIzinleri={access.menuIzinleri}
      />
    )
  }

  if (user && access.mode === 'adabel_yonetici') {
    const { data: firmaRows } = await fetchAllFirmaCalisanlar<{ ayrilis_tarihi: string | null }>(
      supabase,
      'ayrilis_tarihi',
    )
    let aktifSayisi = 0
    let pasifSayisi = 0
    for (const r of firmaRows ?? []) {
      if (isFirmaCalisanAktif(r.ayrilis_tarihi)) aktifSayisi += 1
      else pasifSayisi += 1
    }
    return <AdabelAnaSayfa aktifSayisi={aktifSayisi} pasifSayisi={pasifSayisi} />
  }

  const buYil    = new Date().getFullYear()
  const bugun    = new Date().toISOString().split('T')[0]

  const [
    kadroRaw,
    izinYilRes,
    bekleyenRes,
    { data: tatilRaw },
    { data: izindekiRaw },
    firmaRaw,
  ] = await Promise.all([
    dashboardKadroSatirlariYukle(supabase),

    fetchAllIzinHareketleriByYil<{ durum: string | null }>(supabase, buYil, { select: 'durum' }),

    // 4) Bekleyen (Taslak) izinler — onay bekleyenlerin tamamı
    fetchAllPaged<{
      id: number
      sira_no: string | null
      sicil_no: string | null
      tur: string | null
      baslama: string | null
      ayrilis: string | null
      gun: number | null
      kayit_tarihi: string | null
      islem_yapan: string | null
    }>((from, to) =>
      supabase
        .from('izin_hareketleri')
        .select('id, sira_no, sicil_no, tur, baslama, ayrilis, gun, kayit_tarihi, islem_yapan')
        .eq('durum', 'Taslak')
        .order('kayit_tarihi', { ascending: true })
        .range(from, to),
    ),

    // 5) Yaklaşan tatiller (bugün ve sonrası, en fazla 6)
    supabase
      .from('tanim_izin_tatil')
      .select('id, tatil_adi, tatil_turu, tatil_baslangici, tatil_bitisi')
      .gte('tatil_baslangici', bugun)
      .order('tatil_baslangici')
      .limit(6),

    // 6) Bugün izinde olanlar
    supabase
      .from('izin_hareketleri')
      .select('id, sicil_no, tur, ayrilis')
      .eq('durum', 'Onaylandı')
      .lte('baslama', bugun)
      .gte('ayrilis', bugun)
      .limit(10),

    fetchAllFirmaCalisanlar<{ ayrilis_tarihi: string | null }>(supabase, 'ayrilis_tarihi'),
  ])

  // 7b) Görev bitiş hatırlatıcıları: bugün+15 gün içinde + süresi geçmiş Aylıksız İzin
  // (İşe Döndü düğmesi bugünden sonra da kalsın)
  type HatirlaticiRow = {
    sicil_no: string; ad_soyad: string | null
    gorev_turu: string | null; gorev_turu_bitis_tarihi: string | null
    engelli_bitis: string | null
  }
  const hatirlaticiGun = new Date()
  hatirlaticiGun.setDate(hatirlaticiGun.getDate() + 15)
  const hatirlaticiSon = hatirlaticiGun.toISOString().split('T')[0]

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sb = supabase as any
  const [gorevBitisResult, engeliBitisResult, ayliksizGecikmisResult] = await Promise.all([
    sb.from('calisan')
      .select('sicil_no, ad_soyad, gorev_turu, gorev_turu_bitis_tarihi, engelli_bitis')
      .not('gorev_turu_bitis_tarihi', 'is', null)
      .gte('gorev_turu_bitis_tarihi', bugun)
      .lte('gorev_turu_bitis_tarihi', hatirlaticiSon),
    sb.from('calisan')
      .select('sicil_no, ad_soyad, gorev_turu, gorev_turu_bitis_tarihi, engelli_bitis')
      .not('engelli_bitis', 'is', null)
      .gte('engelli_bitis', bugun)
      .lte('engelli_bitis', hatirlaticiSon),
    // Bitiş geçmiş ama hâlâ Aylıksız İzin — İşe Döndü bekliyor
    sb.from('calisan')
      .select('sicil_no, ad_soyad, gorev_turu, gorev_turu_bitis_tarihi, engelli_bitis')
      .eq('gorev_turu', 'Aylıksız İzin')
      .not('gorev_turu_bitis_tarihi', 'is', null)
      .lt('gorev_turu_bitis_tarihi', bugun),
  ])

  const hatirlaticiMap = new Map<string, HatirlaticiRow>()
  for (const r of [
    ...(gorevBitisResult.data ?? []),
    ...(engeliBitisResult.data ?? []),
    ...(ayliksizGecikmisResult.data ?? []),
  ]) {
    const key = r.sicil_no
    if (!hatirlaticiMap.has(key)) hatirlaticiMap.set(key, r)
    else {
      const cur = hatirlaticiMap.get(key)!
      if (!cur.gorev_turu_bitis_tarihi) cur.gorev_turu_bitis_tarihi = r.gorev_turu_bitis_tarihi
      if (!cur.engelli_bitis) cur.engelli_bitis = r.engelli_bitis
    }
  }
  const hatirlaticiRaw: HatirlaticiRow[] = [...hatirlaticiMap.values()]

  const gorevHatirlaticilar: GorevHatirlaticiItem[] = []
  const bugunMs = new Date(bugun).getTime()

  for (const r of hatirlaticiRaw) {
    if (r.gorev_turu_bitis_tarihi) {
      const bitisMs = new Date(r.gorev_turu_bitis_tarihi).getTime()
      const kalanGun = Math.round((bitisMs - bugunMs) / 86_400_000)
      const ayliksizGecikmis = r.gorev_turu === 'Aylıksız İzin' && kalanGun < 0
      if ((kalanGun >= 0 && kalanGun <= 15) || ayliksizGecikmis) {
        gorevHatirlaticilar.push({
          sicil_no: r.sicil_no,
          ad_soyad: r.ad_soyad ?? r.sicil_no,
          gorev_turu: r.gorev_turu ?? '',
          bitis_tarihi: r.gorev_turu_bitis_tarihi,
          bitis_turu: 'gorev',
          kalan_gun: kalanGun,
        })
      }
    }
    if (r.engelli_bitis) {
      const bitisMs = new Date(r.engelli_bitis).getTime()
      const kalanGun = Math.round((bitisMs - bugunMs) / 86_400_000)
      if (kalanGun >= 0 && kalanGun <= 15) {
        gorevHatirlaticilar.push({
          sicil_no: r.sicil_no,
          ad_soyad: r.ad_soyad ?? r.sicil_no,
          gorev_turu: r.gorev_turu ?? '',
          bitis_tarihi: r.engelli_bitis,
          bitis_turu: 'engelli',
          kalan_gun: kalanGun,
        })
      }
    }
  }
  gorevHatirlaticilar.sort((a, b) => a.kalan_gun - b.kalan_gun)

  const bekleyenRaw = bekleyenRes.data

  // 7) Sadece panoda görünen siciller için çalışan adı / public_id (tüm tabloyu çekme — yavaşlık riski)
  const sicilSet = new Set<string>()
  ;(bekleyenRaw ?? []).forEach(iz => {
    if (iz.sicil_no) sicilSet.add(iz.sicil_no)
  })
  ;(izindekiRaw ?? []).forEach(i => {
    if (i.sicil_no) sicilSet.add(i.sicil_no)
  })
  const siciller = [...sicilSet]

  let calisanAdRaw: { sicil_no: string; public_id: string | null; ad_soyad: string | null }[] = []
  if (siciller.length > 0) {
    const { data } = await supabase
      .from('calisan')
      .select('sicil_no, public_id, ad_soyad')
      .in('sicil_no', siciller)
    calisanAdRaw = data ?? []
  }

  // Ad + canonical link (public_id) haritası
  const adMap: Record<string, string> = {}
  const publicIdMap: Record<string, string> = {}
  ;(calisanAdRaw ?? []).forEach(c => {
    if (c.sicil_no) {
      adMap[c.sicil_no] = c.ad_soyad ?? c.sicil_no
      if (c.public_id) publicIdMap[c.sicil_no] = c.public_id
    }
  })

  const statuSayilari = dashboardStatuSayilariHesapla(kadroRaw)
  const adabelSayisi = (firmaRaw.data ?? []).filter(k => isFirmaCalisanAktif(k.ayrilis_tarihi, bugun)).length

  // İzin istatistik
  const izinIstatistik: IzinIstatistik = { taslak: 0, onaylandi: 0, iptal: 0, degistirildi: 0 }
  const izinYilRaw = izinYilRes.data
  ;(izinYilRaw ?? []).forEach(i => {
    if (i.durum === 'Taslak')        izinIstatistik.taslak++
    if (i.durum === 'Onaylandı')     izinIstatistik.onaylandi++
    if (i.durum === 'İptal Edildi')  izinIstatistik.iptal++
    if (i.durum === 'Değiştirildi')  izinIstatistik.degistirildi++
  })

  // Bekleyen izinler
  const bekleyenIzinler: BekleyenIzin[] = (bekleyenRaw ?? []).map(iz => ({
    id:               iz.id,
    sira_no:          iz.sira_no,
    sicil_no:         iz.sicil_no ?? '',
    public_id:        publicIdMap[iz.sicil_no ?? ''],
    ad_soyad:         adMap[iz.sicil_no ?? ''] ?? iz.sicil_no ?? '',
    izin_turu:        iz.tur,
    /** Sol: ayrılış / izin başlangıcı (küçük tarih). Sağ: işe başlama (büyük tarih). */
    baslangic:        iz.ayrilis,
    bitis:            iz.baslama,
    gun_sayisi:       iz.gun,
    olusturma_tarihi: iz.kayit_tarihi,
    islem_yapan:      iz.islem_yapan,
  }))

  // Yaklaşan tatiller
  const yaklaşanTatiller: YaklaşanTatil[] = (tatilRaw ?? []).map(t => ({
    id:               t.id,
    tatil_adi:        t.tatil_adi,
    tatil_turu:       t.tatil_turu,
    tatil_baslangici: t.tatil_baslangici,
    tatil_bitisi:     t.tatil_bitisi,
  }))

  // İzindekiler
  const izindekiler: IzindekiPersonel[] = (izindekiRaw ?? []).map(i => ({
    id:        i.id,
    sicil_no:  i.sicil_no ?? '',
    public_id: publicIdMap[i.sicil_no ?? ''],
    ad_soyad:  adMap[i.sicil_no ?? ''] ?? i.sicil_no ?? '',
    izin_turu: i.tur,
    bitis:     i.ayrilis,
  }))

  // Yıllık izni artacak/eklenecek adaylar (yalnızca dashboard içinde hesaplanır)
  let izinArtisAdaylari: IzinArtisAdayi[] = []
  if (user && access?.mode === 'admin') {
    const [{ data: personelOzet }, { data: terfiRaw }, { data: hakRaw }, { data: hakOncekiRaw }, { data: hakKuralRaw }, hakAuditRes, phRes] = await Promise.all([
      supabase.from('personel_kadro_ozet').select('sicil_no, ad_soyad, statu, kuruma_giris_tarihi, kadro_durumu'),
      supabase
        .from('terfi_hareketleri')
        .select('sicil_no, kidem_yili, kidem_tarihi, kayit_zamani')
        .order('kayit_zamani', { ascending: false }),
      supabase.from('izin_haklari').select('sicil_no, hak_edilen_gun').eq('yil', buYil),
      supabase.from('izin_haklari').select('sicil_no, hak_edilen_gun').eq('yil', buYil - 1),
      supabase
        .from('tanim_izin_hak')
        .select('statu, en_az, en_cok, hak_edilen_gun, sira_no')
        .eq('durum', true)
        .order('sira_no', { nullsFirst: false }),
      fetchAllPaged<{ sicil_no: string | null; ref_id: string | null; onceki: unknown; sonraki: unknown }>((from, to) =>
        supabase
          .from('personel_audit_log')
          .select('sicil_no, ref_id, onceki, sonraki')
          .eq('modul', 'izin hakkı')
          .eq('ref_table', 'izin_haklari')
          .like('ref_id', `%-${buYil}`)
          .order('created_at', { ascending: false })
          .range(from, to),
      ),
      fetchAllPaged<{ sicil_no: string; ayrilis_tarihi: string | null; ayrilis_nedeni: string | null }>((from, to) =>
        supabase
          .from('personel_hareketleri')
          .select('sicil_no, ayrilis_tarihi, ayrilis_nedeni')
          .order('yururluk_tarihi', { ascending: false })
          .range(from, to),
      ),
    ])

    const kurallar: IzinHakKural[] = (hakKuralRaw ?? []).map((h) => ({
      statu: h.statu ?? '',
      en_az: h.en_az != null ? Number(h.en_az) : null,
      en_cok: h.en_cok != null ? Number(h.en_cok) : null,
      hak_edilen_gun: h.hak_edilen_gun ?? 0,
      sira_no: h.sira_no != null ? Number(h.sira_no) : null,
    }))

    const sonTerfiMap = new Map<string, { kidemYili: number; kidemTarihi: string | null }>()
    for (const t of terfiRaw ?? []) {
      if (!t.sicil_no || sonTerfiMap.has(t.sicil_no)) continue
      sonTerfiMap.set(t.sicil_no, {
        kidemYili: parseInt(String(t.kidem_yili ?? '0'), 10) || 0,
        kidemTarihi: t.kidem_tarihi ?? null,
      })
    }
    const hakMap = new Map((hakRaw ?? []).map((h) => [h.sicil_no, h.hak_edilen_gun ?? 0]))
    const hakOncekiMap = new Map((hakOncekiRaw ?? []).map((h) => [h.sicil_no, h.hak_edilen_gun ?? 0]))
    const gecmisBySicil = new Map<string, IzinHakArtisGecmis[]>()
    for (const log of hakAuditRes.data ?? []) {
      const sicil = String(log.sicil_no ?? '').trim()
        || String(log.ref_id ?? '').replace(/-\d+$/, '')
      if (!sicil) continue
      const refYil = izinHakkiAuditRefId(sicil, buYil)
      if (String(log.ref_id ?? '').trim() && String(log.ref_id).trim() !== refYil) continue
      const list = gecmisBySicil.get(sicil) ?? []
      list.push(...izinHakArtisGecmisi([log]))
      gecmisBySicil.set(sicil, list)
    }
    const adMapAdmin = new Map((personelOzet ?? []).map((p) => [p.sicil_no ?? '', {
      ad: p.ad_soyad,
      statu: p.statu ?? '',
      kurumaGirisTarihi: p.kuruma_giris_tarihi ?? null,
    }]))

    const sonAyrilisHaritasi = sonAyrilisHaritasiOlustur(phRes.data ?? [])
    const adaylar: IzinArtisAdayi[] = []
    for (const p of personelOzet ?? []) {
      const sicil = p.sicil_no ?? ''
      if (!sicil) continue
      if (!p.kadro_durumu) continue
      if (!personelAktifMi(sonAyrilisHaritasi.get(sicil), bugun)) continue
      const personel = adMapAdmin.get(sicil)
      if (!personel) continue
      const terfi = sonTerfiMap.get(sicil)
      const sonuc = izinHakkiOnerilenHesapla({
        statu: personel.statu,
        kidemYiliTerfi: terfi?.kidemYili,
        kidemTarihiTerfi: terfi?.kidemTarihi,
        kurumaGirisTarihi: personel.kurumaGirisTarihi,
        mevcutHak: hakMap.get(sicil) ?? 0,
        kurallar,
        buYil,
        bugun,
        terfiVar: !!terfi,
        oncekiYilHak: hakOncekiMap.get(sicil) ?? null,
        hakGecmisi: gecmisBySicil.get(sicil) ?? [],
      })
      if (!sonuc?.kapsamaGiriyor) continue
      if (sonuc.onerilenHak <= 0 || sonuc.esit) continue
      adaylar.push({
        sicil_no: sicil,
        public_id: publicIdMap[sicil],
        ad_soyad: personel.ad,
        kidem_tarihi: sonuc.kidemTarihi,
        kidem_yili: sonuc.kidemYili,
        mevcut_hak: sonuc.mevcutHak,
        onerilen_hak: sonuc.onerilenHak,
        on_yil_artisi: sonuc.onYilArtisi,
      })
    }
    adaylar.sort((a, b) => a.sicil_no.localeCompare(b.sicil_no, undefined, { numeric: true }))
    izinArtisAdaylari = adaylar.slice(0, 25)
  }

  return (
    <div className="space-y-6">
      <DashboardClient
        statuSayilari={statuSayilari}
        adabelSayisi={adabelSayisi}
        izinIstatistik={izinIstatistik}
        bekleyenIzinler={bekleyenIzinler}
        yaklaşanTatiller={yaklaşanTatiller}
        izindekiler={izindekiler}
        izinArtisAdaylari={izinArtisAdaylari}
        gorevHatirlaticilar={gorevHatirlaticilar}
        mihenkTasiSayisi={getGelistirmelerCount()}
        buYil={buYil}
        canEditIzinHak={access.mode === 'admin'}
        onDurumDegistir={izinDurumDegistir}
      />
    </div>
  )
}
