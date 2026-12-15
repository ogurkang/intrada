'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
import {
  AlanEtiketi,
  AramaKutusu,
  BosListeCta,
  DurumBandi,
  ExcelDugmesi,
  FiltrelenebilirTh,
  FormAltCubugu,
  GeriDugmesi,
  IkincilDugme,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  ListeYukleniyor,
  PdfDugmesi,
  SaltOkunurBandi,
  SayfaBasligi,
  Sayfalama,
  SekmeCubugu,
  SilOnayIcerik,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { IntradaLoader } from '@/components/ui/IntradaLoader'
import SayfaTanitimTuru from '@/components/ui/SayfaTanitimTuru'
import { kaydetSonrasiKapatVeYenile } from '@/lib/intrada-tab-sync'
import { listeExcelIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { LISTE_OTOMATIK_YENILE_MS, useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'

type OrnekSatir = { sicil_no: string; ad_soyad: string; unvan: string; mudurluk: string; gecmis: number }
type SiralamaAnahtar = 'ad_soyad' | 'unvan' | 'sicil_no'
type EklemeTuru = 'basit_tanim' | 'kisiye_bagli' | 'karmasik_form' | 'toplu_guncelleme'
type SekmeId = 'liste' | 'toplu'
type Band = { tur: 'basari' | 'hata' | 'bilgi'; metin: string } | null

const ORNEK: OrnekSatir[] = [
  { sicil_no: '1001', ad_soyad: 'Ayşe Yılmaz', unvan: 'Memur', mudurluk: 'İnsan Kaynakları ve Eğitim Müdürlüğü', gecmis: 2 },
  { sicil_no: '1002', ad_soyad: 'Mehmet Demir', unvan: 'Şef', mudurluk: 'Mali Hizmetler Müdürlüğü', gecmis: 0 },
  { sicil_no: '1003', ad_soyad: 'Zeynep Kaya', unvan: 'Mühendis', mudurluk: 'Fen İşleri Müdürlüğü', gecmis: 5 },
  { sicil_no: '1004', ad_soyad: 'Ali Can', unvan: 'Memur', mudurluk: 'Mali Hizmetler Müdürlüğü', gecmis: 1 },
  { sicil_no: '1005', ad_soyad: 'Fatma Öztürk', unvan: 'Şef', mudurluk: 'Fen İşleri Müdürlüğü', gecmis: 3 },
  { sicil_no: '1006', ad_soyad: 'Hasan Çelik', unvan: 'Mühendis', mudurluk: 'İnsan Kaynakları ve Eğitim Müdürlüğü', gecmis: 0 },
]

const MUDURLUKLER = Array.from(new Set(ORNEK.map(s => s.mudurluk))).sort((a, b) => a.localeCompare(b, 'tr'))

const EKLEME_TURLERI: {
  id: EklemeTuru
  ad: string
  toplu: 'uygun' | 'ayri_ekran' | 'uygun_degil'
  aciklama: string
  ornek: string
}[] = [
  {
    id: 'basit_tanim',
    ad: 'Basit tanım (az alan)',
    toplu: 'uygun',
    aciklama: 'Tek veya birkaç düz alan; satır satır veya Excel ile toplu ekleme açılır.',
    ornek: 'Ünvan, Tatil, Görev Tanımı, Mahalle',
  },
  {
    id: 'kisiye_bagli',
    ad: 'Kişiye bağlı bildirim',
    toplu: 'ayri_ekran',
    aciklama: 'Önce personel seçilir. Toplu varsa ayrı «Toplu Güncelle» ekranı olur.',
    ornek: 'Aile, Öğrenim, Sendika, Askerlik',
  },
  {
    id: 'karmasik_form',
    ad: 'Karmaşık form / hesap',
    toplu: 'uygun_degil',
    aciklama: 'Çok adımlı veya hesaplayan form; yalnız tekli yeni/düzenle (yeni sekmede).',
    ornek: 'Personel Yeni, 68/B, Personel Hareketi',
  },
  {
    id: 'toplu_guncelleme',
    ad: 'Liste üzerinden toplu güncelleme',
    toplu: 'uygun',
    aciklama: 'Mevcut satırlarda alan doldurulup tek seferde kaydedilir.',
    ornek: 'Askerlik Toplu, ADABEL Hakediş Toplu',
  },
]

/** Şablonda tamamlanması gereken standartlar — sistem entegrasyonundan önce eksik kalmasın. */
const STANDART_KONTROL: { id: string; baslik: string }[] = [
  { id: 'dugme-sira', baslik: 'Düğme sırası: Geri → Excel → PDF → sayfa düğmesi' },
  { id: 'excel-xlsx', baslik: 'Excel: gerçek .xlsx (listeExcelIndir / raporExcelStandart; CSV yok)' },
  { id: 'pdf-renk', baslik: 'PDF Adobe kırmızısı (#EB1000, inline stil)' },
  { id: 'islemler-orta', baslik: 'İşlemler başlık + ikonlar ortalı' },
  { id: 'siralama', baslik: 'Sütun sıralama' },
  { id: 'filtre', baslik: 'Excel tarzı sütun filtre (üstte, Tamam, Tümünü Seç)' },
  { id: 'yeni-sekme', baslik: 'Yeni/Düzenle yeni sekme; Kaydet → yenile + kapat' },
  { id: 'toplu-karar', baslik: 'Ekleme türüne göre toplu uygunluk' },
  { id: 'tur', baslik: 'Kullanım turu (spotlight + karartı/flu, Atla / İleri / Tamamla)' },
  { id: 'sil-onay', baslik: 'Silme onay kutusu' },
  { id: 'band', baslik: 'Başarı / hata bandı' },
  { id: 'zorunlu', baslik: 'Zorunlu alan *' },
  { id: 'yukleniyor', baslik: 'Yükleniyor: IntradaLoader animasyonu + tablo iskeleti' },
  { id: 'sayfalama', baslik: 'Sayfalama 25/50/100' },
  { id: 'salt', baslik: 'Salt okunur durumu' },
  { id: 'sekme', baslik: 'Üst sekmeler' },
  { id: 'bos-cta', baslik: 'Boş liste CTA' },
  { id: 'yardim', baslik: 'Alan yardım ikonu (?) + zorunlu * ekran okuyucu' },
  { id: 'a11y', baslik: 'Erişilebilirlik: fokus halkası, aria, zorunlu alan sr-only' },
  { id: 'otoyeni', baslik: 'Liste otomatik yenileme 5 dk (form hariç; gizli sekmede durur)' },
]

const TUR_ADIMLARI: { hedef: string; baslik: string; metin: string }[] = [
  {
    hedef: 'tur-baslik',
    baslik: 'Sayfa başlığı ve düğmeler',
    metin: 'Solda başlık; sağda soldan sağa Geri → Excel (yeşil) → PDF (kırmızı) → + Yeni Kayıt.',
  },
  {
    hedef: 'tur-arama',
    baslik: 'Arama ve sekmeler',
    metin: 'Arama tablonun üstünde. Liste / Toplu sekmeleri ekleme türüne göre kullanılır.',
  },
  {
    hedef: 'tur-tablo',
    baslik: 'Tablo',
    metin: 'Sıra No → Sicil → Adı Soyadı… → İşlemler (ortalı). Başlıklarda sıralama ve filtre vardır.',
  },
  {
    hedef: 'tur-islemler',
    baslik: 'İşlemler ikonları',
    metin: 'Saat (geçmiş) → Kalem (düzenle, yeni sekme) → Göz → Çöp (silmeden önce onay).',
  },
  {
    hedef: 'tur-form',
    baslik: 'Form ve Kaydet',
    metin: 'Yeni/düzenle yeni sekmede açılır. Zorunlu alanlarda *. Kaydet listeyi yeniler ve sekmeyi kapatır.',
  },
]

const KURALLAR: { konu: string; kural: string }[] = [
  { konu: 'Düğme sırası', kural: 'Geri → Excel → PDF → sayfa düğmesi (en sağ).' },
  {
    konu: 'Excel',
    kural:
      'listeExcelIndir / raporExcelStandart — gerçek .xlsx (Rapor Yönetimi teması). CSV uzantısı veya text/csv yok.',
  },
  { konu: 'Renk', kural: 'Slate-800 dolu. Excel emerald-700. PDF #EB1000 (inline). Düzenle/Vazgeç/Yazdır çerçeveli.' },
  { konu: 'Yeni sekme', kural: 'Yeni, Düzenle, Detay yeni sekmede. Kaydet → kaydetSonrasiKapatVeYenile.' },
  { konu: 'İşlemler', kural: 'Ortalı. Saat → Kalem → Göz → Çöp. Silmeden önce onay modalı.' },
  { konu: 'Toplu', kural: 'Ekleme türüne göre: uygun / ayrı ekran / yalnız tekli.' },
  { konu: 'Durum', kural: 'DurumBandi başarı/hata/bilgi. SaltOkunurBandi yazma kapalıyken.' },
  { konu: 'Form', kural: 'AlanEtiketi zorunlu *. FormAltCubugu: Vazgeç + Kaydet.' },
  { konu: 'Liste yardımcı', kural: 'ListeYukleniyor, BosListeCta, Sayfalama, SekmeCubugu.' },
  { konu: 'Yükleme animasyonu', kural: 'IntradaLoader (yürüyen figür + dolap); SayfaGecisYukleyici ile aynı aile.' },
  { konu: 'Alan yardımı', kural: 'AlanEtiketi yardim=… → ? ikonu; klavye ile açılır, Escape kapatır.' },
  { konu: 'Erişilebilirlik', kural: 'Fokus halkası (focus-visible); aria-label; zorunlu alan sr-only.' },
  { konu: 'Form alt düğmeler', kural: 'Vazgeç ve Kaydet yan yana, sağda (Vazgeç çerçeveli, Kaydet dolu).' },
  {
    konu: 'Otomatik yenileme',
    kural:
      'Liste ve görüntüleme sayfalarına 5 dk yenileme eklenir. Yeni/düzenle form sayfalarına eklenmez.',
  },
]

function topluRozet(durum: 'uygun' | 'ayri_ekran' | 'uygun_degil') {
  if (durum === 'uygun') return 'bg-emerald-50 text-emerald-800 border-emerald-200'
  if (durum === 'ayri_ekran') return 'bg-amber-50 text-amber-900 border-amber-200'
  return 'bg-slate-100 text-slate-600 border-slate-200'
}

function topluEtiket(durum: 'uygun' | 'ayri_ekran' | 'uygun_degil') {
  if (durum === 'uygun') return 'Toplu uygun'
  if (durum === 'ayri_ekran') return 'Ayrı toplu ekran'
  return 'Yalnız tekli'
}

export default function SablonSayfaClient() {
  const router = useRouter()
  const [arama, setArama] = useState('')
  const [bos, setBos] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [saltOkunur, setSaltOkunur] = useState(false)
  const [band, setBand] = useState<Band>(null)
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('ad_soyad')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [mudurlukFiltre, setMudurlukFiltre] = useState<string[]>([])
  const [sekme, setSekme] = useState<SekmeId>('liste')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [silinecek, setSilinecek] = useState<OrnekSatir | null>(null)
  const [eklemeTuru, setEklemeTuru] = useState<EklemeTuru>('basit_tanim')
  const [formMod, setFormMod] = useState<'tekli' | 'toplu'>('tekli')
  const [formAd, setFormAd] = useState('')
  const [topluSatirlar, setTopluSatirlar] = useState(['', '', ''])
  const [turAcik, setTurAcik] = useState(false)
  const [turAdim, setTurAdim] = useState(0)
  const [otoyeni, setOtoyeni] = useState(true)

  // Liste standardı: form sayfalarında bu kanca çağrılmaz.
  useListeOtomatikYenile(router, {
    enabled: otoyeni,
    aralikMs: LISTE_OTOMATIK_YENILE_MS,
    duraklat: !!silinecek || turAcik,
  })

  const secilenTur = EKLEME_TURLERI.find(t => t.id === eklemeTuru)!
  const topluAcik = secilenTur.toplu === 'uygun'

  const siralamaDegistir = (anahtar: SiralamaAnahtar) => {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSiralama(anahtar)
    setYon('asc')
  }

  const filtreli = useMemo(() => {
    if (bos) return []
    const q = arama.toLocaleLowerCase('tr-TR')
    const list = ORNEK.filter(s => {
      if (mudurlukFiltre.length && !mudurlukFiltre.includes(s.mudurluk)) return false
      if (!q) return true
      return s.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) || s.sicil_no.includes(q)
    })
    return [...list].sort((a, b) => {
      const cmp = String(a[siralama]).localeCompare(String(b[siralama]), 'tr')
      return yon === 'asc' ? cmp : -cmp
    })
  }, [arama, bos, mudurlukFiltre, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  const bildir = (tur: 'basari' | 'hata' | 'bilgi', metin: string) => setBand({ tur, metin })

  function sablonExcelIndir() {
    void listeExcelIndir(
      'sablon-ornek-liste',
      ['Sicil No', 'Adı Soyadı', 'Unvan', 'Müdürlük'],
      filtreli.map(r => [r.sicil_no, r.ad_soyad, r.unvan, r.mudurluk]),
      { baslik: 'Şablon Örnek Liste', sheetName: 'Liste' },
    )
  }

  const ornekKaydet = () => {
    if (formMod === 'tekli' && !formAd.trim()) {
      bildir('hata', 'Adı alanı zorunludur.')
      return
    }
    bildir(
      'basari',
      formMod === 'toplu'
        ? `Toplu kayıt simülasyonu: ${topluSatirlar.filter(s => s.trim()).length} satır kaydedildi.`
        : `«${formAd}» kaydedildi. Liste yenilenir, sekme kapanır.`,
    )
    kaydetSonrasiKapatVeYenile('sablon', undefined)
  }

  const silOnayla = () => {
    if (!silinecek) return
    bildir('basari', `${silinecek.ad_soyad} silindi (simülasyon).`)
    setSilinecek(null)
  }

  return (
    <div className="space-y-10 relative">
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Geçici şablon: tüm liste/detay/form standartları burada. Canlıya al demeden push yok. Aşağıdaki kontrol listesi
        entegrasyondan önce eksiksiz olmalı.
      </div>

      <p className="text-xs text-slate-500 mb-4">
        Otomatik yenileme: {otoyeni ? 'açık' : 'kapalı'} — her {LISTE_OTOMATIK_YENILE_MS / 60000} dk (liste/detay;
        yeni-düzenle formlarında kullanılmaz). Sekme gizliyken ve modal/tur açıkken durur.
      </p>

      {band ? (
        <DurumBandi tur={band.tur} onKapat={() => setBand(null)}>
          {band.metin}
        </DurumBandi>
      ) : null}
      {saltOkunur ? <SaltOkunurBandi /> : null}

      <section>
        <div data-tur="tur-baslik">
          <SayfaBasligi baslik="Örnek Liste" aciklama="Liste ekranı standardı — işlev düğmeleri yeni sekmede">
            <GeriDugmesi hedef="Tanımlar" href="/tanimlar" />
            <ExcelDugmesi onClick={sablonExcelIndir} />
            <PdfDugmesi onClick={listeYazdir} />
            {!saltOkunur ? (
              <YeniKayitDugmesi onClick={() => bildir('bilgi', '+ Yeni Kayıt → yeni sekmede açılır')} />
            ) : null}
          </SayfaBasligi>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3" data-tur="tur-arama">
          <SekmeCubugu
            sekmeler={[
              { id: 'liste', etiket: 'Liste' },
              { id: 'toplu', etiket: 'Toplu' },
            ]}
            aktif={sekme}
            onChange={id => setSekme(id as SekmeId)}
          />
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={bos}
              onChange={e => {
                setBos(e.target.checked)
                setSayfa(1)
              }}
              className="h-4 w-4"
            />
            Boş liste (CTA)
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={yukleniyor}
              onChange={e => setYukleniyor(e.target.checked)}
              className="h-4 w-4"
            />
            Yükleniyor
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={saltOkunur}
              onChange={e => setSaltOkunur(e.target.checked)}
              className="h-4 w-4"
            />
            Salt okunur
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={otoyeni}
              onChange={e => setOtoyeni(e.target.checked)}
              className="h-4 w-4"
            />
            5 dk otomatik yenile
          </label>
          <IkincilDugme
            onClick={() => {
              setTurAdim(0)
              setTurAcik(true)
            }}
          >
            Bu sayfayı tanıt
          </IkincilDugme>
        </div>

        <AramaKutusu
          value={arama}
          onChange={v => {
            setArama(v)
            setSayfa(1)
          }}
          placeholder="Ad veya sicil no ara…"
        />

        {sekme === 'liste' ? (
          <div data-tur="tur-tablo">
            {yukleniyor ? (
              <div className="mb-4 rounded-xl border border-slate-200 bg-white py-10">
                <IntradaLoader label="Liste yükleniyor" />
              </div>
            ) : null}
            <ListeKarti>
              <ListeBaslikSatiri>
                <SiraNoTh />
                <SiralanabilirTh
                  className="w-28"
                  aktif={siralama === 'sicil_no'}
                  yon={yon}
                  onClick={() => siralamaDegistir('sicil_no')}
                >
                  Sicil No
                </SiralanabilirTh>
                <SiralanabilirTh aktif={siralama === 'ad_soyad'} yon={yon} onClick={() => siralamaDegistir('ad_soyad')}>
                  Adı Soyadı
                </SiralanabilirTh>
                <SiralanabilirTh aktif={siralama === 'unvan'} yon={yon} onClick={() => siralamaDegistir('unvan')}>
                  Unvan
                </SiralanabilirTh>
                <FiltrelenebilirTh
                  secenekler={MUDURLUKLER}
                  secili={mudurlukFiltre}
                  onChange={v => {
                    setMudurlukFiltre(v)
                    setSayfa(1)
                  }}
                >
                  Müdürlük
                </FiltrelenebilirTh>
                <IslemlerTh />
              </ListeBaslikSatiri>
              <tbody className="divide-y divide-slate-100" data-tur="tur-islemler">
                {yukleniyor ? <ListeYukleniyor colSpan={6} /> : null}
                {!yukleniyor && filtreli.length === 0 ? (
                  <BosListeCta
                    colSpan={6}
                    metin="Henüz kayıt yok."
                    dugme={
                      saltOkunur ? null : (
                        <YeniKayitDugmesi onClick={() => bildir('bilgi', 'Boş listeden + Yeni Kayıt')} />
                      )
                    }
                  />
                ) : null}
                {!yukleniyor &&
                  sayfaSatirlari.map((s, i) => (
                    <tr key={s.sicil_no} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-slate-500 tabular-nums">{(guvenliSayfa - 1) * sayfaBoyutu + i + 1}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.sicil_no}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{s.ad_soyad}</td>
                      <td className="px-4 py-3 text-slate-600">{s.unvan}</td>
                      <td className="px-4 py-3 text-slate-600">{s.mudurluk}</td>
                      <IslemlerHucresi
                        gecmis={{ sayi: s.gecmis, onClick: () => bildir('bilgi', `${s.ad_soyad}: geçmiş`) }}
                        duzenle={
                          saltOkunur
                            ? undefined
                            : { onClick: () => bildir('bilgi', `${s.ad_soyad}: düzenle → yeni sekme`) }
                        }
                        detay={{ onClick: () => bildir('bilgi', `${s.ad_soyad}: detay → yeni sekme`) }}
                        sil={saltOkunur ? undefined : { onClick: () => setSilinecek(s) }}
                      />
                    </tr>
                  ))}
              </tbody>
            </ListeKarti>
            {!yukleniyor && filtreli.length > 0 ? (
              <Sayfalama
                sayfa={guvenliSayfa}
                toplamSayfa={toplamSayfa}
                sayfaBoyutu={sayfaBoyutu}
                toplamKayit={filtreli.length}
                onSayfa={setSayfa}
                onBoyut={n => {
                  setSayfaBoyutu(n)
                  setSayfa(1)
                }}
              />
            ) : null}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-5 text-sm text-slate-600">
            Toplu sekmesi örneği: satır satır alan doldurulup tek Kaydet ile güncellenir (Askerlik Toplu kalıbı). Ekleme
            türü «Liste üzerinden toplu güncelleme» veya kişiye bağlı ayrı toplu ekran ile bağlanır.
          </div>
        )}
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Detay ekranı başlığı</p>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <SayfaBasligi baslik="Ayşe Yılmaz" aciklama="Sicil 1001 — Örnek Detay">
            <GeriDugmesi hedef="Örnek Liste" href="/tanimlar/sablon" />
            <ExcelDugmesi onClick={sablonExcelIndir} />
            <PdfDugmesi onClick={listeYazdir} />
            {!saltOkunur ? (
              <IkincilDugme onClick={() => bildir('bilgi', 'Düzenle → yeni sekme')}>Düzenle</IkincilDugme>
            ) : null}
          </SayfaBasligi>
          <p className="text-sm text-slate-500">
            Sıra: &lt; Liste → Excel (yeşil) → PDF (kırmızı düğme) → Düzenle (en sağda).
          </p>
        </div>
      </section>

      <section data-tur="tur-form">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
          Yeni / Düzenle formu — yeni sekme, Kaydet ile kapat + liste yenile
        </p>
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <SayfaBasligi baslik="Örnek Yeni Kayıt" aciklama="Gerçekte yeni sekmede açılır">
            <GeriDugmesi hedef="Örnek Liste" href="/tanimlar/sablon" />
          </SayfaBasligi>

          <div>
            <AlanEtiketi zorunlu>Ekleme türü</AlanEtiketi>
            <select
              value={eklemeTuru}
              onChange={e => {
                const t = e.target.value as EklemeTuru
                setEklemeTuru(t)
                if (EKLEME_TURLERI.find(x => x.id === t)?.toplu !== 'uygun') setFormMod('tekli')
              }}
              className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {EKLEME_TURLERI.map(t => (
                <option key={t.id} value={t.id}>
                  {t.ad}
                </option>
              ))}
            </select>
            <p className="mt-2 text-sm text-slate-600">
              <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${topluRozet(secilenTur.toplu)}`}>
                {topluEtiket(secilenTur.toplu)}
              </span>
              <span className="ml-2">{secilenTur.aciklama}</span>
            </p>
          </div>

          {topluAcik ? (
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 w-fit">
              <button
                type="button"
                onClick={() => setFormMod('tekli')}
                className={`px-3 py-1.5 text-sm rounded-md ${formMod === 'tekli' ? 'bg-white shadow font-medium' : 'text-slate-500'}`}
              >
                Tekli ekleme
              </button>
              <button
                type="button"
                onClick={() => setFormMod('toplu')}
                className={`px-3 py-1.5 text-sm rounded-md ${formMod === 'toplu' ? 'bg-white shadow font-medium' : 'text-slate-500'}`}
              >
                Toplu ekleme
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Bu türde yalnızca tekli form (toplu sekmesi yok).</p>
          )}

          {formMod === 'tekli' || !topluAcik ? (
            <div>
              <AlanEtiketi
                zorunlu
                htmlFor="sablon-adi"
                yardim="Kaydın ekranda ve listelerde görünecek kısa adı. Kurum içi yazışma diline uygun giriniz."
              >
                Adı
              </AlanEtiketi>
              <input
                id="sablon-adi"
                value={formAd}
                onChange={e => setFormAd(e.target.value)}
                disabled={saltOkunur}
                aria-required
                className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                placeholder="Örnek kayıt adı"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <AlanEtiketi zorunlu>Toplu satırlar</AlanEtiketi>
              {topluSatirlar.map((s, i) => (
                <input
                  key={i}
                  value={s}
                  disabled={saltOkunur}
                  onChange={e => setTopluSatirlar(prev => prev.map((x, j) => (j === i ? e.target.value : x)))}
                  className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-50"
                  placeholder={`${i + 1}. kayıt`}
                />
              ))}
              {!saltOkunur ? (
                <button
                  type="button"
                  onClick={() => setTopluSatirlar(prev => [...prev, ''])}
                  className="text-sm text-slate-600 hover:text-slate-800"
                >
                  + Satır ekle
                </button>
              ) : null}
            </div>
          )}

          {!saltOkunur ? (
            <FormAltCubugu
              vazgec={{ onClick: () => bildir('bilgi', 'Vazgeç') }}
              kaydet={ornekKaydet}
              kaydetEtiket={formMod === 'toplu' && topluAcik ? 'Toplu Kaydet' : 'Kaydet'}
            />
          ) : null}
        </div>
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Toplu ekleme karar tablosu</p>
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th>Ekleme türü</Th>
            <Th className="w-36">Karar</Th>
            <Th>Açıklama</Th>
            <Th>Örnek</Th>
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {EKLEME_TURLERI.map((t, i) => (
              <tr key={t.id} className={eklemeTuru === t.id ? 'bg-slate-50' : undefined}>
                <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{t.ad}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${topluRozet(t.toplu)}`}>
                    {topluEtiket(t.toplu)}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{t.aciklama}</td>
                <td className="px-4 py-3 text-slate-500 text-xs">{t.ornek}</td>
              </tr>
            ))}
          </tbody>
        </ListeKarti>
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
          Standart kontrol listesi (entegrasyon öncesi)
        </p>
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th>Standart</Th>
            <Th className="w-28">Durum</Th>
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {STANDART_KONTROL.map((k, i) => (
              <tr key={k.id}>
                <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3 text-slate-800">{k.baslik}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                    Şablonda
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </ListeKarti>
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Kurallar</p>
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th className="w-40">Konu</Th>
            <Th>Kural</Th>
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {KURALLAR.map((k, i) => (
              <tr key={k.konu}>
                <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{k.konu}</td>
                <td className="px-4 py-3 text-slate-600">{k.kural}</td>
              </tr>
            ))}
          </tbody>
        </ListeKarti>
      </section>

      <Modal open={!!silinecek} onClose={() => setSilinecek(null)} title="Kaydı sil" size="sm">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.ad_soyad}
            onIptal={() => setSilinecek(null)}
            onOnay={silOnayla}
          />
        ) : null}
      </Modal>

      <SayfaTanitimTuru
        acik={turAcik}
        adimlar={TUR_ADIMLARI}
        adimIndex={turAdim}
        onAdim={setTurAdim}
        onKapat={() => setTurAcik(false)}
      />
    </div>
  )
}
