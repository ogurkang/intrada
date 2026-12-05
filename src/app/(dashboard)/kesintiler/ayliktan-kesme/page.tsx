import { createClient } from '@/lib/supabase/server'
import { getAppAccess, isAdminLike } from '@/lib/app-access'
import { loadAuditLoglarGroupedByRefId } from '@/lib/audit-load'
import AyliktanKesmeListeClient, {
  type AyliktanKesmeListeKayit,
} from '@/components/kesintiler/AyliktanKesmeListeClient'
import { ayliktanKesmeGenelToplam, type AyliktanKesmeBordro } from '@/lib/ayliktan-kesme-hesap'
import { ayliktanKesmeBordroGoster } from '@/lib/ayliktan-kesme-yukle'
import { ikGorevPersonelleri } from '@/lib/ik-imza-personel'
import { ayliktanKesmeSil } from './actions'

export const dynamic = 'force-dynamic'

export default async function AyliktanKesmePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const access = user ? await getAppAccess(supabase, user.id) : { mode: 'full' as const }
  const canDelete = isAdminLike(access)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: kayitlarRaw } = await (supabase as any)
    .from('ayliktan_kesme_bordrolari')
    .select('id, sicil_no, ad_soyad, tckn, unvan, payda, toplam, yarim_zamanli, bordro')
    .order('created_at', { ascending: false })
    .limit(300)

  const kayitlar: AyliktanKesmeListeKayit[] = await Promise.all(
    ((kayitlarRaw ?? []) as Array<AyliktanKesmeListeKayit & { bordro?: AyliktanKesmeBordro }>).map(async k => {
      const bordro = k.bordro ? await ayliktanKesmeBordroGoster(supabase, k.bordro) : null
      return {
        id: k.id,
        sicil_no: k.sicil_no,
        ad_soyad: k.ad_soyad,
        tckn: k.tckn ?? null,
        unvan: k.unvan ?? '',
        payda: Number(k.payda),
        toplam: bordro ? ayliktanKesmeGenelToplam(bordro) : Number(k.toplam),
        yarim_zamanli: k.yarim_zamanli === true,
      }
    }),
  )

  const imzaPersonel = await ikGorevPersonelleri(supabase)
  const auditLoglarByRefId = await loadAuditLoglarGroupedByRefId(
    supabase,
    'ayliktan_kesme_bordrolari',
    kayitlar.map(k => String(k.id)),
  )

  return (
    <AyliktanKesmeListeClient
      kayitlar={kayitlar}
      auditLoglarByRefId={auditLoglarByRefId}
      canDelete={canDelete}
      onSil={canDelete ? ayliktanKesmeSil : undefined}
      imzaPersonel={imzaPersonel}
    />
  )
}