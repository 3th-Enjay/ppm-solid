"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Calendar, CreditCard, DollarSign, Download, TrendingUp } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MotifLoadingState } from "@/components/brand/motifs"
import { RoleAnalyticsCard } from "@/components/skillup/role-analytics-card"
import { buildAdminRevenueTrend, buildFinanceCurrencyRevenue, buildFinanceStatusMix } from "@/lib/analytics/adapters"
import { roleAnalyticsRegistry } from "@/lib/analytics/registry"
import { useAuthStore } from "@/lib/store"
import type { Payment } from "@/lib/types"

export default function ReportsPage() {
  const { token } = useAuthStore()
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadReports = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/payments", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = res.ok ? await res.json() : { payments: [] }
        setPayments(data.payments || [])
      } catch (error) {
        console.error("Error loading reports:", error)
      } finally {
        setLoading(false)
      }
    }

    void loadReports()
  }, [token])

  const stats = useMemo(() => {
    const successful = payments.filter((p) => p.status === "completed" || p.status === "success")
    const totalRevenueNgn = successful
      .filter((p) => p.currency === "NGN")
      .reduce((sum, p) => sum + p.amount, 0)

    const now = new Date()
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthlyRevenueNgn = successful
      .filter((p) => p.currency === "NGN" && new Date(p.createdAt) >= thisMonth)
      .reduce((sum, p) => sum + p.amount, 0)

    return {
      totalRevenueNgn,
      monthlyRevenueNgn,
      totalTransactions: payments.length,
      successfulTransactions: successful.length,
    }
  }, [payments])

  const exportCsvReport = () => {
    const header = ["reference", "amount", "currency", "status", "payment_method", "created_at"]
    const rows = payments.map((p) => [
      p.reference,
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
    const a = document.createElement("a")
    a.href = url
    a.download = "skillup-financial-report.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const currencyRevenue = buildFinanceCurrencyRevenue(payments)
  const statusMix = buildFinanceStatusMix(payments)
  const revenueTrend = buildAdminRevenueTrend(payments)
  const [currencyMeta, statusMeta] = roleAnalyticsRegistry.finance
  const pieColors = ["#0A5C4A", "#613399", "#231651", "#DC2626", "#64748B"]

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Generating financial summary charts..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="space-y-4">
        <Link href="/finance">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
              Financial Reports
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Revenue and transaction analytics across all Paystack currency rails.
            </p>
          </div>
          <Button variant="cta" onClick={exportCsvReport} className="min-h-11 rounded-xl">
            <Download className="h-4 w-4" />
            Export CSV Ledger
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Verified (NGN)
            </CardTitle>
            <DollarSign className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent className="font-display text-2xl font-extrabold text-[#231651]">
            ₦{stats.totalRevenueNgn.toLocaleString("en-NG")}
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Monthly Revenue (NGN)
            </CardTitle>
            <Calendar className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent className="font-display text-2xl font-extrabold text-[#231651]">
            ₦{stats.monthlyRevenueNgn.toLocaleString("en-NG")}
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Transactions
            </CardTitle>
            <CreditCard className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent className="font-display text-2xl font-extrabold text-[#231651]">
            {stats.totalTransactions}
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Successful
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent className="font-display text-2xl font-extrabold text-[#0A5C4A]">
            {stats.successfulTransactions}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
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
                <Pie data={statusMix} dataKey="total" nameKey="status" outerRadius={95} label>
                  {statusMix.map((item, index) => (
                    <Cell key={item.status} fill={pieColors[index % pieColors.length]} />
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

      <RoleAnalyticsCard title="Monthly Revenue Trend" subtitle="Completed transactions over time">
        {revenueTrend.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={revenueTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Line type="monotone" dataKey="revenue" stroke="#613399" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No trend data.</div>
        )}
      </RoleAnalyticsCard>
    </div>
  )
}
