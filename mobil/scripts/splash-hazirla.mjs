import sharp from 'sharp'

const kaynak = '../public/branding/belediye-amblem.png'
const { data } = await sharp(kaynak).raw().toBuffer({ resolveWithObject: true })
const zemin = { r: data[0], g: data[1], b: data[2], alpha: 1 }

const KANVAS = 2732
const AMBLEM = 820

const amblem = await sharp(kaynak).resize(AMBLEM, AMBLEM, { fit: 'contain', background: zemin }).toBuffer()

for (const ad of ['splash.png', 'splash-dark.png']) {
  await sharp({ create: { width: KANVAS, height: KANVAS, channels: 4, background: zemin } })
    .composite([{ input: amblem, gravity: 'center' }])
    .png()
    .toFile(`assets/${ad}`)
}

console.log(`zemin rengi: #${[zemin.r, zemin.g, zemin.b].map(v => v.toString(16).padStart(2, '0')).join('')}`)
