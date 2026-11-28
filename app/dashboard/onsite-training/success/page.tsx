"use client"

import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, CheckCircle2, Loader2, RefreshCcw, SearchCheck, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { MotifLoadingState } from "@/components/brand/motifs"
import { trackOnboardingEvent } from "@/lib/onboarding-analytics"
import { formatCurrency, formatDate } from "@/lib/utils/format"

type OnsitePayment = {
  reference: string
  amount: number
  currency: string
  status: string
  invoiceNumber?: string
  transactionId?: string
  gatewayMessage?: string
  gatewayStatus?: string
  gatewayChannel?: string
  customerEmail?: string
  createdAt: string | Date
}

function DashboardOnsiteSuccessContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const reference = searchParams.get("reference")
  const trxref = searchParams.get("trxref")
  const paymentReference = reference || trxref
  const [payment, setPayment] = useState<OnsitePayment | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [gatewayMessage, setGatewayMessage] = useState("")

  const loadPayment = useCallback(
    async (isRefresh = false) => {
      if (!paymentReference) {
        router.push("/dashboard/onsite-training")
        return
      }

      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      try {
        const verifyRes = await fetch(`/api/payments/verify?reference=${encodeURIComponent(paymentReference)}`, {
          credentials: "include",
        })
        const verifyData = await verifyRes.json()
        setGatewayMessage(verifyData.paystackMessage || verifyData.message || "")

        const paymentRes = await fetch(
          `/api/payments?reference=${encodeURIComponent(paymentReference)}&includeDetails=true`,
          { credentials: "include" },
        )
        const paymentData = await paymentRes.json()
        const resolvedPayment = (paymentData.payments || [])[0] || null
        setPayment(resolvedPayment)

        if (resolvedPayment) {
          trackOnboardingEvent("onsite_payment_result_viewed", {
            role: "student",
            mode: "onsite",
            source: "dashboard_success",
            status: resolvedPayment.status,
            reference: resolvedPayment.reference,
          })
        }
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [paymentReference, router],
  )

  useEffect(() => {
    void loadPayment(false)
  }, [loadPayment])

  const paymentState = useMemo(() => {
    if (!payment) return "missing"
    if (payment.status === "completed" || payment.status === "success") return "success"
    if (payment.status === "manual_review") return "manual_review"
    if (payment.status === "pending" || payment.status === "processing") return "pending"
    return "failed"
  }, [payment])

  const stateCopy = useMemo(() => {
    if (paymentState === "success") {
      return {
        title: "Cohort Seat Confirmed",
        description:
          "Your Paystack tuition payment has been verified and your Enugu Centre cohort access is now active.",
        icon: <CheckCircle2 className="h-10 w-10 text-[#0A5C4A]" />,
        iconClass: "bg-[#D6FFF6]",
        badgeVariant: "mint" as const,
      }
    }

    if (paymentState === "manual_review") {
      return {
        title: "Payment Under Review",
        description:
          "We received your transaction, and our finance team is confirming the details. Keep your reference handy and check back shortly.",
        icon: <SearchCheck className="h-10 w-10 text-[#613399]" />,
        iconClass: "bg-[#E8E3F5]",
        badgeVariant: "lavender" as const,
      }
    }

    if (paymentState === "pending") {
      return {
        title: "Verifying Your Payment",
        description:
          "Your Paystack transaction is still syncing. Recheck status in a moment before retrying payment.",
        icon: <Loader2 className="h-10 w-10 animate-spin text-[#613399]" />,
        iconClass: "bg-[#E8E3F5]",
        badgeVariant: "lavender" as const,
      }
    }

    return {
      title: "Payment Not Completed",
      description:
        "We could not confirm this payment yet. Review the transaction receipt or return to Campus & Schedule.",
      icon: <XCircle className="h-10 w-10 text-destructive" />,
      iconClass: "bg-destructive/10",
      badgeVariant: "destructive" as const,
    }
  }, [paymentState])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <MotifLoadingState label="Verifying your Paystack transaction..." />
      </div>
    )
  }

  if (!payment) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <Card className="w-full max-w-lg rounded-3xl border-border">
          <CardContent className="space-y-4 p-8 text-center">
            <h1 className="font-display text-xl font-bold text-[#231651]">Payment Record Not Found</h1>
            <p className="text-sm text-muted-foreground">
              We could not locate that payment reference in your student account yet.
            </p>
            <Button asChild variant="cta">
              <Link href="/dashboard/onsite-training">Back to Campus &amp; Schedule</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4 md:p-8">
      <Card className="w-full max-w-2xl rounded-3xl border-border shadow-[var(--shadow-soft)]">
        <CardContent className="space-y-6 p-6 sm:p-10">
          <div className="text-center">
            <div className={`mx-auto mb-4 flex h-18 w-18 items-center justify-center rounded-2xl ${stateCopy.iconClass}`}>
              {stateCopy.icon}
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#231651] sm:text-3xl">{stateCopy.title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{stateCopy.description}</p>
          </div>

          {paymentState === "pending" || paymentState === "manual_review" ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-[#613399]/25 bg-[#E8E3F5]/45 p-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#613399]" />
                <span>
                  {paymentState === "pending"
                    ? "Verification can take a few seconds after Paystack redirects back. Recheck status before retrying."
                    : "Manual review confirms your transaction details with our finance team."}
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={() => void loadPayment(true)} disabled={refreshing}>
                {refreshing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Rechecking
                  </>
                ) : (
                  <>
                    <RefreshCcw className="h-3.5 w-3.5" />
                    Recheck Status
                  </>
                )}
              </Button>
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-[#F8FAFB] p-5 text-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display font-bold text-[#231651]">Payment Summary</span>
              <Badge variant={stateCopy.badgeVariant} className="capitalize">
                {payment.status.replace("_", " ")}
              </Badge>
            </div>
            <div className="space-y-2 text-xs sm:text-sm">
              <p>
                <span className="text-muted-foreground">Reference:</span>{" "}
                <span className="font-mono font-semibold text-foreground">{payment.reference}</span>
              </p>
              <p>
                <span className="text-muted-foreground">Amount:</span>{" "}
                <strong className="text-[#231651]">{formatCurrency(payment.amount, payment.currency as any)}</strong>
              </p>
              <p>
                <span className="text-muted-foreground">Invoice:</span> {payment.invoiceNumber || "Pending"}
              </p>
              <p>
                <span className="text-muted-foreground">Date:</span> {formatDate(payment.createdAt as any)}
              </p>
              <p>
                <span className="text-muted-foreground">Gateway Status:</span> {payment.gatewayStatus || "Verified"}
              </p>
              {gatewayMessage || payment.gatewayMessage ? (
                <p>
                  <span className="text-muted-foreground">Note:</span> {gatewayMessage || payment.gatewayMessage}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild variant="cta">
              <Link href="/dashboard">Return to Dashboard</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/dashboard/payments/${payment.reference}`}>View Full Receipt</Link>
            </Button>
            {paymentState !== "success" ? (
              <Button variant="outline" asChild className="sm:col-span-2">
                <Link href="/dashboard/onsite-training">Return to Campus &amp; Schedule</Link>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function DashboardOnsiteSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center p-6">
          <MotifLoadingState label="Loading payment confirmation..." />
        </div>
      }
    >
      <DashboardOnsiteSuccessContent />
    </Suspense>
  )
}
