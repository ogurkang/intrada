'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { menuModulAcik } from '@/lib/menu-yetki'

type MenuIzin = Record<string, boolean | undefined>

type Kisayol = {
  baslik: string
  aciklama: string
  href: string
}

function rozetHarf(baslik: string): string {
  const t = baslik.trim()
  if (!t) return '?'
  return t.charAt(0).toLocaleUpperCase('tr-TR')
}

function KisayolSatiri({ k }: { k: Kisayol }) {
  return (
    <Link
      href={k.href}
      className="group flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 transition-colors"
    >
      <span
        aria-hidden
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-semibold text-slate-600 group-hover:bg-slate-200/80"
      >
        {rozetHarf(k.baslik)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-900">{k.baslik}</span>
        <span className="block text-xs text-slate-500 line-clamp-1">{k.aciklama}</span>
      </span>
      <svg
        aria-hidden
        className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  )
}

function KisayolGrubu({ baslik, kayitlar }: { baslik: string; kayitlar: Kisayol[] }) {
  if (kayitlar.length === 0) return null
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 px-0.5">{baslik}</h2>
      <ul className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
        {kayitlar.map(k => (
          <li key={k.href + k.baslik}>
            <KisayolSatiri k={k} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function KullaniciAnaSayfa({
  sicilNo,
  menuIzinleri,
}: {
  sicilNo: string
  menuIzinleri: MenuIzin
}) {
  const sn = encodeURIComponent(sicilNo.trim())
  const [arama, setArama] = useState('')

  const personelKart: Kisayol = {
    baslik: 'Personel Kartım',
    aciklama: 'Kendi sicil özetiniz ve bilgileriniz.',
    href: `/personel/${sn}`,
  }

  const bildirimler: Kisayol[] = useMemo(() => {
    if (!menuModulAcik('bildirim', menuIzinleri)) return []
    return [
      {
        baslik: 'Aile Bildirimi',
        aciklama: 'Medeni hal, eş ve çocuk bildirimleriniz.',
        href: '/bildirim/aile',
      },
      {
        baslik: 'Mal Bildirimi',
        aciklama: 'Servet beyanlarınız ve kayıtlarınız.',
        href: '/bildirim/mal',
      },
      {
        baslik: 'Pasaport İşlemleri',
        aciklama: 'Yeşil pasaport başvuru formu ve Word çıktısı.',
        href: '/bildirim/pasaport',
      },
      {
        baslik: 'Hizmet Birleştirme İşlemleri',
        aciklama: 'SGK hizmet birleştirme dilekçesi ve Word çıktısı.',
        href: '/bildirim/hizmet-birlestirme',
      },
      {
        baslik: 'Mehil İzni Bildirimi',
        aciklama: 'Mehil izni bildirimi ve Word çıktısı.',
        href: '/bildirim/mehil-izni',
      },
      {
        baslik: 'Aylıksız İzin Bildirimi',
        aciklama: '657 SK m.108 aylıksız izin talep dilekçesi.',
        href: '/bildirim/aylik-izin',
      },
      {
        baslik: 'Aylıksız İzin Dönüş Bildirimi',
        aciklama: 'Aylıksız izinden işe dönüş dilekçesi.',
        href: '/bildirim/ayliksiz-izin-donus',
      },
      {
        baslik: 'Okula Uyum İzni',
        aciklama: 'Uyum haftası üç saatlik idari izin dilekçesi.',
        href: '/bildirim/okula-uyum-izni',
      },
      {
        baslik: 'Yarı Zamanlı Çalışma İşlemleri',
        aciklama: '657 SK Eki m.43 yarı zamanlı çalışma dilekçesi.',
        href: '/bildirim/yari-zamanli-calisma',
      },
      {
        baslik: 'Harcırah Talep Bildirimi',
        aciklama: 'Harcırah talep bildirimi ve Word çıktısı.',
        href: '/bildirim/harcirah-talep',
      },
      {
        baslik: 'Çalışma Belgesi İşlemleri',
        aciklama: 'Çalışma belgesi talep dilekçesi.',
        href: '/bildirim/calisma-belgesi',
      },
      {
        baslik: 'BES İptal İşlemleri',
        aciklama: 'BES/OKS iptal talep dilekçesi.',
        href: '/bildirim/bes-iptal',
      },
      {
        baslik: 'Sağlık Taraması Kontrol Formu',
        aciklama: 'İşe giriş ve periyodik muayene formu.',
        href: '/bildirim/saglik-taramasi',
      },
      {
        baslik: 'Kimlik Kartı Talep Bildirimi',
        aciklama: 'Kimlik kartı kayıp / yenileme dilekçesi.',
        href: '/bildirim/kimlik-karti-talep',
      },
      {
        baslik: 'Sendika İstifa İşlemleri',
        aciklama: 'Sendika istifa bildirimi ve Word çıktısı.',
        href: '/bildirim/sendika-istifa',
      },
    ]
  }, [menuIzinleri])

  const kesintiler: Kisayol[] = useMemo(() => {
    if (!menuModulAcik('kesintiler', menuIzinleri)) return []
    return [
      {
        baslik: 'Yevmiye Puantajı',
        aciklama: 'Dönem seçerek puantaj görüntüleme.',
        href: '/kesintiler/yevmiye',
      },
      {
        baslik: 'Arazi Puantajı',
        aciklama: 'Arazi dönemi puantajı.',
        href: '/kesintiler/arazi',
      },
    ]
  }, [menuIzinleri])

  const q = arama.trim().toLocaleLowerCase('tr-TR')
  const eslesir = (k: Kisayol) =>
    !q ||
    k.baslik.toLocaleLowerCase('tr-TR').includes(q) ||
    k.aciklama.toLocaleLowerCase('tr-TR').includes(q)

  const personelGorunur = eslesir(personelKart)
  const bildirimFiltre = bildirimler.filter(eslesir)
  const kesintiFiltre = kesintiler.filter(eslesir)
  const hicKisayolYok = bildirimler.length === 0 && kesintiler.length === 0
  const filtreBos =
    Boolean(q) && !personelGorunur && bildirimFiltre.length === 0 && kesintiFiltre.length === 0

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <p className="text-sm text-slate-600">Yetkiniz olan işlemlere buradan gidebilirsiniz.</p>

      <div>
        <label className="sr-only" htmlFor="kullanici-kisayol-ara">
          Kısayol ara
        </label>
        <input
          id="kullanici-kisayol-ara"
          type="search"
          value={arama}
          onChange={e => setArama(e.target.value)}
          placeholder="Kısayol ara…"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400"
        />
      </div>

      {personelGorunur ? (
        <Link
          href={personelKart.href}
          className="flex items-center gap-3 rounded-xl border border-slate-800/10 bg-slate-800 px-4 py-3.5 text-white shadow-sm transition-colors hover:bg-slate-700"
        >
          <span
            aria-hidden
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sm font-semibold"
          >
            P
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{personelKart.baslik}</span>
            <span className="block text-xs text-slate-300 line-clamp-1">{personelKart.aciklama}</span>
          </span>
          <svg
            aria-hidden
            className="h-4 w-4 shrink-0 text-slate-300"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      ) : null}

      {filtreBos ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-8 text-center text-sm text-slate-500">
          Aramanızla eşleşen kısayol bulunamadı.
        </div>
      ) : null}

      {!q && hicKisayolYok ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-10 text-center text-sm text-slate-500">
          Henüz atanmış modül kısayolu yok. Yöneticinizden menü yetkilerinizi açmasını isteyebilirsiniz.
        </div>
      ) : null}

      <KisayolGrubu baslik="Bildirimler" kayitlar={bildirimFiltre} />
      <KisayolGrubu baslik="Kesintiler" kayitlar={kesintiFiltre} />
    </div>
  )
}
