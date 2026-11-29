import { type NextRequest, NextResponse } from "next/server"
import { getCurrentUserFromRequest } from "@/lib/authorization"
import {
  assertPartnerFinanceReadAccess,
  generateSanitizedPartnerCsv,
} from "@/lib/partner/admin"
import { PartnerWorkflowError } from "@/lib/partner/provisioning"

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUserFromRequest(request)
    assertPartnerFinanceReadAccess(user)

    const rawType = (request.nextUrl.searchParams.get("type") || "liability").toLowerCase()
    const exportType: "ledger" | "liability" | "partners" =
      rawType === "ledger" || rawType === "partners" ? rawType : "liability"

    const csv = await generateSanitizedPartnerCsv(exportType)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="skillup-partner-${exportType}.csv"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    if (error instanceof PartnerWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode })
    }
    console.error("Partner sanitized CSV export error:", error)
    return NextResponse.json({ error: "Failed to export partner CSV" }, { status: 500 })
  }
}
