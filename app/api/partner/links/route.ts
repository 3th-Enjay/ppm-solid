import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { createPartnerCampaignLink, listPartnerLinksForUser } from "@/lib/partner/attribution"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const createCampaignLinkSchema = z.object({
  name: z.string().trim().min(2, "Campaign name must be at least 2 characters").max(80),
  utmCampaign: z
    .string()
    .trim()
    .min(2, "Campaign slug must be at least 2 characters")
    .max(50)
    .regex(/^[a-zA-Z0-9_-]+$/, "Campaign slug may contain only letters, numbers, hyphens, and underscores"),
  targetProgrammeId: z.string().trim().optional().nullable(),
  targetCourseId: z.string().trim().optional().nullable(),
})

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const data = await listPartnerLinksForUser(user.id)
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("List partner links error:", error)
    return NextResponse.json({ error: "Failed to load partner referral links" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    try {
      requireRole(user, "partner")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const validated = createCampaignLinkSchema.parse(body)

    const result = await createPartnerCampaignLink({
      userId: user.id,
      name: validated.name,
      utmCampaign: validated.utmCampaign,
      targetProgrammeId: validated.targetProgrammeId,
      targetCourseId: validated.targetCourseId,
    })

    return NextResponse.json({ success: true, ...result }, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid campaign payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Create partner campaign link error:", error)
    return NextResponse.json({ error: "Failed to create campaign referral link" }, { status: 500 })
  }
}
