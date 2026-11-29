/**
 * Safe Payment-to-Commission Integration Hook
 * Invoked exclusively from verified server-side payment completion & refund paths.
 */

import { isPostgresBackend } from "@/lib/db"
import { getDB } from "@/lib/db"
import {
  processPartnerCommissionForPayment,
  processPartnerCommissionReversal,
} from "@/lib/partner/commission-engine"

export async function handlePaymentCompletedCommissionHook(params: {
  paymentId?: string
  reference?: string
}): Promise<void> {
  if (!isPostgresBackend()) return

  try {
    let paymentId = params.paymentId
    if (!paymentId && params.reference) {
      const db = getDB()
      const payment = await db.getPaymentByReference(params.reference)
      paymentId = payment?.id
    }
    if (!paymentId) return

    await processPartnerCommissionForPayment(paymentId)
  } catch (error) {
    console.error("Partner commission calculation hook error:", error)
  }
}

export async function handlePaymentRefundedCommissionHook(params: {
  paymentId?: string
  reference?: string
  refundAmountNgn?: number
  reason?: string
  actorId?: string | null
}): Promise<void> {
  if (!isPostgresBackend()) return

  try {
    let paymentId = params.paymentId
    if (!paymentId && params.reference) {
      const db = getDB()
      const payment = await db.getPaymentByReference(params.reference)
      paymentId = payment?.id
    }
    if (!paymentId) return

    await processPartnerCommissionReversal({
      paymentId,
      refundAmountNgn: params.refundAmountNgn,
      reason: params.reason,
      actorId: params.actorId,
    })
  } catch (error) {
    console.error("Partner commission reversal hook error:", error)
  }
}
