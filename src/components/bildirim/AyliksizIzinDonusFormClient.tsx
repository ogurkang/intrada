'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import PersonelAramaSecim from '@/components/bildirim/PersonelAramaSecim'
import type { BildirimFormPersonel } from '@/lib/bildirim-form-personel'
import { bildirimTcknGecerliMi } from '@/lib/bildirim-belge-ortak'
import {
  AYLIKSIZ_IZIN_DONUS_BIRIM,
  AYLIKSIZ_IZIN_DONUS_MAKAM,
  ayliksizIzinDonusBelgeAlanlari,
  ayliksizIzinDonusTarihFormat,
} from '@/lib/ayliksiz-izin-donus-belge'

type Sonuc = { hata?: string; ok?: boolean; id?: number }

interface Props {
  personeller: BildirimFormPersonel[]
  sabitSicil?: string
  onKaydet: (fd: FormData) => Promise<Sonuc>
}

function TarihSecim({
  label,
  value,
  onChange,
  ornek,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  ornek: string
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <div className="relative">
        <input
          type="date"
          value={value}
          onChange={e => onChange(e.target.value)}
          className={`w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            !value ? '[&::-webkit-datetime-edit]:opacity-0' : ''
          }`}
        />
        {!value ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
            {ornek}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export default function AyliksizIzinDonusFormClient({ personeller, sabitSicil, onKaydet }: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [hata, setHata] = useState<string | null>(null)
  const [seciliSicil, setSeciliSicil] = useState(sabitSicil ?? '')
  const [izinBaslangicTarihi, setIzinBaslangicTarihi] = useState('')
  const [izinBitisTarihi, setIzinBitisTarihi] = useState('')
  const [iseDonusTarihi, setIseDonusTarihi] = useState('')

  const aramaOgeleri = useMemo(
    () => personeller.map(p => ({ sicil_no: p.sicil_no, ad_soyad: p.ad_soyad, alt: p.tckn ?? '' })),
    [personeller],
  )

  const secili = useMemo(
    () => personeller.find(p => p.sicil_no === seciliSicil) ?? null,
    [personeller, seciliSicil],
  )

  const tcknUygun = bildirimTcknGecerliMi(secili?.tckn)
  const formHazir = Boolean(
    seciliSicil &&
      tcknUygun &&
      secili?.unvan &&
      secili?.mudurluk &&
      izinBaslangicTarihi &&
      izinBitisTarihi &&
      iseDonusTarihi,
  )

  const onizlemeAlanlar =
    secili && formHazir
      ? ayliksizIzinDonusBelgeAlanlari(
          {
            sicil_no: secili.sicil_no,
            ad_soyad: secili.ad_soyad,
            tckn: secili.tckn,
            unvan: secili.unvan!,
            mudurluk: secili.mudurluk!,
            izin_baslangic_tarihi: izinBaslangicTarihi,
            izin_bitis_tarihi: izinBitisTarihi,
            ise_donus_tarihi: iseDonusTarihi,
          },
          ayliksizIzinDonusTarihFormat(),
        )
      : null

  function gonder() {
    setHata(null)
    if (!seciliSicil) {
      setHata('Personel seçilmelidir.')
      return
    }
    if (!tcknUygun) {
      setHata('Personel kaydında geçerli T.C. kimlik numarası bulunamadı.')
      return
    }
    if (!secili?.unvan || !secili?.mudurluk) {
      setHata('Personelin kadro unvan ve müdürlük bilgisi bulunamadı.')
      return
    }
    if (!izinBaslangicTarihi) {
      setHata('İzin başlangıç tarihi zorunludur.')
      return
    }
    if (!izinBitisTarihi) {
      setHata('İzin bitiş tarihi zorunludur.')
      return
    }
    if (!iseDonusTarihi) {
      setHata('İşe dönüş tarihi zorunludur.')
      return
    }
    if (izinBitisTarihi < izinBaslangicTarihi) {
      setHata('İzin bitiş tarihi başlangıç tarihinden önce olamaz.')
      return
    }
    if (iseDonusTarihi < izinBitisTarihi) {
      setHata('İşe dönüş tarihi izin bitiş tarihinden önce olamaz.')
      return
    }

    const fd = new FormData()
    fd.set('sicil_no', seciliSicil)
    fd.set('izin_baslangic_tarihi', izinBaslangicTarihi)
    fd.set('izin_bitis_tarihi', izinBitisTarihi)
    fd.set('ise_donus_tarihi', iseDonusTarihi)

    startTransition(async () => {
      const sonuc = await onKaydet(fd)
      if (sonuc?.hata) {
        setHata(sonuc.hata)
        return
      }
      router.push('/bildirim/ayliksiz-izin-donus')
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/bildirim/ayliksiz-izin-donus"
          className="text-sm text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 mb-2"
        >
          ← Aylıksız İzin Dönüş Bildirimi
        </Link>
        <h1 className="text-2xl font-bold text-slate-800">Yeni Aylıksız İzin Dönüş Bildirimi</h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Personel seçildiğinde sicil, unvan ve müdürlük bilgileri kadro kaydından alınır. Kullanılan
          aylıksız izin tarihlerini ve işe dönüş tarihini girerek 657 SK m.108 işe dönüş dilekçesi
          oluşturabilirsiniz.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <PersonelAramaSecim
            personeller={aramaOgeleri}
            value={seciliSicil}
            onChange={setSeciliSicil}
            readOnly={Boolean(sabitSicil)}
          />

          {secili ? (
            <div className="space-y-3">
              <div className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-3 text-sm">
                <div className="text-slate-500 text-xs mb-1">T.C. Kimlik No</div>
                <div className="font-mono text-slate-800">{secili.tckn || '—'}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-3 text-sm">
                <div className="text-slate-500 text-xs mb-1">Unvan (kadro)</div>
                <div className="text-slate-800">{secili.unvan || '—'}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-3 text-sm">
                <div className="text-slate-500 text-xs mb-1">Müdürlük (kadro)</div>
                <div className="text-slate-800">{secili.mudurluk || '—'}</div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TarihSecim
              label="İzin Başlangıç Tarihi"
              value={izinBaslangicTarihi}
              onChange={setIzinBaslangicTarihi}
              ornek="15.01.2026"
            />
            <TarihSecim
              label="İzin Bitiş Tarihi"
              value={izinBitisTarihi}
              onChange={setIzinBitisTarihi}
              ornek="14.01.2027"
            />
            <TarihSecim
              label="İşe Dönüş Tarihi"
              value={iseDonusTarihi}
              onChange={setIseDonusTarihi}
              ornek="15.01.2027"
            />
          </div>

          {hata ? (
            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
              {hata}
            </div>
          ) : null}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={gonder}
              disabled={pending || !formHazir}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
            >
              {pending ? 'Kaydediliyor…' : 'Oluştur'}
            </button>
            <Link href="/bildirim/ayliksiz-izin-donus" className="text-sm text-slate-600 hover:text-slate-800">
              İptal
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Belge Önizleme</h2>
          {onizlemeAlanlar ? (
            <div className="text-sm text-slate-800 space-y-4 font-serif leading-relaxed">
              <div className="text-right text-slate-600">{onizlemeAlanlar.tarih}</div>
              <div className="text-center font-bold">{AYLIKSIZ_IZIN_DONUS_MAKAM}</div>
              <div className="text-center text-slate-600">{AYLIKSIZ_IZIN_DONUS_BIRIM}</div>
              <p className="text-justify indent-8">{onizlemeAlanlar.metin}</p>
              <div className="pt-8 border-t border-dashed border-slate-300">
                <div className="flex justify-end text-right">
                  <div>
                    <div className="font-mono text-xs">{onizlemeAlanlar.tckn}</div>
                    <div className="font-bold mt-1">
                      {onizlemeAlanlar.ad_soyad.toLocaleUpperCase('tr-TR')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              Personel ve tarihleri doldurduğunuzda dilekçe metni burada görünür.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
