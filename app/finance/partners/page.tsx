"use client"

import { useEffect, useState } from "react"
import { Building2, CheckCircle2, Coins, Download, Eye, ShieldAlert, Wallet } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MotifLoadingState } from "@/components/brand/motifs"
import { MetricCard } from "@/components/skillup/metric-card"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/lib/store"

function formatNgn(amount: number) {
  return `₦${Number(amount || 0).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export default function FinancePartnerLiabilityPage() {
  const { token } = useAuthStore()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/finance/partners", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Failed to load partner liability data")
        setData(json)
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [token, toast])

  if (loading && !data) {
    return <MotifLoadingState label="Loading partner commission liability..." />
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">Unable to load partner liability report.</CardContent>
      </Card>
    )
  }

  const { totals, byMonth, perPartner } = data

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">Partner Commission Liability</h2>
            <Badge variant="outline" className="gap-1 text-xs">
              <Eye className="h-3 w-3" />
              Read-Only Finance View (R1)
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Reconcile accrued referral commissions, 10% venue shares, refund reversals, and payable partner balances without exposing student PII.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a href="/api/admin/partners/export?type=liability">
              <Download className="mr-1.5 h-4 w-4" />
              Monthly Liability CSV
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/api/admin/partners/export?type=partners">
              <Download className="mr-1.5 h-4 w-4" />
              Partner Balances CSV
            </a>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Gross Accrued"
          value={formatNgn(totals.accruedNgn)}
          icon={Coins}
          helperText={`Referral: ${formatNgn(totals.referralEarnedNgn)} · Venue: ${formatNgn(totals.venueShareEarnedNgn)}`}
        />
        <MetricCard
          title="Available Payable Balance"
          value={formatNgn(totals.availableNgn)}
          icon={Wallet}
          toneClass="text-emerald-600"
          helperText={`In-flight requests: ${formatNgn(totals.withdrawalRequestedNgn)}`}
        />
        <MetricCard
          title="Total Paid Out"
          value={formatNgn(totals.paidOutNgn)}
          icon={CheckCircle2}
          helperText="Settled disbursements"
        />
        <MetricCard
          title="Total Reversed"
          value={formatNgn(totals.reversedNgn)}
          icon={ShieldAlert}
          toneClass="text-destructive"
          helperText={`Pending release: ${formatNgn(totals.pendingNgn)}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly Commission Liability Summary</CardTitle>
          <CardDescription>Referral vs. 10% Venue Share obligations, refund offsets, and remaining payable liability per month.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-3">Month</th>
                <th className="py-2 pr-3">Referral</th>
                <th className="py-2 pr-3">Venue Share</th>
                <th className="py-2 pr-3">Reversed</th>
                <th className="py-2 pr-3">Net Liability</th>
                <th className="py-2 pr-3">Paid Out</th>
                <th className="py-2 text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {(byMonth || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-muted-foreground">
                    No monthly commission ledger entries recorded yet.
                  </td>
                </tr>
              ) : (
                byMonth.map((m: any) => (
                  <tr key={m.month} className="border-b last:border-0">
                    <td className="py-2.5 pr-3 font-medium">{m.month}</td>
                    <td className="py-2.5 pr-3">{formatNgn(m.referralEarnedNgn)}</td>
                    <td className="py-2.5 pr-3">{formatNgn(m.venueShareEarnedNgn)}</td>
                    <td className="py-2.5 pr-3 text-destructive">-{formatNgn(m.reversedNgn)}</td>
                    <td className="py-2.5 pr-3 font-medium">{formatNgn(m.netLiabilityNgn)}</td>
                    <td className="py-2.5 pr-3">{formatNgn(m.paidOutNgn)}</td>
                    <td className="py-2.5 text-right font-semibold">{formatNgn(m.outstandingLiabilityNgn)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" />
            Per-Partner Wallet Liability Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-3">Partner</th>
                <th className="py-2 pr-3">Models</th>
                <th className="py-2 pr-3">Pending</th>
                <th className="py-2 pr-3">Available</th>
                <th className="py-2 pr-3">Requested</th>
                <th className="py-2 pr-3">Paid Out</th>
                <th className="py-2 text-right">Reversed</th>
              </tr>
            </thead>
            <tbody>
              {(perPartner || []).length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-muted-foreground">
                    No active partners provisioned yet.
                  </td>
                </tr>
              ) : (
                perPartner.map((p: any) => (
                  <tr key={p.partnerId} className="border-b last:border-0">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium">{p.displayName}</div>
                      <div className="text-xs text-muted-foreground">{p.partnerCode} · {p.status}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {(p.approvedModels || []).map((m: string) => (
                          <Badge key={m} variant="secondary" className="text-[11px]">
                            {m}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">{formatNgn(p.pendingNgn)}</td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-700">{formatNgn(p.availableNgn)}</td>
                    <td className="py-2.5 pr-3">{formatNgn(p.withdrawalRequestedNgn)}</td>
                    <td className="py-2.5 pr-3">{formatNgn(p.paidOutNgn)}</td>
                    <td className="py-2.5 text-right text-destructive">-{formatNgn(p.reversedNgn)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  )
}
