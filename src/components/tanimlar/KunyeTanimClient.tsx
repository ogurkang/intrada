'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Modal from '@/components/ui/Modal'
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
  SilOnayIcerik,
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
  auditLoglarByRefId?: Record<string, Tables<'personel_audit_log'>[]>
  tabloHatasi: string | null
  onSgkSil: (id: number) => Promise<{ hata?: string }>
}

const YENI_HREF = '/tanimlar/kunye/yeni'

export default function KunyeTanimClient({
  kunye,
  sgkKayitlari,
  auditLoglarByRefId = {},
  tabloHatasi,
  onSgkSil,
}: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  const [pending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [silinecek, setSilinecek] = useState<KunyeSgkKayit | null>(null)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  useIntradaTabRefresh('kunye', router)
  useListeOtomatikYenile(router, { duraklat: silinecek != null || gecmisRefId != null })

  function sgkSil() {
    if (!silinecek) return
    setHata(null)
    startTransition(async () => {
      const sonuc = await onSgkSil(silinecek.id)
      if (sonuc.hata) {
        setHata(sonuc.hata)
        return
      }
      setSilinecek(null)
      router.refresh()
    })
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Künye"
        aciklama="Sağlık taraması formundaki işyeri bilgileri. SGK sicil numarası, personelin müdürlüğüne göre forma yazılır."
      >
        <GeriDugmesi hedef="Tanımlar" href="/tanimlar" />
        {!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Künye Bilgisi" href={YENI_HREF} yeniSekme /> : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}
      {tabloHatasi ? <DurumBandi tur="hata">{tabloHatasi}</DurumBandi> : null}
      {hata && !silinecek ? (
        <DurumBandi tur="hata" onKapat={() => setHata(null)}>
          {hata}
        </DurumBandi>
      ) : null}
      {!tabloHatasi && kunye.unvan && sgkKayitlari.length === 0 ? (
        <DurumBandi tur="bilgi">
          Künye temel bilgileri kayıtlı. İsterseniz SGK sicil numarası ve müdürlük eşlemesi ekleyebilirsiniz.
        </DurumBandi>
      ) : null}

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <Th>Unvan</Th>
          <Th>SGK Sicil No</Th>
          <Th>Adresi</Th>
          <Th>Tel No</Th>
          <Th>Faks No</Th>
          <Th>E-posta</Th>
          <Th>Müdürlük</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sgkKayitlari.length === 0 ? (
            <BosListeCta
              colSpan={9}
              metin='Henüz SGK sicil kaydı yok. "Yeni Künye Bilgisi" ile temel bilgileri ve isteğe bağlı SGK eşlemesini kaydedin.'
              dugme={!saltOkunur ? <YeniKayitDugmesi etiket="Yeni Künye Bilgisi" href={YENI_HREF} yeniSekme /> : undefined}
            />
          ) : (
            sgkKayitlari.map((kayit, i) => {
              const refId = String(kayit.id)
              return (
                <tr key={kayit.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 text-slate-500 tabular-nums">{i + 1}</td>
                  <td className="px-4 py-3 font-medium text-slate-800">{kunye.unvan || '—'}</td>
                  <td className="px-4 py-3 text-slate-800">{kayit.sgk_sicil_no}</td>
                  <td className="px-4 py-3 text-slate-700">{kunye.adres || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{kunye.tel || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{kunye.faks || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{kunye.eposta || '—'}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {kayit.mudurlukler.map(m => m.mudurluk_adi).join(', ') || '—'}
                  </td>
                  <IslemlerHucresi
                    gecmis={{
                      sayi: (auditLoglarByRefId[refId] ?? []).length,
                      onClick: () => setGecmisRefId(refId),
                      title: 'İşlem geçmişi',
                    }}
                    duzenle={
                      saltOkunur
                        ? undefined
                        : { href: `/tanimlar/kunye/${kayit.id}/duzenle`, title: 'Düzenle', yeniSekme: true }
                    }
                    sil={saltOkunur ? undefined : { onClick: () => setSilinecek(kayit), title: 'Sil' }}
                  />
                </tr>
              )
            })
          )}
        </tbody>
      </ListeKarti>

      {sgkKayitlari.length > 0 ? (
        <p className="mt-3 text-xs text-slate-400">Toplam {sgkKayitlari.length} kayıt</p>
      ) : null}

      <Modal open={silinecek != null} onClose={() => setSilinecek(null)} title="Künye Bilgisi Sil">
        {silinecek ? (
          <SilOnayIcerik
            kayitAdi={silinecek.sgk_sicil_no}
            aciklama={`${silinecek.sgk_sicil_no} SGK sicil numarası silinsin mi?`}
            onIptal={() => setSilinecek(null)}
            onOnay={sgkSil}
            yukleniyor={pending}
          />
        ) : null}
      </Modal>

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? auditLoglarByRefId[gecmisRefId] ?? [] : []}
        baslik="Künye İşlem Geçmişi"
        diffSatirlari={tanimKunyeSgkAuditDiffSatirlari}
        degerGoster={tanimKunyeSgkAuditDegerGoster}
      />
    </div>
  )
}
