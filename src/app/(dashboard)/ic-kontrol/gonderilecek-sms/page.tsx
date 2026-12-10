import IckGonderilecekSmsClient from '@/components/ic-kontrol/IckGonderilecekSmsClient'
import { IckBaslik, IckKart, IckUyari } from '@/components/ic-kontrol/IckUi'
import { ICK_YETKI_YOK, ickSayfa } from '@/lib/ick/erisim'
import { ICK_HATIRLATMA_GUN, ickGonderimOnizleme } from '@/lib/ick/hatirlatma'
import { ickSicilAdlari } from '@/lib/ick/yukle'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

export default async function IckGonderilecekSmsPage() {
  const { db, yetki, hata } = await ickSayfa()
  if (!yetki.okuyabilir) {
    return (
      <div className="space-y-6">
        <IckBaslik baslik="Gönderilecek SMS Tablosu" />
        <IckUyari metin={hata ?? ICK_YETKI_YOK} />
      </div>
    )
  }
  if (!yetki.admin && !yetki.koordinator) {
    return (
      <div className="space-y-6">
        <IckBaslik baslik="Gönderilecek SMS Tablosu" />
        <IckUyari metin="Bu ekranı yalnızca iç kontrol koordinatörleri ve yöneticiler görebilir." />
      </div>
    )
  }

  const servis = tryCreateServiceRoleClient()
  if (!servis) {
    return (
      <div className="space-y-6">
        <IckBaslik baslik="Gönderilecek SMS Tablosu" />
        <IckUyari tur="hata" metin="Servis anahtarı tanımlı değil; telefon bilgileri okunamıyor." />
      </div>
    )
  }

  const o = await ickGonderimOnizleme(servis, siciller => ickSicilAdlari(db, siciller))
  const sayi = (d: string) => o.satirlar.filter(s => s.durum === d).length
  const gonderimEngeli = o.baslikHata ?? (!o.ayarHazir ? 'SMS ayarı hazır değil veya pasif.' : null)

  return (
    <div className="space-y-6">
      <IckBaslik baslik="Gönderilecek SMS Tablosu" />
      <div className="w-full space-y-1 text-sm leading-6 text-slate-600">
        <p>
          Tamamlanma tarihine {ICK_HATIRLATMA_GUN} gün kala, eylemde seçili müdürlük koordinatörüne ve işlemcisine hatırlatma SMS&apos;i gönderilebilir. SMS kendiliğinden gitmez; gönderim günü gelen satırları
          seçip onaylarsanız gider.
        </p>
        <p>Aynı kişiye birden çok eylem için tek SMS gider. Yalnızca tek tarihli ve açık eylemler dahildir.</p>
      </div>

      {o.baslikHata ? <IckUyari tur="hata" metin={o.baslikHata} /> : null}
      {!o.ayarHazir ? <IckUyari tur="hata" metin="SMS ayarı hazır değil veya pasif. İletişim Yönetimi → Tanımlar ekranını kontrol edin." /> : null}
      {o.gecmisTerminliAcikEylem > 0 ? (
        <IckUyari metin={`Tamamlanma tarihi geçmiş ${o.gecmisTerminliAcikEylem} açık eylem bu tabloda yoktur; bunlar için hatırlatma SMS'i gönderilmez.`} />
      ) : null}

      <IckKart baslik="SMS bilgisi">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="font-medium text-slate-700">Gönderen başlık</dt>
          <dd className="text-slate-800">{o.baslik}</dd>
          <dt className="font-medium text-slate-700">Mesaj metni</dt>
          <dd className="text-slate-800">{o.metin}</dd>
          <dt className="font-medium text-slate-700">Özet</dt>
          <dd className="text-slate-800">
            {sayi('gonderilebilir')} gönderilebilir, {sayi('bekliyor')} gönderim günü gelmedi, {sayi('gonderildi')} gönderildi, {sayi('telefon_yok')} telefonu yok
          </dd>
        </dl>
      </IckKart>

      <IckKart baslik="Gönderilecek SMS Tablosu">
        <IckGonderilecekSmsClient
          satirlar={o.satirlar}
          gonderebilir={!yetki.onizleme}
          testModu={o.testModu}
          testTelefon={o.testTelefon}
          gonderimEngeli={gonderimEngeli}
        />
      </IckKart>
    </div>
  )
}
