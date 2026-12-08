'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
  BosListeCta,
  DurumBandi,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  SaltOkunurBandi,
  SayfaBasligi,
  SiraNoTh,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { tanimKunyeSgkAuditDegerGoster, tanimKunyeSgkAuditDiffSatirlari } from '@/lib/tanim-kunye-audit'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import type { KunyeKayit, KunyeSgkKayit } from '@/lib/tanim-kunye'
import type { Tables } from '@/types/database'

interface Props {
  kunye: KunyeKayit
  sgkKayitlari: KunyeSgkKayit[]
  mudurlukSayisi: number
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  tabloHatasi: string | null
}

const DUZENLE_HREF = '/tanimlar/kunye/yeni'

export default function KunyeTanimClient({
  kunye,
  sgkKayitlari,
  mudurlukSayisi,
  auditLoglarByRefId = {},
  tabloHatasi,
}: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  useIntradaTabRefresh('kunye', router)
  useListeOtomatikYenile(router, { duraklat: gecmisRefId != null })

  const kayitVar = Boolean(kunye.unvan.trim())
  const eslesenMudurluk = new Set(
    sgkKayitlari.flatMap(k => k.mudurlukler.map(m => m.id)),
  ).size
  const sgkOzet =
    mudurlukSayisi > 0
      ? `${eslesenMudurluk}/${mudurlukSayisi} müdürlükte SGK`
      : sgkKayitlari.length > 0
        ? `${sgkKayitlari.length} SGK kaydı`
        : 'SGK yok'

  const tumAudit = Object.values(auditLoglarByRefId)
    .flat()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  const gecmisLoglari = gecmisRefId === 'kunye' ? tumAudit : []

  return (
    <div>
      <SayfaBasligi
        baslik="Künye"
        aciklama="Sağlık taraması formundaki işyeri bilgileri. Tek künye kaydı; müdürlüklere SGK sicil numarası buradan bağlanır."
      >
        <GeriDugmesi hedef="Tanımlar" href="/tanimlar" />
        {!saltOkunur ? (
          <YeniKayitDugmesi
            etiket={kayitVar ? 'Künye Düzenle' : 'Künye Bilgisi Gir'}
            href={DUZENLE_HREF}
            yeniSekme
          />
        ) : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {tabloHatasi ? <DurumBandi tur="hata">{tabloHatasi}</DurumBandi> : null}
      {!tabloHatasi && kayitVar && eslesenMudurluk < mudurlukSayisi ? (
        <DurumBandi tur="bilgi">
          {mudurlukSayisi - eslesenMudurluk} müdürlükte SGK sicil numarası henüz girilmemiş. Düzenle ile
          eksikleri tamamlayabilirsiniz.
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>Unvan</Th>
          <Th>SGK özeti</Th>
          <Th>Adresi</Th>
          <Th>Tel No</Th>
          <Th>Faks No</Th>
          <Th>E-posta</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {!kayitVar ? (
            <BosListeCta
              colSpan={8}
              metin='Henüz künye kaydı yok. "Künye Bilgisi Gir" ile kurum bilgilerini ve müdürlük SGK numaralarını kaydedin.'
              dugme={
                !saltOkunur ? (
                  <YeniKayitDugmesi etiket="Künye Bilgisi Gir" href={DUZENLE_HREF} yeniSekme />
                ) : undefined
              }
            />
          ) : (
            <tr className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 text-slate-500 tabular-nums">1</td>
              <td className="px-4 py-3 font-medium text-slate-800">{kunye.unvan}</td>
              <td className="px-4 py-3 text-slate-700">{sgkOzet}</td>
              <td className="px-4 py-3 text-slate-700">{kunye.adres || '—'}</td>
              <td className="px-4 py-3 text-slate-700">{kunye.tel || '—'}</td>
              <td className="px-4 py-3 text-slate-700">{kunye.faks || '—'}</td>
              <td className="px-4 py-3 text-slate-700">{kunye.eposta || '—'}</td>
              <IslemlerHucresi
                gecmis={{
                  sayi: tumAudit.length,
                  onClick: () => setGecmisRefId('kunye'),
                  title: 'İşlem geçmişi',
                }}
                duzenle={
                  saltOkunur ? undefined : { href: DUZENLE_HREF, title: 'Düzenle', yeniSekme: true }
                }
              />
            </tr>
          )}
        </tbody>
      </ListeKarti>

      {kayitVar ? <p className="mt-3 text-xs text-slate-400">Toplam 1 kayıt</p> : null}

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisLoglari}
        baslik="Künye İşlem Geçmişi"
        diffSatirlari={tanimKunyeSgkAuditDiffSatirlari}
        degerGoster={tanimKunyeSgkAuditDegerGoster}
      />
    </div>
  )
}
