/**
 * Kılavuz ekran çekimi için kısa not:
 * Tarayıcıda hayalet ile manuel çekim yapılır; bu dosya deg29 durumunu ayarlar.
 */
import { readFileSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

const env = readFileSync('.env.local', 'utf8')
const get = (k) => (env.match(new RegExp('^' + k + '=(.+)$', 'm')) || [])[1]?.trim()?.replace(/^["']|["']$/g, '')
const sb = createClient(get('NEXT_PUBLIC_SUPABASE_URL'), get('SUPABASE_SERVICE_ROLE_KEY'))

const DEG_ID = 29
const mode = process.argv[2] || 'amir2'

if (mode === 'amir2') {
  const { data: puanlar } = await sb.from('performans_puan').select('id').eq('degerlendirme_id', DEG_ID)
  for (const p of puanlar ?? []) {
    await sb.from('performans_puan').update({ puan_amir1: 4, puan_amir2: 4 }).eq('id', p.id)
  }
  const { data, error } = await sb
    .from('performans_degerlendirme')
    .update({
      durum: 'amir1_gonderildi',
      puan_amir1: 80,
      puan_amir2: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', DEG_ID)
    .select('id,durum')
  console.log('amir2', data, error)
} else if (mode === 'amir1') {
  const { data, error } = await sb
    .from('performans_degerlendirme')
    .update({
      durum: 'beklemede_1',
      puan_amir1: null,
      puan_amir2: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', DEG_ID)
    .select('id,durum')
  console.log('amir1', data, error)
} else if (mode === 'revert') {
  await sb.from('performans_puan').update({ puan_amir1: null, puan_amir2: null }).eq('degerlendirme_id', DEG_ID)
  const { data, error } = await sb
    .from('performans_degerlendirme')
    .update({
      durum: 'beklemede_1',
      puan_amir1: null,
      puan_amir2: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', DEG_ID)
    .select('id,durum')
  console.log('revert', data, error)
}
