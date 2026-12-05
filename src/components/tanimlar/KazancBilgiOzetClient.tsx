'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { unvanSinifiThMi, unvanYanOdemeBilgisayarMi, YAN_ODEME_ARTI5_ETIKET, YAN_ODEME_EKSI5_ETIKET, YAN_ODEME_BILGISAYARLI_ETIKET, YAN_ODEME_BILGISAYARSIZ_ETIKET } from '@/lib/kazanc-yan-odeme'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import KazancTasinirYetkiliClient from '@/components/tanimlar/KazancTasinirYetkiliClient'
import {
  AramaKutusu,
  BosSatir,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  SayfaBasligi,
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import { trNormalize } from '@/lib/turkce-search'
import type { Tables } from '@/types/database'

export type KazancOzetSatir = {
  unvan_id: number
  /** `tanim_unvan.sinif_adi` */
  sinif_adi: string | null
  unvan_adi: string
  /** Doluysa virgülle ayrılmış öğrenim adları */
  egitimEtiket: string | null
  hasKayit: boolean
}

const PUANLAR_ETIKET = 'Ek Gösterge, Ek Ödeme, ÖHT, Yan Ödeme, SDS'

type Sekme = 'kadro' | 'tasinir'

interface Props {
  satirlar: KazancOzetSatir[]
  tasinirTanimlar: Tables<'tanim_kazanc_tasinir_yetkili'>[]
  tasinirAuditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  aktifSekme: Sekme
}

export default function KazancBilgiOzetClient({
  satirlar,
  tasinirTanimlar,
  tasinirAuditLoglarByRefId = {},
  aktifSekme,
}: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [arama, setArama] = useState('')

  useListeOtomatikYenile(router)

  const filtreli = useMemo(() => {
    const q = trNormalize(arama)
    if (!q) return satirlar
    return satirlar.filter(s =>
      trNormalize(`${s.unvan_adi} ${s.sinif_adi ?? ''} ${s.egitimEtiket ?? ''}`).includes(q),
    )
  }, [satirlar, arama])

  return (
    <div>
      <SayfaBasligi
        baslik="Kazanç Bilgileri"
        aciklama={
          aktifSekme === 'tasinir'
            ? 'Taşınır görevi kazanç puanlarını tanımlayın.'
            : 'Kadroda personeli olan ünvanlar listelenir. Satıra tıklayarak puan tanımlarını düzenleyin.'
        }
      >
        {aktifSekme === 'kadro' ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/tanimlar/kazanc-bilgi/personel-kural"
              className="text-sm font-medium border border-indigo-300 bg-indigo-50 text-indigo-900 px-4 py-2 rounded-lg hover:bg-indigo-100 shadow-sm"
            >
              Personel Kazanç Kuralı
            </Link>
            <Link
              href="/tanimlar/kazanc-bilgi/uyusan"
              className="text-sm font-medium border border-emerald-300 bg-emerald-50 text-emerald-900 px-4 py-2 rounded-lg hover:bg-emerald-100 shadow-sm"
            >
              Tanımla uyuşan personel
            </Link>
            <Link
              href="/tanimlar/kazanc-bilgi/sapma"
              className="text-sm font-medium border border-amber-300 bg-amber-50 text-amber-900 px-4 py-2 rounded-lg hover:bg-amber-100 shadow-sm"
            >
              Tanımdan sapan personel
            </Link>
          </div>
        ) : !saltOkunur ? (
          <YeniKayitDugmesi etiket="Tanım Ekle" href="/tanimlar/kazanc-bilgi/tasinir/ekle" yeniSekme />
        ) : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}

      <ListeKarti>
        <div className="border-b border-slate-200 overflow-x-auto bg-slate-50/80">
          <div className="flex min-w-max p-1.5 gap-1.5">
            <Link
              href="/tanimlar/kazanc-bilgi"
              className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap rounded-lg transition-colors ${
                aktifSekme === 'kadro'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-indigo-800 bg-indigo-50 hover:bg-indigo-100'
              }`}
            >
              Kadro Unvanları
            </Link>
            <Link
              href="/tanimlar/kazanc-bilgi?sekme=tasinir"
              className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap rounded-lg transition-colors ${
                aktifSekme === 'tasinir'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-teal-800 bg-teal-50 hover:bg-teal-100'
              }`}
            >
              Taşınır Yetkilileri
            </Link>
          </div>
        </div>

        <div className="p-0">
          {aktifSekme === 'tasinir' ? (
            <div className="p-6">
              <KazancTasinirYetkiliClient data={tasinirTanimlar} auditLoglarByRefId={tasinirAuditLoglarByRefId} />
            </div>
          ) : satirlar.length === 0 ? (
            <p className="text-sm text-amber-800 bg-amber-50 border-t border-amber-100 p-4">
              Kadro hareketlerinde asil veya vekil atanmış ve Tanımlar ünvanlarıyla eşleşen kayıt bulunmuyor.
            </p>
          ) : (
            <>
            <div className="px-4 pt-3">
              <AramaKutusu value={arama} onChange={setArama} placeholder="Unvan, sınıf veya eğitim ara…" />
            </div>
            <table className="w-full text-sm">
              <ListeBaslikSatiri>
                <SiraNoTh />
                <Th>Sınıf</Th>
                <Th>Unvan</Th>
                <Th className="min-w-[14rem]">Eğitim Bilgileri</Th>
                <Th className="min-w-[18rem]">Puanlar</Th>
              </ListeBaslikSatiri>
              <tbody className="divide-y divide-slate-100">
                {filtreli.length === 0 ? <BosSatir colSpan={5} metin="Aramaya uyan unvan yok." /> : null}
                {filtreli.map((s, i) => (
                  <tr
                    key={s.unvan_id}
                    role="button"
                    tabIndex={0}
                    onClick={() => router.push(`/tanimlar/kazanc-bilgi/${s.unvan_id}`)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        router.push(`/tanimlar/kazanc-bilgi/${s.unvan_id}`)
                      }
                    }}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 text-center text-xs text-slate-400 tabular-nums">{i + 1}</td>
                    <td className="px-4 py-3 text-slate-600 text-sm">{s.sinif_adi ?? '—'}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{s.unvan_adi}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {s.hasKayit ? (
                        <span>{s.egitimEtiket}</span>
                      ) : (
                        <span className="text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-1 text-xs">
                          Henüz puan girişi yapılmamıştır.
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs leading-relaxed">
                      {unvanSinifiThMi(s.sinif_adi)
                        ? `Ek Gösterge, Ek Ödeme, ÖHT, ${YAN_ODEME_EKSI5_ETIKET}, ${YAN_ODEME_ARTI5_ETIKET}, SDS`
                        : unvanYanOdemeBilgisayarMi(s.unvan_adi)
                          ? `Ek Gösterge, Ek Ödeme, ÖHT, ${YAN_ODEME_BILGISAYARSIZ_ETIKET}, ${YAN_ODEME_BILGISAYARLI_ETIKET}, SDS`
                          : PUANLAR_ETIKET}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </>
          )}
        </div>
      </ListeKarti>
    </div>
  )
}
