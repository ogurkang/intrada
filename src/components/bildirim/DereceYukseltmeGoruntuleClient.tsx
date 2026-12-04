'use client'

import Link from 'next/link'
import type { HesapSonuc, OgrenimKayit } from '@/lib/derece-yukseltme-68b'
import { mevcutOgrenimMerdiveni } from '@/lib/derece-yukseltme-68b'
import { askerlikDurumuGoster, askerlikSuresiMetni } from '@/lib/askerlik-suresi'
import {
  degerlendirmeSatirlari,
  hedefSartSatirlari,
  yagMetin,
} from '@/lib/derece-yukseltme-gorunum'

type Props = {
  hesapId: number
  sicil_no: string
  ad_soyad: string
  mudurluk: string | null
  askerlik_durumu: string | null
  askerlik_baslama: string | null
  askerlik_terhis: string | null
  kidemYil: number
  kidemAy: number
  kidemGun: number
  ogrenimler?: OgrenimKayit[]
  sonuc: HesapSonuc
}

function Alan({ etiket, deger }: { etiket: string; deger?: string | null }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-500 mb-1">{etiket}</label>
      <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 min-h-[36px]">
        {deger || <span className="text-slate-400 italic">—</span>}
      </div>
    </div>
  )
}

export default function DereceYukseltmeGoruntuleClient({
  hesapId,
  sicil_no,
  ad_soyad,
  mudurluk,
  askerlik_durumu,
  askerlik_baslama,
  askerlik_terhis,
  kidemYil,
  kidemAy,
  kidemGun,
  ogrenimler = [],
  sonuc,
}: Props) {
  const askerlikMetin =
    askerlikDurumuGoster(askerlik_durumu, askerlik_baslama, askerlik_terhis, {
      sureParantez: false,
    }) ||
    askerlik_durumu ||
    '—'
  const askerlikEtiket =
    sonuc.askerlikGun > 0
      ? yagMetin(sonuc.askerlikGun)
      : askerlikSuresiMetni(askerlik_baslama, askerlik_terhis) || '—'
  const hedefTablo = hedefSartSatirlari(sonuc, askerlikEtiket, ogrenimler)
  const degerTablo = degerlendirmeSatirlari(sonuc)
  const kidemMetin = `${kidemYil} yıl ${kidemAy} ay ${kidemGun} gün`
  const merdiven = mevcutOgrenimMerdiveni(ogrenimler)

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{ad_soyad}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Sicil <span className="font-mono">{sicil_no}</span> — Kadro Derecesine Sayılan Süre (68/B)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/bildirim/derece-yukseltme"
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-lg bg-slate-800 hover:bg-slate-700"
          >
            {'< Geri'}
          </Link>
          <Link
            href={`/bildirim/derece-yukseltme/${hesapId}/duzenle`}
            className="inline-flex items-center px-3 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Düzenle
          </Link>
          <a
            href={`/api/bildirim/derece-yukseltme/pdf?id=${hesapId}`}
            download={`kadro-derece-suresi-${sicil_no}.pdf`}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white rounded-lg bg-slate-800 hover:bg-slate-700"
          >
            PDF İndir
          </a>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Kişisel Bilgiler</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Alan etiket="Sicil No" deger={sicil_no} />
          <Alan etiket="Adı Soyadı" deger={ad_soyad} />
          <Alan etiket="Müdürlüğü" deger={mudurluk} />
          <Alan etiket="Askerlik" deger={askerlikMetin} />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Öğrenim ve Kıdem</p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">İlk yükseköğrenim</label>
              <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 min-h-[36px] space-y-0.5">
                {sonuc.yuksekOgrenim ? (
                  <>
                    <p className="font-medium">{sonuc.yuksekOgrenim.tur}</p>
                    <p>{sonuc.yuksekOgrenim.okulBolum}</p>
                    <p>Mezuniyet: {sonuc.yuksekOgrenim.mezuniyetGoster}</p>
                  </>
                ) : (
                  <span className="text-amber-700">Yükseköğrenim kaydı bulunamadı.</span>
                )}
              </div>
            </div>
            {merdiven.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Mevcut öğrenim sırası</label>
                <ol className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 space-y-2">
                  {merdiven.map(b => (
                    <li key={b.oncelik}>
                      <span className="font-medium">{b.etiket}</span>
                      {b.kayit ? (
                        <span className="block text-xs text-slate-600">
                          {b.kayit.okulBolum} — Mezuniyet: {b.kayit.mezuniyetGoster}
                        </span>
                      ) : (
                        <span className="block text-xs text-slate-400">Kayıt yok</span>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
          <Alan etiket="Kıdem yılı" deger={kidemMetin} />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Hesaplama Bilgileri</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Sıra</th>
                <th className="px-3 py-2">Hizmet Türü</th>
                <th className="px-3 py-2">İşe Giriş</th>
                <th className="px-3 py-2">İşten Çıkış</th>
                <th className="px-3 py-2">Süre</th>
                <th className="px-3 py-2">Oran</th>
                <th className="px-3 py-2">Değerlendirilecek</th>
                <th className="px-3 py-2">Açıklama</th>
              </tr>
            </thead>
            <tbody>
              {sonuc.satirlar.map(s => (
                <tr key={s.sira_no} className="border-t border-slate-100">
                  <td className="px-3 py-2">{s.sira_no}</td>
                  <td className="px-3 py-2">{s.hizmet_turu === 'ozel' ? 'Özel' : 'Kamu'}</td>
                  <td className="px-3 py-2">{s.iseGirisGoster}</td>
                  <td className="px-3 py-2">{s.istenCikisGoster}</td>
                  <td className="px-3 py-2">
                    {yagMetin(s.sureGun)}
                    {s.mezuniyetOncesiKirpildi ? (
                      <div className="text-xs text-amber-800">Mezuniyet sonrası sayılan süre</div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">{s.degerlendirmeOrani}</td>
                  <td className="px-3 py-2">{yagMetin(s.degerlendirilecekGun)}</td>
                  <td className="px-3 py-2 text-slate-600">{s.aciklama}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Değerlendirme Bilgileri</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Sıra No</th>
                <th className="px-3 py-2">Kalem</th>
                <th className="px-3 py-2">Süre</th>
                <th className="px-3 py-2">Açıklama</th>
              </tr>
            </thead>
            <tbody>
              {degerTablo.map(r => (
                <tr
                  key={r.sira}
                  className={`border-t border-slate-100 ${r.sira === 5 ? 'font-medium' : ''}`}
                >
                  <td className="px-3 py-2">{r.sira}</td>
                  <td className="px-3 py-2">{r.kalem}</td>
                  <td className="px-3 py-2">{r.sure}</td>
                  <td className="px-3 py-2 text-slate-600">{r.aciklama}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
            Hedef kadro (68/B şartı)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Sıra No</th>
                <th className="px-3 py-2">Değerlendirilen</th>
                <th className="px-3 py-2">Askerlik</th>
                <th className="px-3 py-2">Gereken</th>
                <th className="px-3 py-2">Eksik Hizmet Süresi</th>
                <th className="px-3 py-2">Açıklama</th>
              </tr>
            </thead>
            <tbody>
              {hedefTablo.map(r => (
                <tr key={r.sira} className="border-t border-slate-100">
                  <td className="px-3 py-2">{r.sira}</td>
                  <td className="px-3 py-2">{r.degerlendirilen}</td>
                  <td className="px-3 py-2">{r.askerlik}</td>
                  <td className="px-3 py-2">{r.gereken}</td>
                  <td className="px-3 py-2">{r.eksik}</td>
                  <td className="px-3 py-2 text-slate-700">{r.aciklama}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
