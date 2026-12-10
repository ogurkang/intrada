import { IckBaslik, IckKart, IckUyari, ICK_TD, ICK_TH } from '@/components/ic-kontrol/IckUi'
import { ICK_YETKI_YOK, ickSayfa } from '@/lib/ick/erisim'
import { ICK_HATIRLATMA_GUN, ickGonderimOnizleme, type IckGonderimDurum } from '@/lib/ick/hatirlatma'
import { ickTarihMetni } from '@/lib/ick/tanim'
import { ickSicilAdlari } from '@/lib/ick/yukle'
import { tryCreateServiceRoleClient } from '@/lib/supabase/service-role'

const DURUM_ETIKET: Record<IckGonderimDurum, string> = {
  gonderilecek: 'Gönderilecek',
  gonderildi: 'Gönderildi',
  telefon_yok: 'Telefon yok',
  gecti: 'Gönderim günü geçti',
}

const DURUM_RENK: Record<IckGonderimDurum, string> = {
  gonderilecek: 'bg-blue-100 text-blue-800',
  gonderildi: 'bg-emerald-100 text-emerald-800',
  telefon_yok: 'bg-red-100 text-red-700',
  gecti: 'bg-amber-100 text-amber-800',
}

/** 0532 *** ** 67 biçiminde; tüm numara ekranda açık durmaz. */
function telefonMaske(tel: string | null): string {
  const t = String(tel ?? '').replace(/\D/g, '')
  if (t.length < 6) return '—'
  const tam = t.length === 10 ? `0${t}` : t
  return `${tam.slice(0, 4)} *** ** ${tam.slice(-2)}`
}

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
  const sayi = (d: IckGonderimDurum) => o.satirlar.filter(s => s.durum === d).length

  return (
    <div className="space-y-6">
      <IckBaslik baslik="Gönderilecek SMS Tablosu" />
      <div className="w-full space-y-1 text-sm leading-6 text-slate-600">
        <p>
          Tamamlanma tarihine {ICK_HATIRLATMA_GUN} gün kala, eylemde seçili müdürlük koordinatörüne ve işlemcisine sistem her sabah bir SMS gönderir. Bu tablo yalnızca önizlemedir; buradan SMS
          gönderilmez.
        </p>
        <p>Aynı kişiye aynı gün birden çok eylem için tek SMS gider. Yalnızca tek tarihli ve açık eylemler dahildir.</p>
      </div>

      {o.baslikHata ? <IckUyari tur="hata" metin={o.baslikHata} /> : null}
      {!o.ayarHazir ? <IckUyari tur="hata" metin="SMS ayarı hazır değil veya pasif. İletişim Yönetimi → Tanımlar ekranını kontrol edin." /> : null}
      {o.gecmisTerminliAcikEylem > 0 ? (
        <IckUyari metin={`Tamamlanma tarihi geçmiş ${o.gecmisTerminliAcikEylem} açık eylem bu tabloda yoktur; bunlara hatırlatma SMS'i gitmez.`} />
      ) : null}

      <IckKart baslik="SMS bilgisi">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="font-medium text-slate-700">Gönderen başlık</dt>
          <dd className="text-slate-800">{o.baslik}</dd>
          <dt className="font-medium text-slate-700">Mesaj metni</dt>
          <dd className="text-slate-800">{o.metin}</dd>
          <dt className="font-medium text-slate-700">Özet</dt>
          <dd className="text-slate-800">
            {sayi('gonderilecek')} gönderilecek, {sayi('gonderildi')} gönderildi, {sayi('telefon_yok')} telefonu yok, {sayi('gecti')} gönderim günü geçti
          </dd>
        </dl>
      </IckKart>

      <IckKart baslik="Gönderilecek SMS Tablosu">
        {o.satirlar.length === 0 ? (
          <p className="text-sm text-slate-500">Tamamlanma tarihi bugünden sonra olan açık ve tek tarihli eylem yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className={ICK_TH}>Sıra No</th>
                  <th className={ICK_TH}>Gönderim Günü</th>
                  <th className={ICK_TH}>Eylem</th>
                  <th className={ICK_TH}>Sorumlu Müdürlük</th>
                  <th className={ICK_TH}>Tamamlanma Tarihi</th>
                  <th className={ICK_TH}>Alıcı</th>
                  <th className={ICK_TH}>Rol</th>
                  <th className={ICK_TH}>Telefon</th>
                  <th className={ICK_TH}>Durum</th>
                </tr>
              </thead>
              <tbody>
                {o.satirlar.map((s, i) => (
                  <tr key={`${s.eylemId}-${s.sicil}`} className="border-b border-slate-100">
                    <td className={ICK_TD}>{i + 1}</td>
                    <td className={`${ICK_TD} whitespace-nowrap`}>{ickTarihMetni(s.gonderimGunu)}</td>
                    <td className={`${ICK_TD} whitespace-nowrap`}>{s.eylemKod}</td>
                    <td className={ICK_TD}>{s.mudurluk || '—'}</td>
                    <td className={`${ICK_TD} whitespace-nowrap`}>{ickTarihMetni(s.tamamlanma)}</td>
                    <td className={ICK_TD}>{s.ad}</td>
                    <td className={ICK_TD}>{s.rol}</td>
                    <td className={`${ICK_TD} whitespace-nowrap`}>{telefonMaske(s.telefon)}</td>
                    <td className={ICK_TD}>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${DURUM_RENK[s.durum]}`}>
                        {DURUM_ETIKET[s.durum]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </IckKart>
    </div>
  )
}
