/**
 * Personel Performans Değerlendirme kullanım kılavuzları (Word).
 * Çalıştır: node scripts/performans-klavuz-uret.mjs
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ShadingType,
  LevelFormat,
  ImageRun,
} from 'docx'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(__dirname, '..', 'docs', 'perperf')
const ekranDir = path.join(outDir, 'ekranlar')

/** Ekran görüntüsü + rol odaklı alt yazı (gerçek isim vurgulanmaz). */
function ekran(file, caption, opts = {}) {
  const full = path.join(ekranDir, file)
  if (!fs.existsSync(full)) {
    return [note(`(Ekran görüntüsü eksik: ${file})`)]
  }
  const data = fs.readFileSync(full)
  const width = opts.width ?? 540
  const height = opts.height ?? Math.round((width * 492) / 1026)
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [
        new ImageRun({
          type: 'png',
          data,
          transformation: { width, height },
          altText: { title: caption, description: caption, name: file },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: caption,
          font: 'Calibri',
          size: 18,
          italics: true,
          color: '475569',
        }),
      ],
    }),
  ]
}

function p(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 160, line: 276 },
    ...opts,
    children: [
      new TextRun({
        text,
        font: 'Calibri',
        size: 22,
        ...opts.run,
      }),
    ],
  })
}

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 160 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, size: 32 })],
  })
}

function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, size: 26 })],
  })
}

function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
    children: [new TextRun({ text, font: 'Calibri', bold: true, size: 24 })],
  })
}

function bullet(text) {
  return new Paragraph({
    numbering: { reference: 'bullets', level: 0 },
    spacing: { after: 80, line: 276 },
    children: [new TextRun({ text, font: 'Calibri', size: 22 })],
  })
}

function num(text, ref = 'steps') {
  return new Paragraph({
    numbering: { reference: ref, level: 0 },
    spacing: { after: 80, line: 276 },
    children: [new TextRun({ text, font: 'Calibri', size: 22 })],
  })
}

function note(text) {
  return new Paragraph({
    spacing: { after: 160, line: 276 },
    border: {
      left: { style: BorderStyle.SINGLE, size: 24, color: '64748B', space: 8 },
    },
    indent: { left: 120 },
    children: [
      new TextRun({ text: 'Not: ', font: 'Calibri', size: 20, bold: true, italics: true }),
      new TextRun({ text, font: 'Calibri', size: 20, italics: true, color: '334155' }),
    ],
  })
}

function cell(text, opts = {}) {
  return new TableCell({
    width: { size: opts.width ?? 2340, type: WidthType.DXA },
    shading: opts.header
      ? { type: ShadingType.CLEAR, fill: '1E293B' }
      : undefined,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    },
    children: [
      new Paragraph({
        spacing: { after: 40, before: 40 },
        children: [
          new TextRun({
            text,
            font: 'Calibri',
            size: opts.header ? 18 : 18,
            bold: Boolean(opts.header || opts.bold),
            color: opts.header ? 'FFFFFF' : '0F172A',
          }),
        ],
      }),
    ],
  })
}

function table(headers, rows) {
  const widths = headers.map(() => Math.floor(9000 / headers.length))
  return new Table({
    width: { size: 9000, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: headers.map((h, i) => cell(h, { header: true, width: widths[i] })),
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: r.map((c, i) => cell(c, { width: widths[i] })),
          }),
      ),
    ],
  })
}

const numbering = {
  config: [
    {
      reference: 'bullets',
      levels: [
        {
          level: 0,
          format: LevelFormat.BULLET,
          text: '•',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
    {
      reference: 'steps',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
    {
      reference: 'steps-mudur',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
    {
      reference: 'steps-bby1',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
    {
      reference: 'steps-bby2',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
    {
      reference: 'steps-bb',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 420, hanging: 240 } } },
        },
      ],
    },
  ],
}

function kapak(baslik, alt) {
  return [
    new Paragraph({ spacing: { after: 80 }, children: [] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: 'Adapazarı Belediyesi',
          font: 'Calibri',
          size: 28,
          color: '475569',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: 'INTRADA — Personel Performans Değerlendirme',
          font: 'Calibri',
          size: 24,
          color: '64748B',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [new TextRun({ text: baslik, font: 'Calibri', bold: true, size: 40 })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [new TextRun({ text: alt, font: 'Calibri', size: 22, color: '475569' })],
    }),
    p(`Hazırlanma tarihi: ${new Date().toLocaleDateString('tr-TR')}`, {
      run: { size: 18, color: '64748B' },
    }),
    note(
      'Ekran görüntüleri hayalet (örnek) profillerle alınmıştır. Alt yazılarda rol adı kullanılır; görsellerdeki gerçek isimler kılavuz metninde vurgulanmaz.',
    ),
  ]
}

async function yazRoller() {
  const children = [
    ...kapak(
      'Kullanım Kılavuzu',
      'Çalışan / Şef · 1. Amir · 2. Amir (Başkan Yardımcısı ve Belediye Başkanı dahil)',
    ),

    h1('1. Genel bakış'),
    p(
      'Personel performans değerlendirmesi Intrada üzerinden yürütülür. Açık bir değerlendirme döneminde 1. amir puan verir ve (çoğu durumda) 2. amire gönderir; 2. amir puanları gözden geçirir, gerekirse iade eder veya onaylar. Nihai not, 1. ve 2. amir toplamlarının ortalamasının yönetmelikteki gibi tam sayıya yuvarlanmasıyla oluşur.',
    ),
    p('Puan bantları:'),
    bullet('0–34 Çok Yetersiz'),
    bullet('35–59 Yetersiz'),
    bullet('60–74 Orta'),
    bullet('75–89 İyi'),
    bullet('90–100 Çok İyi'),
    note(
      'Ortalama ≤59 olduğunda Ek-2 (Performans Değerlendirme Sonuçları Formu) alanlarının doldurulması zorunludur; onay tamamlanamaz.',
    ),

    h1('2. Çalışan ve şef (değerlendirilen personel)'),
    p(
      'Şef ile memur aynı seviyede değerlendirilen taraftır; fark yalnızca formdaki kriter setindedir (şef formu / memur formu). Değerlendirilen personel, başkalarının formunu doldurmaz.',
    ),

    h2('2.1 Ne yapabilir / ne göremez?'),
    bullet(
      'Menüden Performans → Değerlendirme yoluna giderse amir yetkisi yoksa “Değerlendirme yapamazsınız.” uyarısını görür.',
    ),
    bullet(
      'Kendi performans sonucuna personel kartından (Personel detay) “Performans Bilgileri” sekmesinden ulaşır.',
    ),
    bullet(
      'Bu sekmede tamamlanmış dönemler için yalnızca dönem (yıl) ve not ortalaması listelenir. Kriter kriter yıldız puanları veya amir isimleri burada gösterilmez.',
    ),
    bullet(
      'Değerlendirme henüz tamamlanmamışsa “Tamamlanmış performans değerlendirmesi bulunmuyor.” metni görünür.',
    ),

    h2('2.2 Önerilen kullanım sırası'),
    num('Intrada’ya giriş yapın.', 'steps'),
    num('Kendi personel kaydınızı açın.', 'steps'),
    num('“Performans Bilgileri” sekmesine geçin.', 'steps'),
    num('İlgili yılın not ortalamasını kontrol edin.', 'steps'),
    ...ekran(
      '12-calisan-performans-bilgileri.png',
      'Şekil — Çalışan / şef: Personel kartı → Performans Bilgileri (yalnızca dönem ve ortalama)',
    ),

    h1('3. 1. amir — müdür'),
    p(
      'Müdür, kendi müdürlüğündeki değerlendirilebilir personel (memur, şef ve gerektiğinde müdürlük yöneticisi satırları) için 1. amirdir. Liste, görev müdürlüğüne göre oluşur.',
    ),

    h2('3.1 Ekrana giriş ve liste'),
    num('Performans → Değerlendirme (açık dönem otomatik açılır).', 'steps-mudur'),
    num('Müdürlük kartından kendi müdürlüğünü seçin; personel listesi gelir.', 'steps-mudur'),
    num(
      'Durumlar: “1. amir bekleniyor”, “1. amire iade”, “2. amir bekleniyor”, “2. amir onayladı / Tamamlandı”.',
      'steps-mudur',
    ),
    num(
      'İade edilen satırlar listede turuncu/amber arka planla vurgulanır; yeniden 2. amire gönderilene kadar bu vurgu kalır.',
      'steps-mudur',
    ),
    num(
      'Tamamlanan satırlar yeşilimsi arka planla görünür. Ek-5 önizleme simgesiyle form özeti açılabilir.',
      'steps-mudur',
    ),
    ...ekran('05-mudur-landing.png', 'Şekil — Müdür (1. amir): Değerlendirme giriş / müdürlük kartı'),
    ...ekran(
      '06-mudur-personel-listesi.png',
      'Şekil — Müdür (1. amir): Müdürlük personel listesi ve durumlar',
    ),
    ...ekran(
      '15-mudurluk-klavuz-indir.png',
      'Şekil — Müdürlük ekranı: Geri’nin solunda lacivert «Klavuz İndir» (rol kullanım kılavuzu Word)',
    ),

    h2('3.2 Formda puanlama'),
    bullet('Her kritere 1–5 yıldız verilir; tüm kriterler doldurulmadan gönderme düğmeleri pasif kalır.'),
    bullet(
      '“Hızlı puanlama” bant düğmeleri (Çok Yetersiz… Çok İyi) seçilen aralıkta rastgele bir toplamı kriterlere dağıtır; onay modalından Kaydet seçenekleriyle işleme devam edilir.',
    ),
    bullet(
      'Modalda toplam puanı elle yazabilirsiniz (ör. 93). Aralık dışına kaydetmeye çalışırsanız “Lütfen ilgili puan aralığında bir değer giriniz.” uyarısı çıkar.',
    ),
    bullet('Ekranın altında anlık toplam puan ve bant etiketi görünür.'),
    ...ekran(
      '17-hizli-puan-elle-93.png',
      'Şekil — Hızlı puanlama: aralık içinde elle toplam (ör. 93)',
    ),
    ...ekran(
      '16-hizli-puan-aralik-uyari.png',
      'Şekil — Hızlı puanlama: aralık dışı kayıtta uyarı penceresi',
    ),

    h2('3.3 Düğmeler (1. amir)'),
    table(
      ['Düğme', 'Ne işe yarar?'],
      [
        [
          'Kaydet>Kapat',
          'Puanları kaydeder ama 2. amire göndermez. Listeye döner. Taslak / ara kayıt içindir. Durum “1. amir bekleniyor” veya “iade” olarak kalır.',
        ],
        [
          'Kaydet>2. Amire Gönder',
          'Tüm kriterler doluysa puanları kaydeder, durumu “2. amir bekleniyor” yapar ve 2. amire iletir. Listede sıradaki bekleyen personel varsa onu açar; yoksa listeye döner. Müdürlükteki tüm 1. amir işi bittiyse 2. amire SMS bildirimi sorulabilir.',
        ],
        [
          'Kaydet>Devam Et',
          'İşlev olarak “Kaydet>2. Amire Gönder” ile aynı kaydet-gönder akışıdır; sıradaki personele geçmeye odaklanır. Son kayıtta yine SMS sorusu çıkabilir.',
        ],
        [
          'Kaydet ve tamamla',
          'Yalnızca tek amirli kayıtlarda görünür (2. amir yok). Kaydettiğinde değerlendirme tamamlanır; ortalama 1. amir toplamına eşittir.',
        ],
        ['Çıkış / Geri', 'Kaydetmeden listeye veya önceki ekrana döner.'],
      ],
    ),

    h2('3.4 Önerilen sıra (müdür)'),
    num('Listeden “1. amir bekleniyor” veya “1. amire iade” olan personeli açın.', 'steps-mudur'),
    num('İade ise üstteki sarı kutudaki iade notunu okuyun; puanları gözden geçirin.', 'steps-mudur'),
    num('Kriterleri doldurun (veya hızlı puanlama kullanın).', 'steps-mudur'),
    num('İşiniz bitsin ama ara veriyorsanız Kaydet>Kapat; bitirdiyseniz Kaydet>Devam Et / Kaydet>2. Amire Gönder.', 'steps-mudur'),
    num(
      'Müdürlükteki son personelde çıkan “2. Amire Mesaj Gönderilsin mi?” penceresinde metni okuyup Evet, gönder veya Hayır seçin.',
      'steps-mudur',
    ),

    h2('3.5 İadeyi nasıl fark ederim?'),
    bullet('Personel listesinde satır amber/turuncu arka planlıdır; durum “1. amire iade”dır.'),
    bullet('Form açıldığında üstte “İade notu: …” uyarısı görünür.'),
    bullet('Düzenleyip yeniden Kaydet>2. Amire Gönder / Kaydet>Devam Et ile tekrar 2. amire iletirsiniz.'),

    h1('4. 1. amir — başkan yardımcısı (BBY)'),
    p(
      'Başkan yardımcısı, organizasyonda kendisine bağlı müdürleri 1. amir olarak değerlendirir. Ayrıca bağlı müdürlüklerdeki personel için 2. amir olabilir (bkz. bölüm 5).',
    ),

    h2('4.1 1. amir olarak BBY ne yapar?'),
    num('Değerlendirme ekranında bağlı müdür listesi üst bölümde yer alır.', 'steps-bby1'),
    num('Müdür satırını açıp 1. amir formuyla puanlayın.', 'steps-bby1'),
    num(
      'Kaydet>Kapat: taslak kaydet, listeye dön. Kaydet>Devam Et / Kaydet>2. Amire Gönder: kaydı 2. amire (genelde Belediye Başkanı) ilet ve sıradaki müdüre geç.',
      'steps-bby1',
    ),
    num(
      'Bağlı müdürlerin 1. amir değerlendirmesi bitince 2. amire (başkan) SMS bildirimi teklif edilebilir; metin “X için değerlendirmesi … tarafından tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir” kalıbındadır.',
      'steps-bby1',
    ),
    num(
      'Personel (memur/şef) değerlendirmeleri için altındaki müdürlük listesinden ilgili müdürlüğe girilir; burada BBY çoğu zaman 2. amir rolündedir.',
      'steps-bby1',
    ),
    ...ekran('01-bby-1amir-landing.png', 'Şekil — Başkan yardımcısı (1. amir): Değerlendirme giriş ekranı'),
    ...ekran(
      '02-bby-1amir-mudur-listesi.png',
      'Şekil — Başkan yardımcısı (1. amir): Bağlı müdür listesi',
    ),
    ...ekran(
      '03-bby-1amir-form-ust.png',
      'Şekil — Başkan yardımcısı (1. amir): Form üst bilgisi ve kriterler',
    ),
    ...ekran(
      '04-bby-1amir-form-dugmeler.png',
      'Şekil — Başkan yardımcısı (1. amir): Kaydet>Kapat / Kaydet>Devam Et / Kaydet>2. Amire Gönder',
    ),

    h2('4.2 BBY — 1. amir düğmeleri (özet)'),
    table(
      ['Düğme', 'Anlamı'],
      [
        ['Kaydet>Kapat', 'Kaydet, 2. amire gönderme, listeye dön.'],
        ['Kaydet>2. Amire Gönder', 'Kaydet + 2. amire ilet; varsa sıradaki kayda geç.'],
        ['Kaydet>Devam Et', 'Aynı gönderim akışı; sıradakine devam vurgusu.'],
        ['Çıkış', 'Kaydetmeden çık.'],
      ],
    ),

    h1('5. 2. amir — başkan yardımcısı'),
    p(
      'BBY, müdürlüğün personel değerlendirmelerinde 2. amir olduğunda 1. amir (müdür) puanları formda sol sütunda salt okunur gelir; sağ sütunda 2. amir puanları düzenlenir. Başlangıçta sağ sütun 1. amir puanlarıyla doldurulmuş gelir; değiştirebilirsiniz. 1. amirden farklı verdiğiniz kriter satırı hafif vurgulanır.',
    ),

    h2('5.1 Ortalama nasıl oluşur?'),
    p(
      '2. amir onayladığında sistem 1. amir toplamı ile 2. amir toplamının aritmetik ortalamasını alır ve tam sayıya yuvarlar. Bu değer nihai not ortalamasıdır. Bant (İyi, Orta vb.) bu ortalamaya göre belirlenir.',
    ),

    h2('5.2 Düğmeler (2. amir)'),
    table(
      ['Düğme / alan', 'Ne işe yarar?'],
      [
        [
          'Kaydet>Kapat',
          '2. amir puanlarını kaydeder ama onaylamaz. Durum “2. amir bekleniyor” kalır; daha sonra devam edilebilir.',
        ],
        [
          'Onayla>Devam Et',
          'Tüm kriterler doluysa 2. amir puanlarını kaydeder, ortalamayı hesaplar, durumu onaylı/tamamlandı yapar ve sıradaki 2. amir bekleyen kayda geçer.',
        ],
        [
          '1. Amire İade Et',
          'Kaydı 1. amire geri gönderir. İsteğe bağlı iade notu yazılabilir. 1. amir listesinde amber vurgu ve iade notu görür.',
        ],
        ['İade notu kutusu', 'İade edilirken 1. amire görünen kısa açıklama (opsiyonel).'],
        ['Çıkış', 'Kaydetmeden / onaylamadan çıkış.'],
      ],
    ),
    note(
      'Ortalama ≤59 ise onay öncesi Ek-2 alanları (güçlü yönler, geliştirilmesi gerekenler, eğitim ihtiyacı vb.) zorunludur.',
    ),

    h2('5.3 Önerilen sıra (BBY 2. amir)'),
    num('Listeden durumu “2. amir bekleniyor” olan personeli açın.', 'steps-bby2'),
    num('Sol sütundaki 1. amir puanlarını inceleyin; sağ sütunu gerektiği gibi güncelleyin.', 'steps-bby2'),
    num('Uygunsa Onayla>Devam Et; düzeltme için 1. Amire İade Et; ara kayıt için Kaydet>Kapat.', 'steps-bby2'),
    note(
      '2. amir form düzeni (çift sütun, onay / iade düğmeleri) Belediye Başkanı 2. amir ekranlarıyla aynıdır; aşağıdaki başkan görsellerine bakın.',
    ),

    h1('6. Belediye başkanı'),

    h2('6.1 1. amir olarak'),
    bullet(
      'Doğrudan başkana bağlı değerlendirilecek personel / tek amirli kayıtlar varsa 1. amir formuyla puanlar.',
    ),
    bullet(
      'Tek amirli kayıtta “Kaydet ve tamamla” ile süreç biter (2. amir yoktur).',
    ),
    bullet(
      'İki amirli yapıda Kaydet>2. Amire Gönder / Kaydet>Devam Et ile 2. amire iletir.',
    ),
    bullet('Kaydet>Kapat ile taslak bırakabilir.'),

    h2('6.2 2. amir olarak'),
    bullet(
      'Başkan yardımcılarının 1. amir olarak tamamladığı müdür değerlendirmelerinde 2. amir olur.',
    ),
    bullet(
      'Formda 1. amir puanları hazır (sol sütun); kendi puanlarını sağdan verir / onaylar.',
    ),
    bullet('Onayla>Devam Et, Kaydet>Kapat ve 1. Amire İade Et düğmeleri BBY 2. amir ile aynıdır.'),
    bullet('Ortalama yine (1. amir + 2. amir) / 2 yuvarlamasıdır.'),

    h2('6.3 Özet sıra'),
    num('Değerlendirme ekranında başkan görünümündeki listeleri açın.', 'steps-bb'),
    num('1. amir işlerinde puanlayıp gönderin veya tek amirde tamamlayın.', 'steps-bb'),
    num('2. amir işlerinde hazır gelen puanları gözden geçirip onaylayın veya iade edin.', 'steps-bb'),
    ...ekran('07-bb-landing.png', 'Şekil — Belediye Başkanı: Değerlendirme giriş ekranı'),
    ...ekran('08-bb-liste.png', 'Şekil — Belediye Başkanı: Değerlendirme listesi'),
    ...ekran(
      '09-bb-2amir-form-ust.png',
      'Şekil — Belediye Başkanı (2. amir): Form üst bilgisi',
    ),
    ...ekran(
      '10-bb-2amir-cift-sutun.png',
      'Şekil — Belediye Başkanı (2. amir): 1. amir (sol) / 2. amir (sağ) çift sütun',
    ),
    ...ekran(
      '11-bb-2amir-dugmeler.png',
      'Şekil — Belediye Başkanı (2. amir): Kaydet>Kapat, Onayla>Devam Et, 1. Amire İade Et',
    ),

    h1('7. SMS bildirimleri (numara yazılmaz)'),
    p('Sistem iki ana bildirim üretir. Alıcı, ilgili kişinin Intrada’daki telefonundan çözülür.'),

    h2('7.1 2. amire bildirim SMS’i'),
    bullet('Ne zaman: Bir müdürlükte (veya BBY’nin bağlı müdür sırasının sonunda) 1. amir işi tamamlanıp 2. amire gidecek kayıt kalmadığında, 1. amire “2. Amire Mesaj Gönderilsin mi?” sorulur; Evet derse gider.'),
    bullet('Kime: O kapsamdaki 2. amir (müdür senaryosunda başkan yardımcısı / BBY senaryosunda başkan).'),
    bullet(
      'Müdür senaryosu metin kalıbı: “Sayın {2. amir adı}, {yıl} yılı personel performans değerlendirmesi kapsamında {Müdürlük} değerlendirmesi tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir. Değerlendirme yapmak için intrada.adapazari.bel.tr adresine giriş yapabilirsiniz. Bilgilerinize.”',
    ),
    bullet(
      'BBY senaryosu metin kalıbı: “Sayın {2. amir adı}, {yıl} yılı personel performans değerlendirmesi kapsamında {değerlendirilen ad} için değerlendirmesi {1. amir adı} tarafından tamamlanmış olup tarafınızca değerlendirme yapılması beklenmektedir. …” (aynı giriş cümlesi).',
    ),
    bullet('Hayır seçilirse SMS gitmez; değerlendirme kaydı zaten 2. amire iletilmiş durumdadır.'),

    h2('7.2 İKEM müdürüne tamamlanma SMS’i'),
    bullet(
      'Ne zaman (müdürlük): Bir müdürlüğün tüm değerlendirmeleri onaylanıp tamamlandığında otomatik denenir (tekrar gönderilmez).',
    ),
    bullet(
      'Ne zaman (tek amir): Tek amirli bir kayıt tamamlandığında ayrıca İKEM’e bildirim denenir.',
    ),
    bullet('Kime: İKEM (İnsan Kaynakları ve Eğitim Müdürlüğü) müdürü.'),
    bullet(
      'Varsayılan metin kalıbı: “Sayın {ad soyad}, {hedef} değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.” — {hedef} müdürlük adı veya tek amirde personel adıdır.',
    ),

    h1('8. Sık sorulanlar'),
    bullet(
      '“Kaydet>2. Amire Gönder” ile “Kaydet>Devam Et” farkı nedir? İkisi de kaydı 2. amire iletir; Devam Et vurgusu sıradaki personele geçmektir. Son kayıtta ikisi de SMS sorusunu tetikleyebilir.',
    ),
    bullet(
      '2. amir puanları neden dolu geliyor? 1. amirin verdiği puanlar kopyalanarak başlangıç değeri yapılır; değiştirmek serbesttir.',
    ),
    bullet(
      'Yeniden değerlendirme: Tamamlanmış kayıt formunda “Yeniden değerlendirme için yönetici sıfırlama gerekir.” uyarısı çıkar. Sıfırlama İKEM / sistem yöneticisi yetkisindedir.',
    ),
  ]

  const doc = new Document({
    numbering,
    styles: {
      default: { document: { styles: [{ id: 'Normal', run: { font: 'Calibri', size: 22 } }] } },
    },
    sections: [{ properties: {}, children }],
  })
  const buf = await Packer.toBuffer(doc)
  const out = path.join(outDir, 'Performans_Kullanim_Kilavuzu_Roller.docx')
  fs.writeFileSync(out, buf)
  return out
}

async function yazIk() {
  const children = [
    ...kapak(
      'İKEM Kullanım Kılavuzu',
      'İnsan Kaynakları ve Eğitim Müdürlüğü — dönem, tanımlar, raporlama, sıfırlama, SMS',
    ),

    h1('1. Amaç'),
    p(
      'Bu kılavuz, personel performans değerlendirme sürecinin İKEM (İnsan Kaynakları ve Eğitim Müdürlüğü) tarafından yönetilen kısımlarını anlatır: dönem açma/kapama, kriter–SMS–imza tanımları, raporlama (Ek-2 / Ek-3), değerlendirme sıfırlama ve tamamlanma SMS’leri.',
    ),

    h1('2. Modül menüsü'),
    bullet('Performans → Değerlendirme: dönem listesi (yönetici) veya açık döneme giriş'),
    bullet('Performans → Raporlama: tamamlanan değerlendirmeler, Ek-2 / Ek-3'),
    bullet('Performans → Tanımlar: kriterler, SMS şablonu, amir imzaları'),
    bullet('Performans → Dönem (değerlendirme altındaki dönem işlemleri)'),

    h1('3. Dönem yönetimi'),
    h2('3.1 Dönem durumları'),
    table(
      ['Durum', 'Anlamı'],
      [
        ['Açık', 'Amirler değerlendirme yapabilir; toplu sıfırlama yapılabilir.'],
        ['Kapalı', 'Yeni puanlama/onay yapılmaz; yönetim işlemleri kısıtlıdır.'],
        ['Yayınlandı', 'Nihai yayın; tekil sıfırlama da kapanır.'],
      ],
    ),
    h2('3.2 Tipik sıra'),
    num('Yeni dönem ekleyin (yıl / etiket).', 'steps'),
    num('Dönemi Açın — sistem kadrolara göre değerlendirme kayıtlarını senkronlar.', 'steps'),
    num('Süreç boyunca ilerlemeyi müdürlük kartlarından izleyin.', 'steps'),
    num('Gerekirse tekil veya toplu sıfırlama yapın (aşağıda).', 'steps'),
    num('Süreç bitince dönemi kapatın / yayınlayın.', 'steps'),
    ...ekran(
      '14-ikem-donem-listesi.png',
      'Şekil — İKEM: Dönem listesi (aç / kapat / yönet)',
    ),

    h1('4. Değerlendirme panosu (yönetici görünümü)'),
    bullet('Tüm müdürlükler listelenir; personel sayıları ve tamamlanma yüzdeleri görünür.'),
    bullet('Müdürlük açılınca personel satırları, durumlar ve Ek-5 önizleme erişilir.'),
    bullet('İşlem geçmişi: kaydet, gönder, onay, iade adımlarının kronolojisi.'),
    bullet(
      'Yeşil satır: tamamlanmış. Amber satır: 2. amirden 1. amire iade edilmiş (yeniden gönderilince vurgu kalkar).',
    ),

    h1('5. Sıfırlama'),
    h2('5.1 Tekil sıfırlama'),
    bullet('Personel satırındaki Sıfırla işlemi ilgili kaydı başlangıç durumuna alır (puanlar temizlenir).'),
    bullet('Onay diyaloğunda personelin adı soyadı doğrulanır.'),
    bullet('Yayınlanmış dönemde tekil sıfırlama yapılamaz.'),

    h2('5.2 Toplu sıfırlama'),
    bullet('Yalnızca dönem Açık iken ve yönetici yetkisiyle.'),
    bullet('Müdürlük kutuları seçilir; “Tümü” belediye genelidir.'),
    bullet('Onay sonrası seçilen müdürlüklerdeki değerlendirmeler sıfırlanır; işlem geçmişine düşer.'),

    h1('6. Tanımlar'),
    h2('6.1 Kriterler'),
    p('Form tiplerine (memur, şef, yönetici) göre kriter başlık ve açıklamaları yönetilir.'),

    h2('6.2 SMS şablonu'),
    p(
      'Tanımlar → SMS Şablonu ekranında 2. amir bildirim metni düzenlenebilir. Değişken örnekleri: {ad_soyad}, {ad}, {yil}. Fiili 2. amir bildiriminde sistem ayrıca hazır metin üretebilir; şablon alanı kurumsal metin yönetimine hizmet eder.',
    ),

    h2('6.3 İmzalar'),
    p('Amirlerin Ek-5 vb. formlarda kullanılacak imza görselleri burada tanımlanır.'),

    h1('7. Raporlama'),
    bullet('Dönem seçilir; isteğe bağlı müdürlük filtresi uygulanır.'),
    bullet('Ek-3: tamamlanmış değerlendirmelerin düz listesi; Excel indirme.'),
    bullet('Ek-2: düşük performans (yetersiz / çok yetersiz) sonuç formları; PDF üretimi.'),
    bullet('Listelerde ortalama ve bant bilgisi yer alır.'),
    ...ekran(
      '13-ikem-raporlama.png',
      'Şekil — İKEM: Raporlama (Ek-2 / Ek-3, dönem ve müdürlük filtresi)',
    ),

    h1('8. İKEM’e giden SMS’ler'),
    p('Numara yazılmaz; alıcı İKEM müdürüdür.'),
    table(
      ['Şart', 'İçerik özeti'],
      [
        [
          'Bir müdürlüğün tüm değerlendirmeleri tamamlandığında (bir kez)',
          '“Sayın {ad soyad}, {Müdürlük}nün değerlendirmesi tamamlanmıştır. Değerlendirme Formuna ait Müdürlüğünüzce yapılacak işlemleri tamamlayabilirsiniz.”',
        ],
        [
          'Tek amirli bir kayıt tamamlandığında (bir kez)',
          'Aynı kalıp; {hedef} ilgili personel adıyla (“…’in değerlendirmesi tamamlanmıştır…”).',
        ],
      ],
    ),
    note(
      '2. amire giden “değerlendirme bekleniyor” SMS’i 1. amirin onay penceresinden tetiklenir; ayrıntı rol kılavuzundadır.',
    ),

    h1('9. Ortalama ve Ek-2 hatırlatması'),
    bullet('Nihai ortalama = yuvarla((1. amir toplamı + 2. amir toplamı) / 2).'),
    bullet('≤59 ise Ek-2 zorunlu; raporlamada bu kayıtlar Ek-2 bölümünde izlenir.'),

    h1('10. İletişim noktaları (süreç)'),
    bullet('Amirler değerlendirmeyi yapamazsa: organizasyon / amir eşlemesi ve dönem durumunu kontrol edin.'),
    bullet('SMS gitmediyse: İletişim Yönetimi SMS ayarları ve originator (ADPZRIBLD) tanımlarını kontrol edin.'),
    bullet('Yeniden değerlendirme talebi: ilgili kaydı sıfırlayın; amirlere bilgi verin.'),
  ]

  const doc = new Document({
    numbering,
    sections: [{ properties: {}, children }],
  })
  const buf = await Packer.toBuffer(doc)
  const out = path.join(outDir, 'Performans_Kilavuzu_IKEM.docx')
  fs.writeFileSync(out, buf)
  return out
}

fs.mkdirSync(outDir, { recursive: true })
const a = await yazRoller()
const b = await yazIk()
console.log('OK', a)
console.log('OK', b)
