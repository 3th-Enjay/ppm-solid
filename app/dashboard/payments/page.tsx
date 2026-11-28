"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, CreditCard, ReceiptText } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { MotifLoadingState } from "@/components/brand/motifs"
import { useAuthStore } from "@/lib/store"
import type { Payment } from "@/lib/types"
import { formatCurrency, formatDate } from "@/lib/utils/format"

type EnrichedPayment = Payment & {
  courses?: Array<{ id: string; title: string }>
}

function getPaymentBadgeVariant(status: string) {
  if (status === "completed" || status === "success") return "mint" as const
  if (status === "failed") return "destructive" as const
  return "lavender" as const
}

export default function PaymentsPage() {
  const { user, token } = useAuthStore()
  const [payments, setPayments] = useState<EnrichedPayment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const loadPayments = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/payments?userId=${user.id}&includeDetails=true`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = await res.json()
        setPayments((data.payments || []) as EnrichedPayment[])
      } catch (error) {
        console.error("Failed to load payments:", error)
        setPayments([])
      } finally {
        setLoading(false)
      }
    }
    void loadPayments()
  }, [user, token])

  const completedCount = useMemo(
    () => payments.filter((payment) => payment.status === "completed" || payment.status === "success").length,
    [payments],
  )
  const pendingCount = useMemo(
    () =>
      payments.filter(
        (payment) =>
          payment.status === "pending" || payment.status === "processing" || payment.status === "manual_review",
      ).length,
    [payments],
  )

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <Badge variant="lavender" className="text-xs font-bold uppercase tracking-wider">
            Billing &amp; Tuition
          </Badge>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
            Payment History
          </h1>
          <p className="text-sm text-muted-foreground">
            View Paystack receipts, installment confirmations, and downloadable transaction records.
          </p>
        </div>
        <Button variant="outline" asChild className="self-start rounded-xl sm:self-auto">
          <Link href="/courses">
            Browse Programmes
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <MotifLoadingState label="Loading your tuition & payment history..." />
        </div>
      ) : payments.length > 0 ? (
        <>
          <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Completed Payments
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[#0A5C4A]">{completedCount}</p>
                </div>
                <div className="h-8 w-px bg-border" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Pending / Review
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[#613399]">{pendingCount}</p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">
                Secured by Paystack
              </Badge>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {payments.map((payment) => {
              const purchasedCourseNames =
                payment.courses && payment.courses.length > 0
                  ? payment.courses.map((course) => course.title).join(", ")
                  : payment.courseId || "SkillUp Programme Tuition"

              return (
                <Card
                  key={payment.id}
                  className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)] transition-colors hover:border-[#613399]/40"
                >
                  <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 space-y-2">
                      <h2 className="truncate font-display text-base font-bold text-[#231651]">
                        {purchasedCourseNames}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatDate(payment.createdAt)}</span>
                        <span>&bull;</span>
                        <span className="truncate font-mono">{payment.reference}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getPaymentBadgeVariant(payment.status)} className="capitalize">
                          {payment.status.replace("_", " ")}
                        </Badge>
                        {payment.invoiceNumber ? (
                          <Badge variant="outline" className="font-mono text-[11px]">
                            {payment.invoiceNumber}
                          </Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <div className="font-display text-xl font-extrabold text-[#231651]">
                          {formatCurrency(payment.amount, payment.currency || "NGN")}
                        </div>
                        <p className="text-xs capitalize text-muted-foreground">
                          {payment.paymentMethod || "Paystack"}
                        </p>
                      </div>
                      <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
                        <Link href={`/dashboard/payments/${payment.reference}`}>
                          <ReceiptText className="h-3.5 w-3.5" />
                          View Receipt
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </>
      ) : (
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="flex flex-col items-center p-10 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E8E3F5] text-[#613399]">
              <CreditCard className="h-8 w-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#231651]">No Payment Records Yet</h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Your Paystack receipts and 60% / 40% installment statements will appear here once you enrol in a paid
              programme or course. Foundation courses (Basic AI 101 &amp; Basic Digital Literacy) are completely free.
            </p>
            <Button asChild variant="cta" className="mt-5 rounded-xl">
              <Link href="/courses">
                Explore Programmes
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
