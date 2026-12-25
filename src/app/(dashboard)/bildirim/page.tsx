import { bildirimSayfaErisimAl, bildirimYoneticiMi, requireBildirimAdminSayfa } from '@/lib/bildirim-erisim'
import { createClient } from '@/lib/supabase/server'
import ModulHubClient from '@/components/ui/ModulHubClient'
import { getAppAccess } from '@/lib/app-access'
import { loadAuditLoglarByRefTables, hubSonIslemFromLogs, type ModulHubAuditTip } from '@/lib/hub-audit-load'

const BILDIRIM_REF_TABLES = [
  'calisan_ogrenim',
  'derece_yukseltme_hesap',
  'tasinir_gorev_bildirimleri',
  'personel_sendika',
  'aile_bildirimi',
  'mal_bildirimi',
  'pasaport_islemleri',
  'hizmet_birlestirme_islemleri',
  'mehil_izni_bildirimleri',
  'aylik_izin_bildirimleri',
  'ayliksiz_izin_donus_bildirimleri',
  'okula_uyum_izni_bildirimleri',
  'yari_zamanli_calisma_bildirimleri',
  'harcirah_talep_bildirimleri',
  'calisma_belgesi_bildirimleri',
  'bes_iptal_bildirimleri',
  'saglik_taramasi_bildirimleri',
  'kimlik_karti_talep_bildirimleri',
  'sendika_istifa_bildirimleri',
] as const

export default async function BildirimHubPage() {
  await requireBildirimAdminSayfa()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const access = bildirimSayfaErisimAl(Boolean(user), user ? await getAppAccess(supabase, user.id) : null)
  const kullaniciSicil = !bildirimYoneticiMi(access) && access.mode === 'kullanici' ? access.sicilNo : null

  const aileCountQ = kullaniciSicil
    ? supabase.from('aile_bildirimi').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('aile_bildirimi').select('*', { count: 'exact', head: true })
  const malCountQ = kullaniciSicil
    ? supabase.from('mal_bildirimi').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('mal_bildirimi').select('*', { count: 'exact', head: true })
  const pasaportCountQ = kullaniciSicil
    ? supabase.from('pasaport_islemleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('pasaport_islemleri').select('*', { count: 'exact', head: true })
  const hizmetCountQ = kullaniciSicil
    ? supabase.from('hizmet_birlestirme_islemleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('hizmet_birlestirme_islemleri').select('*', { count: 'exact', head: true })
  const mehilCountQ = kullaniciSicil
    ? supabase.from('mehil_izni_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('mehil_izni_bildirimleri').select('*', { count: 'exact', head: true })
  const aylikIzinCountQ = kullaniciSicil
    ? supabase.from('aylik_izin_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('aylik_izin_bildirimleri').select('*', { count: 'exact', head: true })
  const ayliksizIzinDonusCountQ = kullaniciSicil
    ? supabase.from('ayliksiz_izin_donus_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('ayliksiz_izin_donus_bildirimleri').select('*', { count: 'exact', head: true })
  const okulaUyumCountQ = kullaniciSicil
    ? supabase.from('okula_uyum_izni_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('okula_uyum_izni_bildirimleri').select('*', { count: 'exact', head: true })
  const yzcCountQ = kullaniciSicil
    ? supabase.from('yari_zamanli_calisma_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('yari_zamanli_calisma_bildirimleri').select('*', { count: 'exact', head: true })
  const harcirahCountQ = kullaniciSicil
    ? supabase.from('harcirah_talep_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('harcirah_talep_bildirimleri').select('*', { count: 'exact', head: true })
  const calismaBelgesiCountQ = kullaniciSicil
    ? supabase.from('calisma_belgesi_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('calisma_belgesi_bildirimleri').select('*', { count: 'exact', head: true })
  const besIptalCountQ = kullaniciSicil
    ? supabase.from('bes_iptal_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('bes_iptal_bildirimleri').select('*', { count: 'exact', head: true })
  const saglikTaramasiCountQ = kullaniciSicil
    ? supabase.from('saglik_taramasi_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('saglik_taramasi_bildirimleri').select('*', { count: 'exact', head: true })
  const kimlikKartiTalepCountQ = kullaniciSicil
    ? supabase.from('kimlik_karti_talep_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('kimlik_karti_talep_bildirimleri').select('*', { count: 'exact', head: true })
  const sendikaIstifaCountQ = kullaniciSicil
    ? supabase.from('sendika_istifa_bildirimleri').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil)
    : supabase.from('sendika_istifa_bildirimleri').select('*', { count: 'exact', head: true })
  const sendikaCountQ = kullaniciSicil
    ? supabase.from('personel_sendika').select('*', { count: 'exact', head: true }).eq('sicil_no', kullaniciSicil).eq('aktif', true)
    : supabase.from('personel_sendika').select('*', { count: 'exact', head: true }).eq('aktif', true)

  const [
    { count: ogrenimSayisi },
    { count: dereceYukseltmeSayisi },
    { count: tasinirGorevSayisi },
    { count: yetkinlikSayisi },
    { count: aileSayisi },
    { count: malSayisi },
    { count: pasaportSayisi },
    { count: hizmetSayisi },
    { count: mehilSayisi },
    { count: aylikIzinSayisi },
    { count: ayliksizIzinDonusSayisi },
    { count: okulaUyumSayisi },
    { count: yzcSayisi },
    { count: harcirahSayisi },
    { count: calismaBelgesiSayisi },
    { count: besIptalSayisi },
    { count: saglikTaramasiSayisi },
    { count: kimlikKartiTalepSayisi },
    { count: sendikaIstifaSayisi },
    { count: sendikaSayisi },
    auditLoglarByRefTable,
  ] = await Promise.all([
    supabase.from('calisan_ogrenim').select('*', { count: 'exact', head: true }),
    supabase.from('derece_yukseltme_hesap').select('*', { count: 'exact', head: true }),
    supabase.from('tasinir_gorev_bildirimleri').select('*', { count: 'exact', head: true }),
    supabase.from('calisan').select('*', { count: 'exact', head: true }).eq('bilgisayar_kullaniyor', false),
    aileCountQ,
    malCountQ,
    pasaportCountQ,
    hizmetCountQ,
    mehilCountQ,
    aylikIzinCountQ,
    ayliksizIzinDonusCountQ,
    okulaUyumCountQ,
    yzcCountQ,
    harcirahCountQ,
    calismaBelgesiCountQ,
    besIptalCountQ,
    saglikTaramasiCountQ,
    kimlikKartiTalepCountQ,
    sendikaIstifaCountQ,
    sendikaCountQ,
    loadAuditLoglarByRefTables(supabase, [...BILDIRIM_REF_TABLES]),
  ])

  const kartlar = [
    {
      key: 'ogrenim',
      baslik: 'Öğrenim Bildirimi',
      aciklama: 'Personel öğrenim ve diploma kayıtları',
      href: '/bildirim/ogrenim',
      refTable: 'calisan_ogrenim' as const,
      sayi: ogrenimSayisi ?? 0,
      birim: 'kayıt',
      renk: 'border-blue-200 bg-blue-50',
      ikonRenk: 'bg-blue-100 text-blue-600',
      auditTip: 'ogrenim' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5" />
        </svg>
      ),
    },
    {
      key: 'derece-yukseltme',
      baslik: 'Kadro Derecesine Sayılan Süre (68/B)',
      aciklama: '657 sayılı Kanun m.68/B hizmet süresi hesabı',
      href: '/bildirim/derece-yukseltme',
      refTable: 'derece_yukseltme_hesap' as const,
      sayi: dereceYukseltmeSayisi ?? 0,
      birim: 'hesap',
      renk: 'border-rose-200 bg-rose-50',
      ikonRenk: 'bg-rose-100 text-rose-700',
      auditTip: 'yetkinlik' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
        </svg>
      ),
    },
    {
      key: 'gorevlendirme',
      baslik: 'Görevlendirme Bildirimi',
      aciklama: 'Görev yeri, görev türü ve hizmet (68/B) bilgileri',
      href: '/bildirim/gorevlendirme',
      refTable: 'calisan' as const,
      sayi: 0,
      birim: 'personel',
      renk: 'border-indigo-200 bg-indigo-50',
      ikonRenk: 'bg-indigo-100 text-indigo-600',
      auditTip: 'yetkinlik' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
        </svg>
      ),
    },
    {
      key: 'tasinir-gorev',
      baslik: 'Taşınır Görev Bildirimi',
      aciklama: 'Taşınır kayıt ve kontrol yetkilisi görevlendirmeleri',
      href: '/bildirim/tasinir-gorev',
      refTable: 'tasinir_gorev_bildirimleri' as const,
      sayi: tasinirGorevSayisi ?? 0,
      birim: 'kayıt',
      renk: 'border-teal-200 bg-teal-50',
      ikonRenk: 'bg-teal-100 text-teal-600',
      auditTip: 'tasinir-gorev' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
        </svg>
      ),
    },
    {
      key: 'yetkinlik',
      baslik: 'Yetkinlik Bildirimi',
      aciklama: 'Memur personelin bilgisayar kullanım yetkinliği',
      href: '/bildirim/yetkinlik',
      refTable: 'calisan' as const,
      sayi: yetkinlikSayisi ?? 0,
      birim: 'kullanmıyor',
      renk: 'border-amber-200 bg-amber-50',
      ikonRenk: 'bg-amber-100 text-amber-700',
      auditTip: 'yetkinlik' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25" />
        </svg>
      ),
    },
    {
      key: 'aile',
      baslik: 'Aile Bildirimi',
      aciklama: 'Medeni hal, eş ve çocuk bilgileri',
      href: '/bildirim/aile',
      refTable: 'aile_bildirimi' as const,
      sayi: aileSayisi ?? 0,
      birim: 'kayıt',
      renk: 'border-green-200 bg-green-50',
      ikonRenk: 'bg-green-100 text-green-600',
      auditTip: 'aile' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
        </svg>
      ),
    },
    {
      key: 'mal',
      baslik: 'Mal Bildirimi',
      aciklama: 'Taşınmaz, taşıt, banka ve diğer servet bilgileri',
      href: '/bildirim/mal',
      refTable: 'mal_bildirimi' as const,
      sayi: malSayisi ?? 0,
      birim: 'beyan',
      renk: 'border-amber-200 bg-amber-50',
      ikonRenk: 'bg-amber-100 text-amber-600',
      auditTip: 'mal' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
        </svg>
      ),
    },
    {
      key: 'pasaport',
      baslik: 'Pasaport İşlemleri',
      aciklama: 'Yeşil pasaport başvuru formu oluşturma ve Word çıktısı',
      href: '/bildirim/pasaport',
      refTable: 'pasaport_islemleri' as const,
      sayi: pasaportSayisi ?? 0,
      birim: 'form',
      renk: 'border-violet-200 bg-violet-50',
      ikonRenk: 'bg-violet-100 text-violet-600',
      auditTip: 'pasaport' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
        </svg>
      ),
    },
    {
      key: 'hizmet-birlestirme',
      baslik: 'Hizmet Birleştirme İşlemleri',
      aciklama: 'SGK hizmet birleştirme dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/hizmet-birlestirme',
      refTable: 'hizmet_birlestirme_islemleri' as const,
      sayi: hizmetSayisi ?? 0,
      birim: 'form',
      renk: 'border-sky-200 bg-sky-50',
      ikonRenk: 'bg-sky-100 text-sky-600',
      auditTip: 'hizmet-birlestirme' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      ),
    },
    {
      key: 'mehil-izni',
      baslik: 'Mehil İzni Bildirimi',
      aciklama: '657 SK m.62 mehil izni bildirimi oluşturma ve Word çıktısı',
      href: '/bildirim/mehil-izni',
      refTable: 'mehil_izni_bildirimleri' as const,
      sayi: mehilSayisi ?? 0,
      birim: 'form',
      renk: 'border-teal-200 bg-teal-50',
      ikonRenk: 'bg-teal-100 text-teal-600',
      auditTip: 'mehil-izni' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
      ),
    },
    {
      key: 'aylik-izin',
      baslik: 'Aylıksız İzin Bildirimi',
      aciklama: '657 SK m.108 aylıksız izin talep dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/aylik-izin',
      refTable: 'aylik_izin_bildirimleri' as const,
      sayi: aylikIzinSayisi ?? 0,
      birim: 'form',
      renk: 'border-cyan-200 bg-cyan-50',
      ikonRenk: 'bg-cyan-100 text-cyan-600',
      auditTip: 'aylik-izin' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
        </svg>
      ),
    },
    {
      key: 'ayliksiz-izin-donus',
      baslik: 'Aylıksız İzin Dönüş Bildirimi',
      aciklama: '657 SK m.108 aylıksız izinden işe dönüş dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/ayliksiz-izin-donus',
      refTable: 'ayliksiz_izin_donus_bildirimleri' as const,
      sayi: ayliksizIzinDonusSayisi ?? 0,
      birim: 'form',
      renk: 'border-emerald-200 bg-emerald-50',
      ikonRenk: 'bg-emerald-100 text-emerald-600',
      auditTip: 'ayliksiz-izin-donus' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3" />
        </svg>
      ),
    },
    {
      key: 'okula-uyum-izni',
      baslik: 'Okula Uyum İzni',
      aciklama: 'Okul öncesi, 1. ve 5. sınıf uyum haftası üç saatlik idari izin dilekçesi oluşturma',
      href: '/bildirim/okula-uyum-izni',
      refTable: 'okula_uyum_izni_bildirimleri' as const,
      sayi: okulaUyumSayisi ?? 0,
      birim: 'form',
      renk: 'border-sky-200 bg-sky-50',
      ikonRenk: 'bg-sky-100 text-sky-600',
      auditTip: 'okula-uyum-izni' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5" />
        </svg>
      ),
    },
    {
      key: 'yari-zamanli-calisma',
      baslik: 'Yarı Zamanlı Çalışma İşlemleri',
      aciklama: '657 SK Eki m.43 yarı zamanlı çalışma dilekçesi ve ek form oluşturma',
      href: '/bildirim/yari-zamanli-calisma',
      refTable: 'yari_zamanli_calisma_bildirimleri' as const,
      sayi: yzcSayisi ?? 0,
      birim: 'form',
      renk: 'border-violet-200 bg-violet-50',
      ikonRenk: 'bg-violet-100 text-violet-600',
      auditTip: 'yari-zamanli-calisma' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      key: 'harcirah-talep',
      baslik: 'Harcırah Talep Bildirimi',
      aciklama: '6245 SK harcırah talep bildirimi oluşturma ve Word çıktısı',
      href: '/bildirim/harcirah-talep',
      refTable: 'harcirah_talep_bildirimleri' as const,
      sayi: harcirahSayisi ?? 0,
      birim: 'form',
      renk: 'border-rose-200 bg-rose-50',
      ikonRenk: 'bg-rose-100 text-rose-600',
      auditTip: 'harcirah-talep' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      key: 'calisma-belgesi',
      baslik: 'Çalışma Belgesi İşlemleri',
      aciklama: 'Çalışma belgesi talep dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/calisma-belgesi',
      refTable: 'calisma_belgesi_bildirimleri' as const,
      sayi: calismaBelgesiSayisi ?? 0,
      birim: 'form',
      renk: 'border-indigo-200 bg-indigo-50',
      ikonRenk: 'bg-indigo-100 text-indigo-600',
      auditTip: 'calisma-belgesi' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      ),
    },
    {
      key: 'bes-iptal',
      baslik: 'BES İptal İşlemleri',
      aciklama: 'BES/OKS iptal talep dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/bes-iptal',
      refTable: 'bes_iptal_bildirimleri' as const,
      sayi: besIptalSayisi ?? 0,
      birim: 'form',
      renk: 'border-orange-200 bg-orange-50',
      ikonRenk: 'bg-orange-100 text-orange-600',
      auditTip: 'bes-iptal' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      key: 'saglik-taramasi',
      baslik: 'Sağlık Taraması Kontrol Formu',
      aciklama: 'İşe giriş ve periyodik muayene formu oluşturma ve Word çıktısı',
      href: '/bildirim/saglik-taramasi',
      refTable: 'saglik_taramasi_bildirimleri' as const,
      sayi: saglikTaramasiSayisi ?? 0,
      birim: 'form',
      renk: 'border-emerald-200 bg-emerald-50',
      ikonRenk: 'bg-emerald-100 text-emerald-700',
      auditTip: 'saglik-taramasi' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
        </svg>
      ),
    },
    {
      key: 'kimlik-karti-talep',
      baslik: 'Kimlik Kartı Talep Bildirimi',
      aciklama: 'Personel kimlik kartı kayıp / yenileme dilekçesi ve Word çıktısı',
      href: '/bildirim/kimlik-karti-talep',
      refTable: 'kimlik_karti_talep_bildirimleri' as const,
      sayi: kimlikKartiTalepSayisi ?? 0,
      birim: 'form',
      renk: 'border-sky-200 bg-sky-50',
      ikonRenk: 'bg-sky-100 text-sky-700',
      auditTip: 'kimlik-karti-talep' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
        </svg>
      ),
    },
    {
      key: 'sendika',
      baslik: 'Sendika Bildirimi',
      aciklama: 'Personel sendika üyelik değişiklikleri',
      href: '/bildirim/sendika',
      refTable: 'personel_sendika' as const,
      sayi: sendikaSayisi ?? 0,
      birim: 'aktif kayıt',
      renk: 'border-purple-200 bg-purple-50',
      ikonRenk: 'bg-purple-100 text-purple-600',
      auditTip: 'sendika' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      key: 'sendika-istifa',
      baslik: 'Sendika İstifa İşlemleri',
      aciklama: 'Sendika istifa bildirimi dilekçesi oluşturma ve Word çıktısı',
      href: '/bildirim/sendika-istifa',
      refTable: 'sendika_istifa_bildirimleri' as const,
      sayi: sendikaIstifaSayisi ?? 0,
      birim: 'form',
      renk: 'border-fuchsia-200 bg-fuchsia-50',
      ikonRenk: 'bg-fuchsia-100 text-fuchsia-600',
      auditTip: 'sendika-istifa' as ModulHubAuditTip,
      ikon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
      ),
    },
  ]

  return (
    <ModulHubClient
      baslik="Bildirim Modülü"
      aciklama="Öğrenim, taşınır görev, yetkinlik, sendika, aile, mal bildirimleri ve diğer işlemler. Kartlarda son işlem kaydı gösterilir; saat simgesiyle tüm geçmişe erişebilirsiniz."
      gridClassName="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
      kartlar={kartlar.map(k => {
        const auditLoglar = auditLoglarByRefTable[k.refTable] ?? []
        return {
          key: k.key,
          baslik: k.baslik,
          aciklama: k.aciklama,
          href: k.href,
          renk: k.renk,
          ikonRenk: k.ikonRenk,
          ikon: k.ikon,
          sayi: k.sayi,
          altMetin: k.birim,
          sonIslem: hubSonIslemFromLogs(auditLoglar),
          auditLoglar,
          auditTip: k.auditTip,
          gecmisBaslik: `İşlem Geçmişi — ${k.baslik}`,
        }
      })}
    />
  )
}
