import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess, createOrReviewGroupQuote } from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const quoteSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    partnerId: z.string().min(1).nullable().optional(),
    organisationName: z.string().trim().min(2).max(200),
    programmeId: z.string().min(1),
    seatCount: z.number().int().min(20, "Group quotes require at least 20 learner seats"),
    originalUnitPriceNgn: z.number().positive(),
    discountAmountPerSeatNgn: z.number().min(0),
    validDays: z.number().int().min(1).max(365).optional(),
  }),
  z.object({
    action: z.enum(["approve", "revoke"]),
    quoteId: z.string().min(1),
  }),
])

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = quoteSchema.parse(body)
    const quote = await createOrReviewGroupQuote({
      ...parsed,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, quote })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid group quote payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Group quote action error:", error)
    return NextResponse.json({ error: "Failed to process group quote" }, { status: 500 })
  }
}
