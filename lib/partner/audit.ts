/**
 * Immutable Partner Audit Logging
 * Records security, approval, attribution override, rule change, reversal, and payout events.
 */

import { getDrizzleDb } from "@/db/client"
import { partnerAuditLogs } from "@/db/schema"

export type PartnerAuditLogInput = {
  actorId?: string | null
  actorRole: string
  partnerId?: string | null
  action: string
  entityType: string
  entityId: string
  beforeState?: Record<string, unknown> | null
  afterState?: Record<string, unknown> | null
  metadata?: Record<string, unknown>
}

type DbExecutor = Pick<ReturnType<typeof getDrizzleDb>, "insert">

export async function recordPartnerAuditLog(
  input: PartnerAuditLogInput,
  executor?: DbExecutor,
): Promise<void> {
  const db = executor ?? getDrizzleDb()
  await db.insert(partnerAuditLogs).values({
    actorId: input.actorId ?? null,
    actorRole: input.actorRole,
    partnerId: input.partnerId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeState: input.beforeState ?? null,
    afterState: input.afterState ?? null,
    metadata: input.metadata ?? {},
  })
}
