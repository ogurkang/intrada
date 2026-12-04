'use client'

import { useMemo, useState } from 'react'
import {
  AramaKutusu,
  BosSatir,
  ExcelDugmesi,
  GeriDugmesi,
  IkincilDugme,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SayfaBasligi,
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
  BirincilDugme,
} from '@/components/ui/ListeSayfasi'

type OrnekSatir = { sicil_no: string; ad_soyad: string; unvan: string; mudurluk: string; gecmis: number }

const ORNEK: OrnekSatir[] = [
  { sicil_no: '1001', ad_soyad: 'Ayşe Yılmaz', unvan: 'Memur', mudurluk: 'İnsan Kaynakları ve Eğitim Müdürlüğü', gecmis: 2 },
  { sicil_no: '1002', ad_soyad: 'Mehmet Demir', unvan: 'Şef', mudurluk: 'Mali Hizmetler Müdürlüğü', gecmis: 0 },
  { sicil_no: '1003', ad_soyad: 'Zeynep Kaya', unvan: 'Mühendis', mudurluk: 'Fen İşleri Müdürlüğü', gecmis: 5 },
]

const KURALLAR: { konu: string; kural: string }[] = [
  { konu: 'Başlık satırı', kural: 'Başlık ve açıklama solda; düğmeler aynı hizada sağda.' },
  { konu: 'Sağdaki düğme sırası', kural: 'Soldan sağa: Excel İndir → + Yeni Kayıt → < Üst Sayfa.' },
  { konu: 'Renk', kural: 'Dolu düğmeler bg-slate-800 beyaz yazı. İstisna: Excel İndir yeşil (emerald-700). Düzenle/Vazgeç çerçeveli.' },
  { konu: 'Yeni kayıt', kural: '«+ » yazı karakteriyle: + Yeni Kayıt, + Yeni Personel Ekle.' },
  { konu: 'Geri', kural: '«< » yazı karakteriyle ve gidilecek sayfanın adıyla: < Tanımlar. Ok (←) kullanılmaz.' },
  { konu: 'Arama', kural: 'Başlığın altında, tablonun üstünde, en fazla orta genişlikte; filtreler aramanın sağında.' },
  { konu: 'İlk sütunlar', kural: 'Sıra No (1’den başlar) → Sicil No → Adı Soyadı → konuya özel sütunlar.' },
  { konu: 'Son sütun', kural: '«İşlemler», sağa hizalı.' },
  { konu: 'İkon sırası', kural: 'Saat (geçmiş) → Kalem (düzenle) → Göz (detay) → ek ikonlar → Çöp (sil). Yazılı «Düzenle/Sil» yok.' },
  { konu: 'Boş liste', kural: 'Tablo içinde ortalı «Kayıt bulunamadı.»' },
  { konu: 'Sütun adları', kural: 'Adı Soyadı, Unvan, Müdürlük, T.C. Kimlik No, Sıra No (Ad Soyad, Ünvan, # kullanılmaz).' },
]

export default function SablonSayfaClient() {
  const [arama, setArama] = useState('')
  const [bos, setBos] = useState(false)
  const [mesaj, setMesaj] = useState<string | null>(null)

  const satirlar = useMemo(() => {
    if (bos) return []
    const q = arama.toLocaleLowerCase('tr-TR')
    return ORNEK.filter(s => !q || s.ad_soyad.toLocaleLowerCase('tr-TR').includes(q) || s.sicil_no.includes(q))
  }, [arama, bos])

  const goster = (m: string) => () => setMesaj(m)

  return (
    <div className="space-y-10">
      <section>
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Geçici şablon sayfası: tüm liste ekranlarının ortak düzeni burada belirlenir. Veriler örnektir, kayıt yapılmaz.
        </div>

        <SayfaBasligi baslik="Örnek Liste" aciklama="Liste ekranı standardı">
          <ExcelDugmesi onClick={goster('Excel İndir tıklandı')} />
          <YeniKayitDugmesi onClick={goster('+ Yeni Kayıt tıklandı (yeni sekmede açılır)')} />
          <GeriDugmesi hedef="Tanımlar" href="/tanimlar" />
        </SayfaBasligi>

        <AramaKutusu value={arama} onChange={setArama} placeholder="Ad veya sicil no ara…">
          <label className="inline-flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={bos} onChange={e => setBos(e.target.checked)} className="h-4 w-4" />
            Boş liste görünümü
          </label>
        </AramaKutusu>

        {mesaj ? <p className="mb-3 text-sm text-slate-600">{mesaj}</p> : null}

        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th className="w-28">Sicil No</Th>
            <Th>Adı Soyadı</Th>
            <Th>Unvan</Th>
            <Th>Müdürlük</Th>
            <IslemlerTh />
          </ListeBaslikSatiri>
          <tbody className="divide-y divide-slate-100">
            {satirlar.length === 0 && <BosSatir colSpan={6} />}
            {satirlar.map((s, i) => (
              <tr key={s.sicil_no} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{s.sicil_no}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{s.ad_soyad}</td>
                <td className="px-4 py-3 text-slate-600">{s.unvan}</td>
                <td className="px-4 py-3 text-slate-600">{s.mudurluk}</td>
                <IslemlerHucresi
                  gecmis={{ sayi: s.gecmis, onClick: goster(`${s.ad_soyad}: değişiklik geçmişi`) }}
                  duzenle={{ onClick: goster(`${s.ad_soyad}: düzenle`) }}
                  detay={{ onClick: goster(`${s.ad_soyad}: detay`) }}
                  sil={{ onClick: goster(`${s.ad_soyad}: sil (onay sorulur)`) }}
                />
              </tr>
            ))}
          </tbody>
        </ListeKarti>
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Detay ekranı başlığı</p>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <SayfaBasligi baslik="Ayşe Yılmaz" aciklama="Sicil 1001 — Örnek Detay">
            <IkincilDugme onClick={goster('Düzenle tıklandı')}>Düzenle</IkincilDugme>
            <BirincilDugme onClick={goster('PDF İndir tıklandı')}>PDF İndir</BirincilDugme>
            <GeriDugmesi hedef="Örnek Liste" href="/tanimlar/sablon" />
          </SayfaBasligi>
          <p className="text-sm text-slate-500">Detay ekranında sıra: Düzenle (çerçeveli) → PDF/Excel → &lt; Liste adı.</p>
        </div>
      </section>

      <section>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Kurallar</p>
        <ListeKarti>
          <ListeBaslikSatiri>
            <SiraNoTh />
            <Th className="w-48">Konu</Th>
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
    </div>
  )
}
