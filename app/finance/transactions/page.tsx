"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Filter,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { MotifLoadingState } from "@/components/brand/motifs"
import { useAuthStore } from "@/lib/store"
import type { Payment } from "@/lib/types"
import { formatCurrency } from "@/lib/utils/format"

type EnrichedPayment = Payment & {
  courses?: Array<{ id: string; title: string }>
  user?: { id: string; name: string; email: string; role: string }
}

export default function FinanceTransactionsPage() {
  const { token } = useAuthStore()
  const [payments, setPayments] = useState<EnrichedPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [currencyFilter, setCurrencyFilter] = useState<string>("all")

  useEffect(() => {
    const loadPayments = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/payments?includeDetails=true", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = res.ok ? await res.json() : { payments: [] }
        setPayments((data.payments || []) as EnrichedPayment[])
      } catch (error) {
        console.error("Error loading payments:", error)
      } finally {
        setLoading(false)
      }
    }

    void loadPayments()
  }, [token])

  const filteredPayments = useMemo(() => {
    let filtered = [...payments]
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (p) =>
          p.reference.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q) ||
          p.userId.toLowerCase().includes(q) ||
          p.user?.name?.toLowerCase().includes(q) ||
          p.user?.email?.toLowerCase().includes(q) ||
          p.courses?.some((course) => course.title.toLowerCase().includes(q)),
      )
    }
    if (statusFilter !== "all") {
      filtered = filtered.filter((p) => {
        if (statusFilter === "completed") return p.status === "completed" || p.status === "success"
        return p.status === statusFilter
      })
    }
    if (currencyFilter !== "all") {
      filtered = filtered.filter((p) => p.currency === currencyFilter)
    }
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return filtered
  }, [payments, searchQuery, statusFilter, currencyFilter])

  const totals = useMemo(() => {
    const completed = payments.filter((p) => p.status === "completed" || p.status === "success")
    const pending = payments.filter((p) => p.status === "pending" || p.status === "processing")
    const failed = payments.filter((p) => p.status === "failed")
    const refunded = payments.filter((p) => p.status === "refunded")
    const totalRevenueNgn = completed
      .filter((p) => p.currency === "NGN")
      .reduce((sum, p) => sum + p.amount, 0)

    return {
      totalRevenueNgn,
      completed: completed.length,
      pending: pending.length,
      failed: failed.length,
      refunded: refunded.length,
    }
  }, [payments])

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
      case "success":
        return (
          <Badge variant="mint" className="gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Completed
          </Badge>
        )
      case "pending":
      case "processing":
        return (
          <Badge variant="lavender" className="gap-1">
            <Clock className="h-3 w-3" />
            Pending
          </Badge>
        )
      case "failed":
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            Failed
          </Badge>
        )
      case "refunded":
        return (
          <Badge variant="outline" className="gap-1">
            <RotateCcw className="h-3 w-3" />
            Refunded
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const exportCSV = () => {
    const header = ["reference", "payment_id", "user_id", "course_id", "amount", "currency", "status", "payment_method", "created_at"]
    const rows = filteredPayments.map((p) => [
      p.reference,
      p.id,
      p.userId,
      p.courseId,
      String(p.amount),
      p.currency,
      p.status,
      p.paymentMethod,
      new Date(p.createdAt).toISOString(),
    ])

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n")

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "skillup-transactions.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Loading full Paystack transactions ledger..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div>
        <Link href="/finance">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
            All Transactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review, filter, and export verified Paystack tuition records.
          </p>
        </div>
        <Button variant="cta" onClick={exportCSV} className="min-h-11 rounded-xl">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">NGN Revenue</p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#231651]">
              ₦{totals.totalRevenueNgn.toLocaleString("en-NG")}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">Completed</p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#0A5C4A]">{totals.completed}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">Pending</p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#613399]">{totals.pending}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">Failed</p>
            <p className="mt-1 font-display text-xl font-extrabold text-destructive">{totals.failed}</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground">Refunded</p>
            <p className="mt-1 font-display text-xl font-extrabold text-[#231651]">{totals.refunded}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
        <CardHeader>
          <CardTitle className="font-display text-base font-bold text-[#231651]">Filters</CardTitle>
          <CardDescription>Search by reference, customer, or course</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="relative">
              <Label htmlFor="tx-search" className="sr-only">
                Search transactions by reference or customer
              </Label>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="tx-search"
                placeholder="Search by reference or user..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <div>
              <Label htmlFor="tx-status" className="sr-only">
                Filter transactions by status
              </Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="tx-status" className="h-11">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="refunded">Refunded</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="tx-currency" className="sr-only">
                Filter transactions by currency
              </Label>
              <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
                <SelectTrigger id="tx-currency" className="h-11">
                  <SelectValue placeholder="Filter by currency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Currencies</SelectItem>
                  <SelectItem value="NGN">NGN</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => {
                setSearchQuery("")
                setStatusFilter("all")
                setCurrencyFilter("all")
              }}
            >
              <Filter className="h-4 w-4" />
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
        <CardHeader>
          <CardTitle className="font-display text-lg font-bold text-[#231651]">Transactions</CardTitle>
          <CardDescription>
            Showing {filteredPayments.length} of {payments.length} total transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredPayments.length === 0 ? (
            <div className="py-12 text-center">
              <CreditCard className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No transactions found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="p-3 font-semibold">Reference</th>
                    <th className="p-3 font-semibold">Customer</th>
                    <th className="p-3 font-semibold">Courses</th>
                    <th className="p-3 font-semibold">Amount</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold">Date</th>
                    <th className="p-3 font-semibold">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id} className="border-b border-border/60 transition-colors hover:bg-[#F8FAFB]">
                      <td className="p-3">
                        <code className="rounded bg-[#E8E3F5]/60 px-2 py-1 font-mono text-xs text-[#231651]">
                          {payment.reference}
                        </code>
                      </td>
                      <td className="p-3">
                        {payment.user ? (
                          <div>
                            <p className="font-semibold text-[#150C33]">{payment.user.name}</p>
                            <p className="text-xs text-muted-foreground">{payment.user.email}</p>
                          </div>
                        ) : (
                          <span className="font-mono text-xs">{payment.userId}</span>
                        )}
                      </td>
                      <td className="p-3 text-xs">
                        {payment.courses?.length ? payment.courses.map((c) => c.title).join(", ") : payment.courseId}
                      </td>
                      <td className="p-3 font-display font-bold text-[#231651]">
                        {formatCurrency(payment.amount, payment.currency)}
                      </td>
                      <td className="p-3">{getStatusBadge(payment.status)}</td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {new Date(payment.createdAt).toLocaleDateString("en-NG", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </td>
                      <td className="p-3">
                        <Button size="sm" variant="outline" asChild className="rounded-xl text-xs">
                          <Link href={`/finance/transactions/${payment.reference}`}>View Receipt</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
