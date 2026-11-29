import { type NextRequest, NextResponse } from "next/server"
import { ZodError } from "zod"
import { canAccessOwnedResource, getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { getDB } from "@/lib/db"
import { handlePaymentRefundedCommissionHook } from "@/lib/payments/commission-hook"
import { paystackService } from "@/lib/paystack"
import { paymentRefundSchema } from "@/lib/validation"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actingUser = await getCurrentUserFromRequest(request)
    if (!actingUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = getDB() as any

    let payment = undefined
    if (typeof db.getPaymentById === "function") {
      payment = await db.getPaymentById(id)
    }
    if (!payment) {
      const allPayments = await db.getAllPayments()
      payment = allPayments.find((item: any) => item.id === id)
    }

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 })
    }

    const isPrivileged = actingUser.role === "admin" || actingUser.role === "finance"
    if (!isPrivileged && !canAccessOwnedResource(actingUser, payment.userId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ payment })
  } catch (error) {
    console.error("Get payment error:", error)
    return NextResponse.json({ error: "Failed to load payment" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actingUser = await getCurrentUserFromRequest(request)
    if (!actingUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
      requireRole(actingUser, ["admin", "finance"])
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const validated = paymentRefundSchema.parse(body)

    const db = getDB()
    const updated = await db.updatePayment(id, {
      ...validated,
      refundedAt: validated.status === "refunded" ? new Date() : undefined,
    })

    if (!updated) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 })
    }

    if (validated.status === "refunded") {
      await paystackService.processRefund({
        reference: updated.reference,
        amount: updated.amount,
        currency: updated.currency,
      })
      await handlePaymentRefundedCommissionHook({
        paymentId: updated.id,
        reference: updated.reference,
        reason: validated.refundReason || "Admin/Finance refund",
        actorId: actingUser.id,
      })
    }

    return NextResponse.json({ payment: updated })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Update payment error:", error)
    return NextResponse.json({ error: "Failed to update payment" }, { status: 500 })
  }
}
