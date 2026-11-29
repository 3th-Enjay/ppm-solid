import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import {
  assertPartnerAdminMutationAccess,
  createVersionedCommissionRule,
  saveAdminPartnerSettings,
  toggleCommissionRuleActive,
} from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"
import { partnerSystemSettingsSchema } from "@/lib/partner/settings"

const ruleMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    name: z.string().trim().min(3).max(160),
    ruleCategory: z.enum([
      "referral_bracket",
      "venue_share",
      "course_override",
      "programme_override",
      "partner_override",
      "group_quote_override",
    ]),
    ratePct: z.number().min(0).max(50),
    minMonthlyQualifyingStudents: z.number().int().min(1).nullable().optional(),
    maxMonthlyQualifyingStudents: z.number().int().min(1).nullable().optional(),
    priority: z.number().int().min(1).max(999).optional(),
    partnerId: z.string().min(1).nullable().optional(),
  }),
  z.object({
    action: z.literal("toggle"),
    ruleId: z.string().min(1),
    isActive: z.boolean(),
  }),
])

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = ruleMutationSchema.parse(body)
    const rule =
      parsed.action === "create"
        ? await createVersionedCommissionRule({ ...parsed, actorId: user!.id })
        : await toggleCommissionRuleActive({
            ruleId: parsed.ruleId,
            isActive: parsed.isActive,
            actorId: user!.id,
          })

    return NextResponse.json({ success: true, rule })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid rule payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Commission rule mutation error:", error)
    return NextResponse.json({ error: "Failed to update commission rule" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    if (body?.subAffiliateEnabled === true) {
      return NextResponse.json(
        { error: "Sub-affiliate / multi-level referrals remain permanently disabled (D11)." },
        { status: 400 },
      )
    }

    const parsed = partnerSystemSettingsSchema.partial().parse(body)
    const settings = await saveAdminPartnerSettings({
      nextSettings: parsed,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, settings })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid settings payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner settings update error:", error)
    return NextResponse.json({ error: "Failed to update partner settings" }, { status: 500 })
  }
}
