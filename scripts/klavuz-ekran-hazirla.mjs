import { readFileSync } from 'fs'
import { createClient } from '@supabase/supabase-js'

const env = readFileSync('.env.local', 'utf8')
const get = (k) => (env.match(new RegExp('^' + k + '=(.+)$', 'm')) || [])[1]?.trim()?.replace(/^["']|["']$/g, '')
const sb = createClient(get('NEXT_PUBLIC_SUPABASE_URL'), get('SUPABASE_SERVICE_ROLE_KEY'))

const DEG_ID = 29 // Osman Gürkan Gürtemel — Hilmi 1.amir, Mutlu 2.amir

const mode = process.argv[2] || 'setup'
if (mode === 'setup') {
  const { data: puanlar } = await sb.from('performans_puan').select('id,kriter_id').eq('degerlendirme_id', DEG_ID)
  for (const p of puanlar ?? []) {
    await sb
      .from('performans_puan')
      .update({ puan_amir1: 4, puan_amir2: 4 })
      .eq('id', p.id)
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
    .select('id,durum,puan_amir1')
  console.log('setup ok', data, error)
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
  console.log('revert ok', data, error)
}
