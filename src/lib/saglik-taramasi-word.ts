import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx'
import {
  SAGLIK_HASTALIKLAR,
  SAGLIK_TARAMASI_BELGE_BASLIK,
  SAGLIK_TARAMASI_BIRIM,
  SAGLIK_TARAMASI_KURUM,
  SAGLIK_TARAMASI_SUBE,
  SAGLIK_YAKINMALAR,
  saglikEvetHayirYazi,
  saglikTarihGoster,
  soyDurumYazi,
  type SaglikTaramasiForm,
} from '@/lib/saglik-taramasi'

const KENAR = { style: BorderStyle.SINGLE, size: 4, color: '000000' }
const KENARLAR = { top: KENAR, bottom: KENAR, left: KENAR, right: KENAR }
const KENARSIZ = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}

function run(text: string, opts?: { bold?: boolean; size?: number }): TextRun {
  return new TextRun({
    text,
    bold: opts?.bold,
    font: 'Times New Roman',
    size: opts?.size ?? 20,
  })
}

function p(text: string, opts?: { bold?: boolean; center?: boolean; after?: number; size?: number; right?: boolean }): Paragraph {
  return new Paragraph({
    alignment: opts?.center
      ? AlignmentType.CENTER
      : opts?.right
        ? AlignmentType.RIGHT
        : AlignmentType.LEFT,
    spacing: { after: opts?.after ?? 60 },
    children: [run(text, { bold: opts?.bold, size: opts?.size })],
  })
}

function hucre(
  text: string,
  opts?: {
    bold?: boolean
    width?: number
    margin?: number
    minParagraflar?: number
    center?: boolean
  },
): TableCell {
  const margin = opts?.margin ?? 40
  const paragrafSayisi = Math.max(1, opts?.minParagraflar ?? 1)
  const children = Array.from({ length: paragrafSayisi }, (_, i) =>
    p(i === 0 ? text || ' ' : ' ', {
      bold: opts?.bold,
      after: 0,
      center: opts?.center,
    }),
  )
  return new TableCell({
    borders: KENARLAR,
    width: opts?.width ? { size: opts.width, type: WidthType.PERCENTAGE } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: margin, bottom: margin, left: 60, right: 60 },
    children,
  })
}

function tablo(satirlar: TableRow[]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: satirlar,
  })
}

function etiketDeger(etiket: string, deger: string): TableRow {
  return new TableRow({
    children: [
      hucre(etiket, { bold: true, width: 38 }),
      hucre(deger, { width: 62 }),
    ],
  })
}

function bos(deger: string): string {
  return deger.trim() || '……………………'
}

function secimYazi(deger: string): string {
  if (deger === 'evet') return 'Evet'
  if (deger === 'hayir') return 'Hayır'
  return deger
}

function aliskanlikYazi(form: SaglikTaramasiForm, tur: 'sigara' | 'alkol'): string {
  const durum = tur === 'sigara' ? form.sigara : form.alkol
  if (durum === 'hayir') return 'Hayır'
  if (tur === 'sigara' && durum === 'birakmis') {
    return `Bırakmış: ${bos(form.sigara_birakma)} önce, ${bos(form.sigara_icme_suresi)} içmiş, ${bos(form.sigara_adet)} adet/gün`
  }
  if (tur === 'sigara' && durum === 'evet') {
    return `Evet: ${bos(form.sigara_yil)} yıldır, ${bos(form.sigara_gunluk)} adet/gün`
  }
  if (tur === 'alkol' && durum === 'birakmis') {
    return `Bırakmış: ${bos(form.alkol_birakma)} yıl önce, ${bos(form.alkol_icme_suresi)} yıl içmiş, ${bos(form.alkol_siklik)}`
  }
  if (tur === 'alkol' && durum === 'evet') {
    return `Evet: ${bos(form.alkol_yil)} yıldır, ${bos(form.alkol_siklik_evet)}`
  }
  return 'Hayır / Bırakmış / Evet'
}

function uygunlukYazi(v: SaglikTaramasiForm['vardiya']): string {
  if (v === 'uygun') return 'UYGUNDUR'
  if (v === 'uygun_degil') return 'UYGUN DEĞİLDİR'
  return 'UYGUNDUR / UYGUN DEĞİLDİR'
}

function anamnezSatir(soru: string, cevap: string, aciklama: string): TableRow {
  return new TableRow({
    children: [
      hucre(soru, { width: 48 }),
      hucre(cevap, { width: 16 }),
      hucre(aciklama, { width: 36 }),
    ],
  })
}

export function saglikTaramasiWordDocument(form: SaglikTaramasiForm): Document {
  const onceki = form.onceki_isler.length ? form.onceki_isler : [{ is_kolu: '', yaptigi_is: '', giris_cikis: '' }]
  const children: (Paragraph | Table)[] = [
    tablo([
      new TableRow({
        children: [
          new TableCell({
            borders: KENARSIZ,
            width: { size: 70, type: WidthType.PERCENTAGE },
            children: [p(' ', { after: 0 })],
          }),
          new TableCell({
            borders: KENARSIZ,
            width: { size: 30, type: WidthType.PERCENTAGE },
            children: [p('EK-2', { bold: true, right: true, after: 0, size: 22 })],
          }),
        ],
      }),
    ]),
    p(SAGLIK_TARAMASI_KURUM, { bold: true, center: true, size: 24 }),
    p(SAGLIK_TARAMASI_BIRIM, { center: true, size: 22 }),
    p(SAGLIK_TARAMASI_SUBE, { center: true, size: 22, after: 120 }),
    p(SAGLIK_TARAMASI_BELGE_BASLIK, { bold: true, center: true, size: 26, after: 200 }),
    p('İŞYERİNİN:', { bold: true }),
    tablo([
      etiketDeger('Unvanı', form.isyeri_unvan),
      etiketDeger('SGK Sicil No', form.isyeri_sgk),
      etiketDeger('Adresi', form.isyeri_adres),
      etiketDeger('Tel No', form.isyeri_tel),
      etiketDeger('Faks No', form.isyeri_faks),
      etiketDeger('E-posta', form.isyeri_eposta),
    ]),
    p(''),
    tablo([
      new TableRow({
        children: [
          new TableCell({
            borders: KENARLAR,
            columnSpan: 3,
            width: { size: 100, type: WidthType.PERCENTAGE },
            margins: { top: 80, bottom: 80, left: 80, right: 80 },
            children: [
              p(
                `İşe giriş/periyodik muayene olmayı kabul ettiğimi ve muayene sırasında verdiğim bilgilerin doğru ve eksiksiz olduğunu beyan ederim.${form.beyan_kabul ? ' Beyan edildi.' : ''}`,
                { after: 0 },
              ),
            ],
          }),
        ],
      }),
      new TableRow({
        children: [
          hucre('Çalışanın Adı Soyadı', { bold: true, width: 40 }),
          hucre('İMZA', { bold: true, width: 35, center: true }),
          hucre('Tarih', { bold: true, width: 25 }),
        ],
      }),
      new TableRow({
        children: [
          hucre(bos(form.ad_soyad), { width: 40, margin: 120, minParagraflar: 4 }),
          hucre(' ', { width: 35, margin: 160, minParagraflar: 5 }),
          hucre(bos(saglikTarihGoster(form.beyan_tarihi)), { width: 25, margin: 120, minParagraflar: 4 }),
        ],
      }),
    ]),
    p(''),
    p('ÇALIŞANIN', { bold: true }),
    tablo([
      etiketDeger('Adı ve Soyadı', form.ad_soyad),
      etiketDeger('T.C. Kimlik No', form.tckn),
      etiketDeger('Doğum Yeri / Doğum Tarihi', [form.dogum_yeri, saglikTarihGoster(form.dogum_tarihi)].filter(Boolean).join(' / ')),
      etiketDeger('Cinsiyeti', form.cinsiyet),
      etiketDeger('Eğitim Durumu', form.egitim),
      etiketDeger('Medeni Durumu / Çocuk Sayısı', [form.medeni, form.cocuk_sayisi].filter(Boolean).join(' / ')),
      etiketDeger('Ev Adresi', form.ev_adresi),
      etiketDeger('Tel No', form.tel),
      etiketDeger('Mesleği', form.meslek),
      etiketDeger('Yaptığı iş', form.yaptigi_is),
      etiketDeger('Çalıştığı bölüm', form.calistigi_bolum),
    ]),
    p(''),
    p('Daha önce çalıştığı yerler (Bugünden geçmişe doğru):', { bold: true }),
    tablo([
      new TableRow({
        children: [
          hucre('İş kolu', { bold: true, width: 30 }),
          hucre('Yaptığı iş', { bold: true, width: 40 }),
          hucre('Giriş-çıkış tarihi', { bold: true, width: 30 }),
        ],
      }),
      ...onceki.map(satir => new TableRow({
        children: [
          hucre(satir.is_kolu, { width: 30 }),
          hucre(satir.yaptigi_is, { width: 40 }),
          hucre(satir.giris_cikis, { width: 30 }),
        ],
      })),
    ]),
    p(''),
    p('ÖZGEÇMİŞİ:', { bold: true }),
    tablo([
      etiketDeger('Kan grubu', form.kan_grubu),
      etiketDeger('Konjenital/kronik hastalık', secimYazi(form.konjenital)),
      etiketDeger('Bağışıklama', `Tetanoz: ${bos(secimYazi(form.tetanoz))}    Hepatit: ${bos(secimYazi(form.hepatit))}    Diğer: ${bos(secimYazi(form.bagisik_diger))}`),
    ]),
    p(''),
    p('SOY GEÇMİŞİ:', { bold: true }),
    tablo([
      new TableRow({
        children: [
          hucre('Anne', { bold: true, width: 25 }),
          hucre('Baba', { bold: true, width: 25 }),
          hucre('Kardeş', { bold: true, width: 25 }),
          hucre('Çocuk', { bold: true, width: 25 }),
        ],
      }),
      new TableRow({
        children: [
          hucre(bos(soyDurumYazi(form.soy_anne)), { width: 25 }),
          hucre(bos(soyDurumYazi(form.soy_baba)), { width: 25 }),
          hucre(bos(form.soy_kardes), { width: 25 }),
          hucre(bos(form.soy_cocuk), { width: 25 }),
        ],
      }),
    ]),
    p(''),
    p('TIBBİ ANAMNEZ:', { bold: true }),
    p('1. Aşağıdaki yakınmalardan herhangi birini yaşadınız mı?', { bold: true }),
    tablo([
      new TableRow({
        children: [hucre('Yakınma', { bold: true, width: 70 }), hucre('Hayır / Evet', { bold: true, width: 30 })],
      }),
      ...SAGLIK_YAKINMALAR.map(madde => new TableRow({
        children: [
          hucre(madde.etiket, { width: 70 }),
          hucre(saglikEvetHayirYazi(form.yakinmalar[madde.key] ?? ''), { width: 30 }),
        ],
      })),
    ]),
    p(''),
    p('2. Aşağıdaki hastalıklardan herhangi biri için teşhis konuldu mu?', { bold: true }),
    tablo([
      new TableRow({
        children: [hucre('Hastalık', { bold: true, width: 70 }), hucre('Hayır / Evet', { bold: true, width: 30 })],
      }),
      ...SAGLIK_HASTALIKLAR.map(madde => new TableRow({
        children: [
          hucre(madde.etiket, { width: 70 }),
          hucre(saglikEvetHayirYazi(form.hastaliklar[madde.key] ?? ''), { width: 30 }),
        ],
      })),
    ]),
    p(''),
    tablo([
      new TableRow({
        children: [
          hucre('Soru', { bold: true, width: 48 }),
          hucre('Cevap', { bold: true, width: 16 }),
          hucre('Açıklama (Evet ise)', { bold: true, width: 36 }),
        ],
      }),
      anamnezSatir(
        '3. Hastanede yattınız mı?',
        saglikEvetHayirYazi(form.hastane),
        form.hastane === 'evet' ? `Tanı: ${bos(form.hastane_tani)}` : '',
      ),
      anamnezSatir(
        '4. Ameliyat oldunuz mu?',
        saglikEvetHayirYazi(form.ameliyat),
        form.ameliyat === 'evet' ? `Neden: ${bos(form.ameliyat_neden)}` : '',
      ),
      anamnezSatir(
        '5. İş kazası geçirdiniz mi?',
        saglikEvetHayirYazi(form.is_kazasi),
        form.is_kazasi === 'evet' ? `Ne oldu: ${bos(form.is_kazasi_ne)}` : '',
      ),
      anamnezSatir(
        '6. Meslek hastalıkları şüphesi ile ilgili tetkik veya muayeneye tabi tutuldunuz mu?',
        saglikEvetHayirYazi(form.meslek_hastaligi),
        form.meslek_hastaligi === 'evet' ? `Sonuç: ${bos(form.meslek_hastaligi_sonuc)}` : '',
      ),
      anamnezSatir(
        '7. Maluliyet aldınız mı?',
        saglikEvetHayirYazi(form.maluliyet),
        form.maluliyet === 'evet' ? `Nedeni ve oranı: ${bos(form.maluliyet_neden)}` : '',
      ),
      anamnezSatir(
        '8. Şu anda herhangi bir tedavi görüyor musunuz?',
        saglikEvetHayirYazi(form.tedavi),
        form.tedavi === 'evet' ? `Nedir: ${bos(form.tedavi_nedir)}` : '',
      ),
      anamnezSatir(
        '9. Sigara içiyor musunuz?',
        form.sigara === 'birakmis' ? 'Bırakmış' : saglikEvetHayirYazi(form.sigara === 'evet' || form.sigara === 'hayir' ? form.sigara : ''),
        form.sigara === 'hayir' || !form.sigara ? '' : aliskanlikYazi(form, 'sigara'),
      ),
      anamnezSatir(
        '10. Alkol alıyor musunuz?',
        form.alkol === 'birakmis' ? 'Bırakmış' : saglikEvetHayirYazi(form.alkol === 'evet' || form.alkol === 'hayir' ? form.alkol : ''),
        form.alkol === 'hayir' || !form.alkol ? '' : aliskanlikYazi(form, 'alkol'),
      ),
    ]),
    p(''),
    p('FİZİK MUAYENE SONUÇLARI:', { bold: true }),
    tablo([
      etiketDeger('Göz', form.fizik_goz),
      etiketDeger('Kulak-Burun-Boğaz', form.fizik_kbb),
      etiketDeger('Deri', form.fizik_deri),
      etiketDeger('Kardiyovasküler sistem', form.fizik_kardiyo),
      etiketDeger('Solunum sistemi', form.fizik_solunum),
      etiketDeger('Sindirim sistemi', form.fizik_sindirim),
      etiketDeger('Ürogenital sistem', form.fizik_urogenital),
      etiketDeger('Kas-iskelet sistemi', form.fizik_kas),
      etiketDeger('Nörolojik muayene', form.fizik_noro),
      etiketDeger('Psikiyatrik muayene', form.fizik_psikiyatri),
      etiketDeger('Diğer', form.fizik_diger),
      etiketDeger('TA / Nb', `${bos(form.ta)} mmHg    Nb: ${bos(form.nabiz)} /dk`),
      etiketDeger('Boy / Kilo / VKİ', `Boy: ${bos(form.boy)}    Kilo: ${bos(form.kilo)}    Vücut Kitle İndeksi: ${bos(form.vki)}`),
    ]),
    p(''),
    p('LABORATUVAR BULGULARI:', { bold: true }),
    tablo([
      etiketDeger('Kan', form.lab_kan),
      etiketDeger('İdrar', form.lab_idrar),
      etiketDeger('Radyolojik analizler', form.lab_radyoloji),
      etiketDeger('Odyometre', form.lab_odyometre),
      etiketDeger('SFT', form.lab_sft),
      etiketDeger('Psikolojik testler', form.lab_psikolojik),
      etiketDeger('Diğer', form.lab_diger),
    ]),
    p(''),
    p('KANAAT VE SONUÇ*:', { bold: true }),
    p(`1- ${bos(form.kanaat_elverisli_is)} işinde bedenen ve ruhen çalışmaya elverişlidir.`),
    p(`2- ${bos(form.kanaat_sart)} şartıyla çalışmaya elverişlidir.`),
    p('3- Kişiye İş Sağlığı ve Güvenliği kurallarına uyması gerektiği bildirildi.'),
    p('4- Kişinin gürültülü ortamlarda kulaklıksız; tozlu ve kimyasal ortamlarda maskesiz, göze, cilde ve ele yabancı cisim, kimyasal ve ışın riski bulunan ortamlarda gözlüksüz, iş elbisesiz; iş sahasında baretsiz ve iş ayakkabısız çalışması UYGUN DEĞİLDİR ve İSG kuralları açısından zorunludur.'),
    p('5- Bu rapor kişiye okutuldu.'),
    p(`6- VARDİYALI ÇALIŞMASI ${uygunlukYazi(form.vardiya)}.`),
    p(`7- YÜKSEKTE ÇALIŞMASI ${uygunlukYazi(form.yuksek)}.`, { after: 160 }),
    p(`RAPOR TARİHİ: ${bos(saglikTarihGoster(form.rapor_tarihi))}`, { after: 200 }),
    p('İŞYERİ HEKİMİ İMZA VE KAŞE', { bold: true }),
    p(`Adı ve soyadı: ${bos(form.hekim_ad)}`),
    p(`Diploma Tarih ve No: ${bos(form.hekim_diploma)}`),
    p(`İşyeri Hekimliği Belgesi Tarih ve No: ${bos(form.hekim_belge)}`, { after: 160 }),
    p('(*Yapılan muayene sonucunda çalışanın gece veya vardiyalı çalışma koşullarında çalışıp çalışamayacağı ile vücut sağlığını ve bütünlüğünü tamamlayıcı uygun alet teçhizat vs. bulunması durumunda çalışan için bu koşullarla çalışmaya elverişli olup olmadığı kanaati belirtilecektir.)', { size: 16 }),
  ]

  return new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ children: [PageNumber.CURRENT], font: 'Times New Roman', size: 18 }),
                  new TextRun({ text: '/', font: 'Times New Roman', size: 18 }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: 'Times New Roman', size: 18 }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  })
}
