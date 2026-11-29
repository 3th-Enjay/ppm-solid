import { type NextRequest, NextResponse } from "next/server"
import { z, ZodError } from "zod"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { getPartnerOnboardingData, submitPartnerKyc } from "@/lib/partner/dashboard"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

const submitKycSchema = z.object({
  documentType: z.string().trim().min(2, "Document type is required").max(60),
  documentNumber: z.string().trim().min(4, "Document number is required").max(60),
  documentStorageUrl: z.string().trim().url("Please provide a valid document link (URL)").max(500),
  legalOrOrgName: z.string().trim().min(2, "Legal or organisation name is required").max(160),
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

    const data = await getPartnerOnboardingData(user.id)
    return NextResponse.json({
      success: true,
      kycStatus: data.profile.kycStatus,
      submissions: data.kycSubmissions,
    })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner KYC fetch error:", error)
    return NextResponse.json({ error: "Failed to load KYC status" }, { status: 500 })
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
    const validated = submitKycSchema.parse(body)
    const submission = await submitPartnerKyc({
      userId: user.id,
      ...validated,
    })

    return NextResponse.json({ success: true, submission }, { status: 201 })
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || "Invalid KYC payload" }, { status: 400 })
    }
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner KYC submit error:", error)
    return NextResponse.json({ error: "Failed to submit KYC" }, { status: 500 })
  }
}
