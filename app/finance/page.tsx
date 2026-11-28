"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  EyeOff,
  Filter,
  LockKeyhole,
  Search,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { DigitalGridMotif, MotifLoadingState } from "@/components/brand/motifs"
import { RoleAnalyticsCard } from "@/components/skillup/role-analytics-card"
import { buildFinanceCurrencyRevenue, buildFinanceStatusMix } from "@/lib/analytics/adapters"
import { roleAnalyticsRegistry } from "@/lib/analytics/registry"
import { useAuthStore } from "@/lib/store"
import type { Payment } from "@/lib/types"

export default function FinanceDashboard() {
  const { token } = useAuthStore()
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [currencyFilter, setCurrencyFilter] = useState<string>("all")

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [passwordSuccess, setPasswordSuccess] = useState("")

  useEffect(() => {
    const loadPayments = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/payments", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = res.ok ? await res.json() : { payments: [] }
        setPayments((data.payments || []) as Payment[])
      } catch (error) {
        console.error("Error loading payments:", error)
      } finally {
        setLoading(false)
      }
    }

    void loadPayments()
  }, [token])

  const stats = useMemo(() => {
    const successfulPayments = payments.filter((p) => p.status === "completed" || p.status === "success")
    const pendingPayments = payments.filter((p) => p.status === "pending" || p.status === "processing")
    const failedPayments = payments.filter((p) => p.status === "failed")

    const totalRevenueNGN = successfulPayments
      .filter((p) => p.currency === "NGN")
      .reduce((sum, p) => sum + p.amount, 0)
    const totalRevenueUSD = successfulPayments
      .filter((p) => p.currency === "USD")
      .reduce((sum, p) => sum + p.amount, 0)
    const totalRevenueGBP = successfulPayments
      .filter((p) => p.currency === "GBP")
      .reduce((sum, p) => sum + p.amount, 0)

    const uniqueStudents = new Set(payments.map((p) => p.userId)).size

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayRevenueNgn = successfulPayments
      .filter((p) => p.currency === "NGN" && new Date(p.createdAt) >= today)
      .reduce((sum, p) => sum + p.amount, 0)

    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    const monthlyRevenueNgn = successfulPayments
      .filter((p) => p.currency === "NGN" && new Date(p.createdAt) >= thisMonth)
      .reduce((sum, p) => sum + p.amount, 0)

    return {
      totalRevenueNGN,
      totalRevenueUSD,
      totalRevenueGBP,
      successfulTransactions: successfulPayments.length,
      pendingTransactions: pendingPayments.length,
      failedTransactions: failedPayments.length,
      totalStudents: uniqueStudents,
      todayRevenueNgn,
      monthlyRevenueNgn,
    }
  }, [payments])

  const filteredPayments = useMemo(() => {
    let filtered = [...payments]
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (p) => p.reference.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
      )
    }
    if (statusFilter !== "all") {
      filtered = filtered.filter((p) => {
        if (statusFilter === "success") return p.status === "completed" || p.status === "success"
        return p.status === statusFilter
      })
    }
    if (currencyFilter !== "all") {
      filtered = filtered.filter((p) => p.currency === currencyFilter)
    }
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return filtered
  }, [payments, searchQuery, statusFilter, currencyFilter])

  const handlePasswordUpdate = async () => {
    setPasswordError("")
    setPasswordSuccess("")
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match.")
      return
    }
    setPasswordLoading(true)
    try {
      const res = await fetch("/api/users/password", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to update password")
      }
      setPasswordSuccess("Password updated successfully.")
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
    } catch (err: any) {
      setPasswordError(err.message || "Failed to update password")
    } finally {
      setPasswordLoading(false)
    }
  }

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
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const formatAmount = (amount: number, currency: string) => {
    if (currency === "NGN") return `₦${amount.toLocaleString("en-NG")}`
    if (currency === "USD") return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    if (currency === "GBP") return `£${amount.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    return `${currency} ${amount.toLocaleString()}`
  }

  const currencyRevenue = buildFinanceCurrencyRevenue(payments)
  const statusMix = buildFinanceStatusMix(payments)
  const pieColors = ["#0A5C4A", "#613399", "#231651", "#DC2626", "#64748B"]
  const [currencyMeta, statusMeta] = roleAnalyticsRegistry.finance

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Syncing financial ledgers and verified Paystack receipts..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-skillup-hero p-6 text-white shadow-[var(--shadow-lifted)] sm:p-8">
        <DigitalGridMotif className="pointer-events-none absolute inset-0 h-full w-full text-[#D6FFF6] opacity-[0.09]" />
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <Badge variant="mint" className="text-xs font-bold uppercase tracking-wider">
              Finance &amp; Treasury Ledger
            </Badge>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
              Finance Dashboard
            </h1>
            <p className="max-w-2xl text-sm text-[#E8E3F5]/90">
              Monitor verified Paystack tuition revenue segregated by currency, track pending verifications, and export
              reconciliation statements.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="mint" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/finance/transactions">
                <CreditCard className="h-4 w-4" />
                All Transactions
              </Link>
            </Button>
            <Button variant="outline-dark" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/finance/reports">
                <BarChart3 className="h-4 w-4" />
                Financial Reports
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Currency-Segregated KPIs (Honest real totals, zero fake percentages) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Verified Revenue (NGN)
            </CardTitle>
            <DollarSign className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#231651]">
              ₦{stats.totalRevenueNGN.toLocaleString("en-NG")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Settled Nigerian Naira ledger</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              International Ledgers (USD / GBP)
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#231651]">
              ${stats.totalRevenueUSD.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              GBP Ledger: £{stats.totalRevenueGBP.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Successful Transactions
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#0A5C4A]">{stats.successfulTransactions}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.pendingTransactions} pending · {stats.failedTransactions} failed
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Paying Learners
            </CardTitle>
            <Users className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#231651]">{stats.totalStudents}</p>
            <p className="mt-1 text-xs text-muted-foreground">Unique learner accounts with transactions</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Today&apos;s NGN Revenue
            </CardTitle>
            <Calendar className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#231651]">
              ₦{stats.todayRevenueNgn.toLocaleString("en-NG")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Settled today</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              This Month (NGN)
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl font-extrabold text-[#0A5C4A]">
              ₦{stats.monthlyRevenueNgn.toLocaleString("en-NG")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">Current calendar month</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <RoleAnalyticsCard title={currencyMeta.title} subtitle={currencyMeta.subtitle}>
          {currencyRevenue.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currencyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="currency" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#231651" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No revenue data.</div>
          )}
        </RoleAnalyticsCard>
        <RoleAnalyticsCard title={statusMeta.title} subtitle={statusMeta.subtitle}>
          {statusMix.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusMix} dataKey="total" nameKey="status" outerRadius={90} label>
                  {statusMix.map((entry, index) => (
                    <Cell key={`cell-${entry.status}`} fill={pieColors[index % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No status data.</div>
          )}
        </RoleAnalyticsCard>
      </div>

      {/* Filters */}
      <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
        <CardHeader>
          <CardTitle className="font-display text-lg font-bold text-[#231651]">Transaction Filters</CardTitle>
          <CardDescription>Search by Paystack reference or filter by status and currency</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="relative">
              <Label htmlFor="finance-search" className="sr-only">
                Search by payment reference
              </Label>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="finance-search"
                placeholder="Search by reference..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <div>
              <Label htmlFor="finance-status-filter" className="sr-only">
                Filter by status
              </Label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id="finance-status-filter" className="h-11">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="success">Completed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="finance-currency-filter" className="sr-only">
                Filter by currency
              </Label>
              <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
                <SelectTrigger id="finance-currency-filter" className="h-11">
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

      {/* Recent Transactions Table */}
      <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="font-display text-lg font-bold text-[#231651]">Recent Transactions</CardTitle>
            <CardDescription>
              Showing {filteredPayments.length} of {payments.length} transactions
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/finance/transactions">View All</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {filteredPayments.length === 0 ? (
            <div className="py-10 text-center">
              <CreditCard className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No matching transactions found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="p-3 font-semibold">Reference</th>
                    <th className="p-3 font-semibold">Amount</th>
                    <th className="p-3 font-semibold">Currency</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold">Date</th>
                    <th className="p-3 font-semibold">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.slice(0, 15).map((payment) => (
                    <tr key={payment.id} className="border-b border-border/60 transition-colors hover:bg-[#F8FAFB]">
                      <td className="p-3">
                        <code className="rounded bg-[#E8E3F5]/60 px-2 py-1 font-mono text-xs text-[#231651]">
                          {payment.reference.slice(0, 18)}
                        </code>
                      </td>
                      <td className="p-3 font-display font-bold text-[#231651]">
                        {formatAmount(payment.amount, payment.currency)}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline">{payment.currency}</Badge>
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
                        <Button variant="outline" size="sm" asChild className="rounded-xl text-xs">
                          <Link href={`/finance/transactions/${payment.reference}`}>Inspect</Link>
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

      {/* Finance Account Security */}
      <div id="security" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-lg font-bold text-[#231651]">
              <LockKeyhole className="h-4 w-4 text-[#613399]" />
              Change Finance Password
            </CardTitle>
            <CardDescription>Keep your finance console credentials secure</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {passwordError && (
              <Alert variant="destructive">
                <AlertDescription>{passwordError}</AlertDescription>
              </Alert>
            )}
            {passwordSuccess && (
              <Alert>
                <AlertDescription>{passwordSuccess}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="finance-current-password">Current Password</Label>
              <div className="relative">
                <Input
                  id="finance-current-password"
                  type={showCurrentPassword ? "text" : "password"}
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground"
                  onClick={() => setShowCurrentPassword((prev) => !prev)}
                >
                  {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="finance-new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="finance-new-password"
                  type={showNewPassword ? "text" : "password"}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showNewPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="finance-confirm-password">Confirm New Password</Label>
              <div className="relative">
                <Input
                  id="finance-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button
              onClick={handlePasswordUpdate}
              variant="cta"
              className="min-h-11 w-full rounded-xl"
              disabled={passwordLoading}
            >
              {passwordLoading ? "Updating..." : "Update Password"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
