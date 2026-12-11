import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx-js-style'
import { createClient } from '@/lib/supabase/server'
import {
  ayyBuildIzinHavuzu,
  ayyGetMemurSozlesmeliSiciller,
  ayyGetOncekiDonem,
  ayyDonemTuruNorm,
  ayyIzinDbToAyyIzinRow,
  ayyLoadDonem,
  ayyLoadStatuBazliPersonel,
  ayyLoadTatiller,
  ayySdSonrakiDonemIcin,
  createAyyHavuzMemo,
} from '@/lib/ayy-donem-havuz'
import { ayyHesapla, type AyyPersonelOzet } from '@/lib/ayy-hesap'
import {
  AYY_OZET_BOLUM,
  AYY_OZET_BOLUM_SIRASI,
  ayyOzetPersonelGrupla,
  ayyOzetToplamPersonel,
} from '@/lib/ayy-ozet-grupla'
import { applyGridBorders } from '@/lib/kesintiler-excel'
import { ayyDonemEkIzinleriOku } from '@/lib/ayy-ek-izin'

function tarih(t: string | null) {
  if (!t) return '—'
  return new Date(t).toLocaleDateString('tr-TR')
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const donemIdParam = searchParams.get('donem_id')
  const tip = searchParams.get('tip') ?? 'kategorik' // 'kategorik' | 'ozet'
  const donemId = parseInt(donemIdParam ?? '0', 10)
  if (!donemId || isNaN(donemId)) {
    return NextResponse.json({ error: 'donem_id gerekli' }, { status: 400 })
  }

  const supabase = await createClient()

  const donem = await ayyLoadDonem(supabase, donemId)
  if (!donem) {
    return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })
  }

  const takvimGun = Math.floor(
    (new Date(donem.bitis_tarihi).setHours(0, 0, 0, 0) - new Date(donem.baslangic_tarihi).setHours(0, 0, 0, 0)) / 86_400_000
  ) + 1
  const donemMetin = `Dönem: ${tarih(donem.baslangic_tarihi)} - ${tarih(donem.bitis_tarihi)} (${takvimGun} gün) · Tür: ${String(donem.donem_turu ?? 'normal')}`

  const { data: secimRaw } = await supabase
    .from('aylik_yemek_yeni_secim')
    .select('izin_sira_no, dahil')
    .eq('donem_id', donemId)
  const haricSiraNoSet = new Set((secimRaw ?? []).filter(s => s.dahil === false).map(s => s.izin_sira_no))

  const memo = createAyyHavuzMemo()
  const poolRaw = await ayyBuildIzinHavuzu(supabase, donemId, donem, memo)
  const dahilRaw = poolRaw.filter(r => !haricSiraNoSet.has(String(r.sira_no)))

  const tatiller = await ayyLoadTatiller(supabase)
  const izinler = await ayyIzinDbToAyyIzinRow(supabase, dahilRaw)
  const odBySiraNo = await ayySdSonrakiDonemIcin(supabase, donemId, donem, tatiller, memo)
  const prevIzBySiraNo = memo.prevIzDoneme.get(donemId) ?? {}
  const prevPersonelIzOverflowBySicilNo = memo.prevPersonelIzOverflow.get(donemId) ?? {}
  const prevYariZamanliOdBySicilNo = memo.prevYariZamanliOd.get(donemId) ?? {}
  const onceki = await ayyGetOncekiDonem(
    supabase,
    donem.baslangic_tarihi,
    ayyDonemTuruNorm(donem.donem_turu),
  )
  const memurSet = await ayyGetMemurSozlesmeliSiciller(supabase)
  const statuBazliPersonel = await ayyLoadStatuBazliPersonel(supabase, memurSet)

  const sonuc = ayyHesapla({
    donemBas: donem.baslangic_tarihi,
    donemBit: donem.bitis_tarihi,
    izinler,
    tatiller,
    odBySiraNo,
    prevIzBySiraNo,
    prevPersonelIzOverflowBySicilNo,
    prevYariZamanliOdBySicilNo,
    donemTuru: ayyDonemTuruNorm(donem.donem_turu),
    oncekiDonem: onceki
      ? {
          baslangic_tarihi: onceki.baslangic_tarihi,
          bitis_tarihi:     onceki.bitis_tarihi,
          kapatildi_at:     onceki.kapatildi_at ?? null,
        }
      : undefined,
    statuBazliPersonel,
    yariZamanliKusurat: donem.durum === 'Açık',
  })

  // Kapanış sonrası eklenen (düzeltme) izinler: sicil işareti + açıklama satırı
  const ekKayitlar = await ayyDonemEkIzinleriOku(supabase, donemId)
  const duzeltmeSicilSet = new Set<string>()
  let duzeltmeMetin = ''
  if (ekKayitlar.length > 0) {
    const { data: ekIzinler } = await supabase
      .from('izin_hareketleri')
      .select('sira_no, sicil_no, tur, gun')
      .in('sira_no', ekKayitlar.map(e => e.izin_sira_no))
      .neq('yil', 2025)
    const ekSiciller = [...new Set((ekIzinler ?? []).map(i => i.sicil_no).filter(Boolean))] as string[]
    const { data: ekCal } = ekSiciller.length > 0
      ? await supabase.from('calisan').select('sicil_no, ad_soyad').in('sicil_no', ekSiciller)
      : { data: [] as { sicil_no: string | null; ad_soyad: string | null }[] }
    const ekAd = new Map((ekCal ?? []).map(c => [String(c.sicil_no), c.ad_soyad ?? String(c.sicil_no)]))
    const parcalar: string[] = []
    for (const i of ekIzinler ?? []) {
      if (i.sicil_no) duzeltmeSicilSet.add(String(i.sicil_no))
      parcalar.push(`${i.sira_no} (${ekAd.get(String(i.sicil_no)) ?? i.sicil_no}, ${i.tur ?? 'izin'}, ${i.gun ?? '?'} gün)`)
    }
    duzeltmeMetin = `DÜZELTME: Dönem kapandıktan sonra eklenen izinler — ${parcalar.join('; ')}`
  }

  const headers = ['Sıra No', 'Sicil No', 'Ad Soyad', 'Unvan', 'Önceki Dönemden', 'Ham İzin', 'Kesilen İzin', 'Yemekli Gün', 'Yemek Alacağı Gün', 'Sonraki Döneme']
  const colCount = headers.length
  const acikGri = {
    fill: { fgColor: { rgb: 'E0E0E0' } },
    alignment: { horizontal: 'center' as const, vertical: 'center' as const, wrapText: true },
  }

  function mergeSatir(text: string): (string | { v: string; t: string; s: object })[] {
    return [
      { v: text, t: 's', s: acikGri },
      ...Array(colCount - 1).fill(null).map(() => ({ v: '', t: 's', s: acikGri })),
    ]
  }

  const kalinStil = { font: { bold: true } }
  function satir(p: { sira_no_seq: number; sicil_no: string; ad_soyad: string; unvan: string; OD: number; IZ: number; hamIzin: number; YG: number; K: number; SD: number; isZabita?: boolean }) {
    const ad = duzeltmeSicilSet.has(p.sicil_no) ? `${p.ad_soyad} (düzeltme)` : p.ad_soyad
    const vals = [p.sira_no_seq, p.sicil_no, ad, p.unvan, p.OD, p.hamIzin, p.IZ, p.YG, p.K, p.SD]
    if (p.isZabita) {
      return vals.map((v) => ({ v, t: typeof v === 'number' ? 'n' : 's', s: kalinStil }))
    }
    return vals
  }

  const rows: (string | number | { v: string | number; t: string; s: object })[][] = []
  const mergeRows: number[] = []
  const bosSatir = Array(colCount).fill('')

  function zabitalariAlta<T extends { isZabita?: boolean }>(list: T[]): T[] {
    const diger = list.filter(p => !p.isZabita)
    const zabitalar = list.filter(p => p.isZabita)
    return [...diger, ...zabitalar]
  }

  function ozetBolumEkle(baslik: string, liste: AyyPersonelOzet[]) {
    if (liste.length === 0) return
    rows.push(mergeSatir(baslik))
    mergeRows.push(rows.length - 1)
    rows.push(headers)
    liste.forEach(p => rows.push(satir(p)))
  }

  if (tip === 'ozet') {
    const gruplar = ayyOzetPersonelGrupla(sonuc.personeller, statuBazliPersonel)

    rows.push(mergeSatir('Aylık Yemek — Genel Özet'))
    mergeRows.push(rows.length - 1)
    rows.push(mergeSatir(donemMetin))
    mergeRows.push(rows.length - 1)
    if (duzeltmeMetin) {
      rows.push(mergeSatir(duzeltmeMetin))
      mergeRows.push(rows.length - 1)
    }

    if (ayyOzetToplamPersonel(gruplar) === 0) {
      rows.push(headers)
      rows.push(['', '', 'Kayıt Yok', ...bosSatir.slice(4)])
    } else {
      for (const key of AYY_OZET_BOLUM_SIRASI) {
        ozetBolumEkle(AYY_OZET_BOLUM[key], gruplar[key])
      }
    }
  } else {
    rows.push(mergeSatir('Aylık Yemek'))
    mergeRows.push(rows.length - 1)
    rows.push(mergeSatir(donemMetin))
    mergeRows.push(rows.length - 1)
    if (duzeltmeMetin) {
      rows.push(mergeSatir(duzeltmeMetin))
      mergeRows.push(rows.length - 1)
    }
    rows.push(mergeSatir('Takipteki İzinler'))
    mergeRows.push(rows.length - 1)
    rows.push(headers)
    if (sonuc.takipteki.length === 0) {
      rows.push(['', '', 'Kayıt Yok', ...bosSatir.slice(4)])
    } else {
      zabitalariAlta(sonuc.takipteki).forEach(p => rows.push(satir(p)))
    }
    rows.push(mergeSatir('Dönemdeki İzinler'))
    mergeRows.push(rows.length - 1)
    rows.push(headers)
    if (sonuc.donemdeki.length === 0) {
      rows.push(['', '', 'Kayıt Yok', ...bosSatir.slice(4)])
    } else {
      zabitalariAlta(sonuc.donemdeki).forEach(p => rows.push(satir(p)))
    }
    rows.push(mergeSatir('Askıdaki İzinler'))
    mergeRows.push(rows.length - 1)
    rows.push(headers)
    if (sonuc.askidaki.length === 0) {
      rows.push(['', '', 'Kayıt Yok', ...bosSatir.slice(4)])
    } else {
      zabitalariAlta(sonuc.askidaki).forEach(p => rows.push(satir(p)))
    }
  }

  const ws = XLSX.utils.aoa_to_sheet(rows)
  ws['!merges'] = mergeRows.map(r => ({ s: { r, c: 0 }, e: { r, c: colCount - 1 } }))
  applyGridBorders(ws, rows.length, colCount)

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Aylik Yemek')
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx', cellStyles: true })

  const safeName = (`Aylik_Yemek_${donem.donem_adi ?? 'Donem'}`).replace(/[:\*\?\/\\]/g, ' ').trim().substring(0, 90) || 'Aylik_Yemek_Donem'
  const fallbackName = safeName.replace(/[^\x20-\x7E]/g, '_')
  const encodedFilename = encodeURIComponent(`${safeName}.xlsx`)

  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${fallbackName}.xlsx"; filename*=UTF-8''${encodedFilename}`,
    },
  })
}
