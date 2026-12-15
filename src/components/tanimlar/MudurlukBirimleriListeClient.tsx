'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuditGecmisPanel from '@/components/ui/AuditGecmisPanel'
import { useTanimlarSaltOkunur } from '@/components/tanimlar/TanimlarSaltOkunurContext'
import {
  AramaKutusu,
  BosListeCta,
  ExcelDugmesi,
  GeriDugmesi,
  IslemlerHucresi,
  IslemlerTh,
  ListeBaslikSatiri,
  ListeKarti,
  PdfDugmesi,
  SaltOkunurBandi,
  SayfaBasligi,
  Sayfalama,
  SiraNoTh,
  SiralanabilirTh,
  SiralamaYon,
  Th,
  YeniKayitDugmesi,
} from '@/components/ui/ListeSayfasi'
import { listeExcelIndir, listeYazdir } from '@/lib/liste-ekran-aktar'
import { useIntradaTabRefresh } from '@/lib/intrada-tab-sync'
import { useListeOtomatikYenile } from '@/lib/use-liste-otomatik-yenile'
import {
  tanimGenericAuditDegerGoster,
  tanimGenericAuditDiffSatirlari,
} from '@/lib/tanim-generic-audit'
import type { MudurlukBirimListeSatir } from '@/lib/tanim-mudurluk-birim'
import type { Tables } from '@/types/database'

type SiralamaAnahtar = 'birim_adi' | 'mudurluk_adi' | 'created_at'

interface Props {
  satirlar: MudurlukBirimListeSatir[]
  auditLoglarByRefId: Record<string, Tables<'personel_audit_log'>[]>
}

export default function MudurlukBirimleriListeClient({ satirlar, auditLoglarByRefId }: Props) {
  const router = useRouter()
  const saltOkunur = useTanimlarSaltOkunur()
  useListeOtomatikYenile(router)
  useIntradaTabRefresh('mudurluk-birimleri', router)

  const [arama, setArama] = useState('')
  const [siralama, setSiralama] = useState<SiralamaAnahtar>('created_at')
  const [yon, setYon] = useState<SiralamaYon>('asc')
  const [sayfa, setSayfa] = useState(1)
  const [sayfaBoyutu, setSayfaBoyutu] = useState(25)
  const [gecmisRefId, setGecmisRefId] = useState<string | null>(null)

  const auditDiffSatirlari = useMemo(
    () =>
      tanimGenericAuditDiffSatirlari({
        birim_adi: 'Birim Adı',
        mudurluk_id: 'Bağlı Müdürlük',
        yerleske_adresi_idler: 'Yerleşke',
      }),
    [],
  )

  function siralamaDegistir(anahtar: SiralamaAnahtar) {
    if (siralama === anahtar) {
      setYon(v => (v === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSiralama(anahtar)
    setYon(anahtar === 'created_at' ? 'asc' : 'asc')
  }

  const filtreli = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR')
    const list = q
      ? satirlar.filter(
          r =>
            r.birim_adi.toLocaleLowerCase('tr-TR').includes(q) ||
            r.mudurluk_adi.toLocaleLowerCase('tr-TR').includes(q) ||
            r.yerleske_adlari.toLocaleLowerCase('tr-TR').includes(q),
        )
      : [...satirlar]

    list.sort((a, b) => {
      let cmp = 0
      if (siralama === 'created_at') {
        cmp = a.created_at.localeCompare(b.created_at) || a.id - b.id
      } else {
        cmp = String(a[siralama]).localeCompare(String(b[siralama]), 'tr')
      }
      return yon === 'asc' ? cmp : -cmp
    })
    return list
  }, [satirlar, arama, siralama, yon])

  const toplamSayfa = Math.max(1, Math.ceil(filtreli.length / sayfaBoyutu) || 1)
  const guvenliSayfa = Math.min(sayfa, toplamSayfa)
  const sayfaSatirlari = filtreli.slice((guvenliSayfa - 1) * sayfaBoyutu, guvenliSayfa * sayfaBoyutu)

  function excelIndir() {
    void listeExcelIndir(
      'mudurluk-birimleri',
      ['Sıra No', 'Birim Adı', 'Bağlı Müdürlük', 'Yerleşke'],
      filtreli.map((r, i) => [i + 1, r.birim_adi, r.mudurluk_adi, r.yerleske_adlari]),
      { baslik: 'Müdürlük Birimleri', sheetName: 'Birimler' },
    )
  }

  return (
    <div>
      <SayfaBasligi
        baslik="Müdürlük Birimleri"
        aciklama="Müdürlüğe bağlı birimler ve yerleşkeleri. Organizasyon şemasından bağımsız tanım."
      >
        <GeriDugmesi hedef="Tanımlar" href="/tanimlar" />
        <ExcelDugmesi onClick={excelIndir} />
        <PdfDugmesi onClick={listeYazdir} />
        {!saltOkunur ? (
          <YeniKayitDugmesi
            etiket="Birim Ekle"
            href="/tanimlar/mudurluk-birimleri/ekle"
            yeniSekme
          />
        ) : null}
      </SayfaBasligi>

      {saltOkunur ? <SaltOkunurBandi /> : null}

      <AramaKutusu
        value={arama}
        onChange={v => {
          setArama(v)
          setSayfa(1)
        }}
        placeholder="Birim, müdürlük veya yerleşke ara…"
      />

      <ListeKarti>
        <ListeBaslikSatiri>
          <SiraNoTh />
          <SiralanabilirTh
            aktif={siralama === 'birim_adi'}
            yon={yon}
            onClick={() => siralamaDegistir('birim_adi')}
          >
            Birim Adı
          </SiralanabilirTh>
          <SiralanabilirTh
            aktif={siralama === 'mudurluk_adi'}
            yon={yon}
            onClick={() => siralamaDegistir('mudurluk_adi')}
          >
            Bağlı Müdürlük
          </SiralanabilirTh>
          <Th>Yerleşke</Th>
          <IslemlerTh />
        </ListeBaslikSatiri>
        <tbody className="divide-y divide-slate-100">
          {sayfaSatirlari.length === 0 ? (
            <BosListeCta
              colSpan={5}
              metin={arama.trim() ? 'Aramaya uyan kayıt yok.' : 'Henüz birim yok.'}
              dugme={
                !saltOkunur ? (
                  <YeniKayitDugmesi
                    etiket="Birim Ekle"
                    href="/tanimlar/mudurluk-birimleri/ekle"
                    yeniSekme
                  />
                ) : undefined
              }
            />
          ) : (
            sayfaSatirlari.map((r, i) => (
              <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3 text-slate-500 tabular-nums">
                  {(guvenliSayfa - 1) * sayfaBoyutu + i + 1}
                </td>
                <td className="px-4 py-3 font-medium text-slate-800">{r.birim_adi}</td>
                <td className="px-4 py-3 text-slate-700">{r.mudurluk_adi}</td>
                <td className="px-4 py-3 text-slate-700">{r.yerleske_adlari || '—'}</td>
                <IslemlerHucresi
                  gecmis={{
                    sayi: (auditLoglarByRefId[String(r.id)] ?? []).length,
                    onClick: () => setGecmisRefId(String(r.id)),
                  }}
                  duzenle={
                    saltOkunur
                      ? undefined
                      : {
                          href: `/tanimlar/mudurluk-birimleri/${r.id}/duzenle`,
                          title: 'Düzenle',
                          yeniSekme: true,
                        }
                  }
                  detay={{
                    href: `/tanimlar/mudurluk-birimleri/${r.id}/goruntule`,
                    title: 'Görüntüle',
                    yeniSekme: true,
                  }}
                />
              </tr>
            ))
          )}
        </tbody>
      </ListeKarti>

      {filtreli.length > 0 ? (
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

      <AuditGecmisPanel
        acik={gecmisRefId != null}
        onKapat={() => setGecmisRefId(null)}
        auditLoglar={gecmisRefId ? (auditLoglarByRefId[gecmisRefId] ?? []) : []}
        baslik="Müdürlük Birimleri — işlem geçmişi"
        diffSatirlari={auditDiffSatirlari}
        degerGoster={tanimGenericAuditDegerGoster}
      />
    </div>
  )
}
