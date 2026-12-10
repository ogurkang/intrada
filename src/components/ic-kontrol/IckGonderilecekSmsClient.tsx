'use client'

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ICK_BUTON, ICK_TD, ICK_TH, IckUyari } from '@/components/ic-kontrol/IckUi'
import { ickSmsGonderAction } from '@/app/(dashboard)/ic-kontrol/gonderilecek-sms/actions'
import type { IckGonderimDurum, IckGonderimSatir } from '@/lib/ick/hatirlatma'

const DURUM_ETIKET: Record<IckGonderimDurum, string> = {
  gonderilebilir: 'Gönderilebilir',
  bekliyor: 'Gönderim günü gelmedi',
  gonderildi: 'Gönderildi',
  telefon_yok: 'Telefon yok',
}

const DURUM_RENK: Record<IckGonderimDurum, string> = {
  gonderilebilir: 'bg-blue-100 text-blue-800',
  bekliyor: 'bg-slate-100 text-slate-700',
  gonderildi: 'bg-emerald-100 text-emerald-800',
  telefon_yok: 'bg-red-100 text-red-700',
}

function tarih(iso: string): string {
  const [y, a, g] = iso.split('-')
  return y && a && g ? `${g}.${a}.${y}` : iso
}

/** 0532 *** ** 67 biçiminde; tüm numara ekranda açık durmaz. */
function telefonMaske(tel: string | null): string {
  const t = String(tel ?? '').replace(/\D/g, '')
  if (t.length < 6) return '—'
  const tam = t.length === 10 ? `0${t}` : t
  return `${tam.slice(0, 4)} *** ** ${tam.slice(-2)}`
}

const anahtar = (s: IckGonderimSatir) => `${s.eylemId}|${s.sicil}`

export default function IckGonderilecekSmsClient({
  satirlar,
  gonderebilir,
  testModu,
  testTelefon,
  gonderimEngeli,
}: {
  satirlar: IckGonderimSatir[]
  gonderebilir: boolean
  testModu: boolean
  testTelefon: string
  /** Başlık veya SMS ayarı sorunluysa gönderimi kapatan metin */
  gonderimEngeli: string | null
}) {
  const router = useRouter()
  const [secili, setSecili] = useState<Set<string>>(new Set())
  const [mesaj, setMesaj] = useState<string | null>(null)
  const [hata, setHata] = useState<string | null>(null)
  const [bekliyor, basla] = useTransition()

  const secilebilir = useMemo(() => satirlar.filter(s => s.durum === 'gonderilebilir'), [satirlar])
  const hepsiSecili = secilebilir.length > 0 && secilebilir.every(s => secili.has(anahtar(s)))
  const kisiSayisi = useMemo(() => new Set(satirlar.filter(s => secili.has(anahtar(s))).map(s => s.sicil)).size, [satirlar, secili])

  function degistir(s: IckGonderimSatir) {
    setSecili(onceki => {
      const yeni = new Set(onceki)
      if (yeni.has(anahtar(s))) yeni.delete(anahtar(s))
      else yeni.add(anahtar(s))
      return yeni
    })
  }

  function hepsiniDegistir() {
    setSecili(hepsiSecili ? new Set() : new Set(secilebilir.map(anahtar)))
  }

  function gonder() {
    if (!secili.size) return
    const hedefMetni = testModu
      ? `Test modu açık: ${kisiSayisi} kişi için SMS, gerçek kişilere değil ${testTelefon} numarasına gönderilecek.`
      : `${kisiSayisi} kişiye SMS gönderilecek.`
    if (!window.confirm(`${hedefMetni}\n\nOnaylıyor musunuz?`)) return
    setMesaj(null)
    setHata(null)
    basla(async () => {
      const secim = satirlar.filter(s => secili.has(anahtar(s))).map(s => ({ eylemId: s.eylemId, sicil: s.sicil }))
      const sonuc = await ickSmsGonderAction(secim)
      if (sonuc.hata) setHata(sonuc.hata)
      else {
        setMesaj(sonuc.mesaj ?? 'SMS gönderildi.')
        setSecili(new Set())
        router.refresh()
      }
    })
  }

  if (satirlar.length === 0) {
    return <p className="text-sm text-slate-500">Tamamlanma tarihi bugünden sonra olan açık ve tek tarihli eylem yok.</p>
  }

  return (
    <div className="space-y-3">
      {testModu ? (
        <IckUyari tur="bilgi" metin={`Test modu açık: gönderilen tüm SMS'ler gerçek kişilere değil ${testTelefon} numarasına gider ve mesajın başında kimin yerine gittiği yazar. Test gönderimi "gönderildi" olarak işaretlenmez. Test modunda gönderim günü gelmemiş satırlar da seçilebilir.`} />
      ) : null}
      {hata ? <IckUyari tur="hata" metin={hata} /> : null}
      {mesaj ? <IckUyari tur="bilgi" metin={mesaj} /> : null}

      {gonderebilir ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={ICK_BUTON} disabled={bekliyor || secili.size === 0 || Boolean(gonderimEngeli)} onClick={gonder}>
            {bekliyor ? 'Gönderiliyor…' : `Seçilenleri gönder (${kisiSayisi} kişi)`}
          </button>
          {gonderimEngeli ? <span className="text-sm text-red-700">{gonderimEngeli}</span> : null}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              {gonderebilir ? (
                <th className={ICK_TH}>
                  <input type="checkbox" checked={hepsiSecili} onChange={hepsiniDegistir} disabled={secilebilir.length === 0} aria-label="Gönderilebilir olanların hepsini seç" />
                </th>
              ) : null}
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
            {satirlar.map((s, i) => (
              <tr key={anahtar(s)} className="border-b border-slate-100">
                {gonderebilir ? (
                  <td className={ICK_TD}>
                    <input type="checkbox" checked={secili.has(anahtar(s))} onChange={() => degistir(s)} disabled={s.durum !== 'gonderilebilir'} aria-label={`${s.ad} için seç`} />
                  </td>
                ) : null}
                <td className={ICK_TD}>{i + 1}</td>
                <td className={`${ICK_TD} whitespace-nowrap`}>{tarih(s.gonderimGunu)}</td>
                <td className={`${ICK_TD} whitespace-nowrap`}>{s.eylemKod}</td>
                <td className={ICK_TD}>{s.mudurluk || '—'}</td>
                <td className={`${ICK_TD} whitespace-nowrap`}>{tarih(s.tamamlanma)}</td>
                <td className={ICK_TD}>{s.ad}</td>
                <td className={ICK_TD}>{s.rol}</td>
                <td className={`${ICK_TD} whitespace-nowrap`}>{telefonMaske(s.telefon)}</td>
                <td className={ICK_TD}>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${DURUM_RENK[s.durum]}`}>{DURUM_ETIKET[s.durum]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
