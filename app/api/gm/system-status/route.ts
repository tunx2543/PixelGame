import { NextResponse } from 'next/server'
import firebaseConfig from '@/firebase-applet-config.json'
import { getGmEventsStorePersistenceMode } from '@/lib/server/gm-events-store'
import { getPatchNotesStorePersistenceMode } from '@/lib/server/patch-notes-store'
import { isPersistentPremiumSecretConfigured, resolveActorFromRequest } from '@/lib/server/premium-security'
import { getRedeemStorePersistenceMode } from '@/lib/server/redeem-codes-store'
import { getServerTopupDiagnostics } from '@/lib/server/topup-gateway'
import { getTopupStorePersistenceMode } from '@/lib/server/topup-store'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
}

export async function GET(req: Request) {
  const auth = await resolveActorFromRequest(req)
  if (!('actor' in auth)) {
    return NextResponse.json({ ok: false, message: auth.message }, { status: auth.status, headers: NO_STORE_HEADERS })
  }
  if (auth.actor.authMode !== 'firebase' || !auth.actor.emailVerified || !auth.actor.isGm) {
    return NextResponse.json(
      { ok: false, message: 'สงวนสิทธิ์เฉพาะ GM เท่านั้น' },
      { status: 403, headers: NO_STORE_HEADERS },
    )
  }

  const premiumTxSecretConfigured = isPersistentPremiumSecretConfigured()
  const persistence = {
    topupStore: getTopupStorePersistenceMode(),
    gmEventsStore: getGmEventsStorePersistenceMode(),
    redeemCodesStore: getRedeemStorePersistenceMode(),
    patchNotesStore: getPatchNotesStorePersistenceMode(),
  }

  const warnings: string[] = []
  if (!premiumTxSecretConfigured) {
    warnings.push('PREMIUM_TX_SECRET is not configured — using process-local ephemeral HMAC fallback key.')
  }

  return NextResponse.json(
    {
      ok: true,
      firebaseProjectId: firebaseConfig.projectId,
      firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
      runtime: {
        provider: 'ai-studio',
        isCloudflareWorkers: false,
        premiumTxSecretConfigured,
        persistence,
        warnings,
      },
      topup: getServerTopupDiagnostics(),
      serverTimeMs: Date.now(),
    },
    { headers: NO_STORE_HEADERS },
  )
}
