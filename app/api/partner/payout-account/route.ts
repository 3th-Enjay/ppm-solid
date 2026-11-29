import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { upsertPartnerPayoutAccount } from "@/lib/partner/payouts"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const payoutAccountSchema = z.object({
  bankName: z.string().trim().min(2, "Bank name is required").max(120),
  bankCode: z.string().trim().min(2, "Bank code is required").max(20),
  accountName: z.string().trim().min(2, "Account holder name is required").max(160),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10,12}$/, "Enter a valid 10-digit NUBAN account number"),
})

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
    const parsed = payoutAccountSchema.parse(body)
    const account = await upsertPartnerPayoutAccount({
      userId: user.id,
      ...parsed,
    })

    return NextResponse.json({ success: true, account }, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid bank account payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Save partner payout account error:", error)
    return NextResponse.json({ error: "Failed to save bank payout account" }, { status: 500 })
  }
}
