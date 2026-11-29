import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import { assertPartnerAdminMutationAccess, createOrToggleMarketingResource } from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const createResourceSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional(),
  category: z.enum([
    "flyer",
    "brochure",
    "social_graphic",
    "whatsapp_banner",
    "copy_script",
    "faq",
    "guidelines",
  ]),
  fileUrl: z.string().trim().url().optional().or(z.literal("")),
  copyText: z.string().trim().max(2000).optional(),
  isPublished: z.boolean().optional(),
})

const toggleResourceSchema = z.object({
  resourceId: z.string().min(1),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = createResourceSchema.parse(body)
    const resource = await createOrToggleMarketingResource({
      action: "create",
      ...parsed,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, resource }, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid resource payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Create partner marketing resource error:", error)
    return NextResponse.json({ error: "Failed to create marketing resource" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerAdminMutationAccess(user)

    const body = await request.json()
    const parsed = toggleResourceSchema.parse(body)
    const resource = await createOrToggleMarketingResource({
      action: "toggle",
      resourceId: parsed.resourceId,
      actorId: user!.id,
    })
    return NextResponse.json({ success: true, resource })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid toggle payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Toggle partner marketing resource error:", error)
    return NextResponse.json({ error: "Failed to toggle marketing resource" }, { status: 500 })
  }
}
