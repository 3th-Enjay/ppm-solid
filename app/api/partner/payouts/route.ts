import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import {
  getPartnerPayoutPortalData,
  submitPartnerWithdrawalRequest,
} from "@/lib/partner/payouts"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const withdrawalSchema = z.object({
  requestedAmountNgn: z.number().positive("Withdrawal amount must be positive"),
  partnerNote: z.string().trim().max(500).optional(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const data = await getPartnerPayoutPortalData(user.id)
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner payouts GET error:", error)
    return NextResponse.json({ error: "Failed to load payout portal" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const parsed = withdrawalSchema.parse(body)
    const payoutRequest = await submitPartnerWithdrawalRequest({
      userId: user.id,
      requestedAmountNgn: parsed.requestedAmountNgn,
      partnerNote: parsed.partnerNote,
    })

    return NextResponse.json({ success: true, request: payoutRequest }, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid withdrawal payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner withdrawal POST error:", error)
    return NextResponse.json({ error: "Failed to submit withdrawal request" }, { status: 500 })
  }
}
