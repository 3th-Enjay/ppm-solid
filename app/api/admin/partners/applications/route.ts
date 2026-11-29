import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest, requireRole } from "@/lib/authorization"
import { listPartnerApplications } from "@/lib/partner/provisioning"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    try {
      requireRole(user, "admin")
    } catch {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const searchParams = request.nextUrl.searchParams
    const status = searchParams.get("status") || "all"
    const search = searchParams.get("search") || ""

    const data = await listPartnerApplications({ status, search })
    return NextResponse.json({ success: true, ...data })
  } catch (error) {
    console.error("List partner applications error:", error)
    return NextResponse.json({ error: "Failed to load partner applications" }, { status: 500 })
  }
}
