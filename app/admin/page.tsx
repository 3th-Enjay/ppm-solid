"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CreditCard,
  Eye,
  EyeOff,
  History,
  LockKeyhole,
  ReceiptText,
  Settings,
  Tags,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react"
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { DigitalGridMotif, MotifLoadingState } from "@/components/brand/motifs"
import { RoleAnalyticsCard } from "@/components/skillup/role-analytics-card"
import { buildAdminRevenueTrend, buildRoleDistribution } from "@/lib/analytics/adapters"
import { roleAnalyticsRegistry } from "@/lib/analytics/registry"
import { useAuthStore } from "@/lib/store"
import type { AdminLog, Course, Enrollment, Payment, User } from "@/lib/types"
import { formatDate } from "@/lib/utils/format"

const QUICK_OPERATIONS = [
  {
    href: "/admin/campuses",
    title: "Campuses & Labs",
    description: "Manage Enugu Main Learning Centre labs, capacities & power.",
    icon: Building2,
  },
  {
    href: "/admin/cohorts",
    title: "Cohorts & Timetables",
    description: "Schedule fixed hybrid & virtual cohort sessions.",
    icon: Calendar,
  },
  {
    href: "/admin/payments/installments",
    title: "Tuition Installments",
    description: "Track 60%/40% plans and send Brevo reminders.",
    icon: ReceiptText,
  },
  {
    href: "/admin/courses",
    title: "Course Review",
    description: "Approve, publish, or inspect faculty curriculum.",
    icon: BookOpen,
  },
  {
    href: "/admin/categories",
    title: "Category Architecture",
    description: "Configure tech tracks and course taxonomy.",
    icon: Tags,
  },
  {
    href: "/admin/students",
    title: "Student Directory",
    description: "Monitor enrolments, BYOL & safeguarding status.",
    icon: Users,
  },
  {
    href: "/admin/analytics",
    title: "Platform Analytics",
    description: "Inspect growth, onboarding funnel & retention.",
    icon: BarChart3,
  },
  {
    href: "/admin/settings",
    title: "Academy Settings",
    description: "Configure academy details, emails & intro video.",
    icon: Settings,
  },
]

export default function AdminDashboardPage() {
  const { user, token } = useAuthStore()
  const [users, setUsers] = useState<User[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [logs, setLogs] = useState<AdminLog[]>([])
  const [loading, setLoading] = useState(true)
  const [logsLoading, setLogsLoading] = useState(false)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    role: "admin",
    password: "",
  })
  const [showCreatePassword, setShowCreatePassword] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState("")
  const [createSuccess, setCreateSuccess] = useState("")

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [passwordLoading, setPasswordLoading] = useState(false)
  const [passwordError, setPasswordError] = useState("")
  const [passwordSuccess, setPasswordSuccess] = useState("")

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {}
    if (token) h.Authorization = `Bearer ${token}`
    return h
  }, [token])

  const loadAdminData = useCallback(async () => {
    setLoading(true)
    try {
      const [usersRes, enrollmentsRes, paymentsRes, coursesRes] = await Promise.all([
        fetch("/api/users", { credentials: "include", headers: authHeaders }),
        fetch("/api/enrollments?all=true", { credentials: "include", headers: authHeaders }),
        fetch("/api/payments", { credentials: "include", headers: authHeaders }),
        fetch("/api/courses?includeDrafts=true", { credentials: "include", headers: authHeaders }),
      ])

      const usersData = usersRes.ok ? await usersRes.json() : { users: [] }
      const enrollmentsData = enrollmentsRes.ok ? await enrollmentsRes.json() : { enrollments: [] }
      const paymentsData = paymentsRes.ok ? await paymentsRes.json() : { payments: [] }
      const coursesData = coursesRes.ok ? await coursesRes.json() : { courses: [] }

      setUsers(usersData.users || [])
      setEnrollments(enrollmentsData.enrollments || [])
      setPayments(paymentsData.payments || [])
      setCourses(coursesData.courses || [])
    } catch (error) {
      console.error("Error loading admin data:", error)
    } finally {
      setLoading(false)
    }
  }, [authHeaders])

  const loadAdminLogs = useCallback(async () => {
    setLogsLoading(true)
    try {
      const res = await fetch("/api/admin/logs", {
        credentials: "include",
        headers: authHeaders,
      })
      const data = res.ok ? await res.json() : { logs: [] }
      setLogs(data.logs || [])
    } catch (error) {
      console.error("Error loading admin logs:", error)
    } finally {
      setLogsLoading(false)
    }
  }, [authHeaders])

  useEffect(() => {
    if (!user) return
    void loadAdminData()
    void loadAdminLogs()
  }, [user, loadAdminData, loadAdminLogs])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError("")
    setCreateSuccess("")
    setCreateLoading(true)
    try {
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify(createForm),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to create user")
      }
      setCreateSuccess(`Created ${createForm.role} account for ${createForm.email}`)
      setCreateForm({ name: "", email: "", role: "admin", password: "" })
      void loadAdminData()
      void loadAdminLogs()
    } catch (err: any) {
      setCreateError(err.message || "Failed to create user")
    } finally {
      setCreateLoading(false)
    }
  }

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
          ...authHeaders,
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

  const stats = useMemo(() => {
    const students = users.filter((u) => u.role === "student")
    const instructors = users.filter((u) => u.role === "instructor")
    const pendingPayments = payments.filter((p) => p.status === "pending")
    const verifiedPayments = payments.filter((p) => p.status === "completed" || p.status === "success")
    const publishedCourses = courses.filter((c) => c.published)
    const draftCourses = courses.filter((c) => !c.published)

    const verifiedRevenueByCurrency = verifiedPayments.reduce<Record<string, number>>((acc, p) => {
      const curr = p.currency || "NGN"
      acc[curr] = (acc[curr] || 0) + (p.amount || 0)
      return acc
    }, {})

    return {
      totalUsers: users.length,
      totalStudents: students.length,
      totalInstructors: instructors.length,
      totalCourses: courses.length,
      totalEnrollments: enrollments.length,
      verifiedRevenueByCurrency,
      publishedCourses: publishedCourses.length,
      draftCourses: draftCourses.length,
      pendingPayments: pendingPayments.length,
    }
  }, [users, courses, enrollments, payments])

  const recentPayments = useMemo(
    () => [...payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5),
    [payments],
  )

  const recentUsers = useMemo(
    () => [...users].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5),
    [users],
  )

  const revenueTrend = buildAdminRevenueTrend(payments)
  const roleDistribution = buildRoleDistribution(users)
  const [revenueChartMeta, roleDistributionMeta] = roleAnalyticsRegistry.admin

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Syncing academy operations, users, and ledger metrics..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* ================= ADMIN HERO HEADER ================= */}
      <section className="relative overflow-hidden rounded-3xl bg-skillup-hero p-6 text-white shadow-[var(--shadow-lifted)] sm:p-8">
        <DigitalGridMotif className="pointer-events-none absolute inset-0 h-full w-full text-[#D6FFF6] opacity-[0.09]" />
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <Badge variant="mint" className="text-xs font-bold uppercase tracking-wider">
              Institutional Operations Console
            </Badge>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
              SkillUp Admin Dashboard
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90">
              Oversee Enugu Main Learning Centre labs, cohort timetables, faculty course approvals, student records, and
              currency-segregated Paystack tuition ledgers.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Sheet open={createOpen} onOpenChange={setCreateOpen}>
              <SheetTrigger asChild>
                <Button variant="mint" size="lg" className="min-h-11 rounded-2xl text-xs sm:text-sm">
                  <UserPlus className="h-4 w-4" />
                  Create Admin / Finance
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle className="font-display text-[#231651]">Create Admin or Finance Account</SheetTitle>
                  <SheetDescription>
                    New staff users can sign in immediately and update their password from their console.
                  </SheetDescription>
                </SheetHeader>
                <form onSubmit={handleCreateUser} className="space-y-4 px-4 pb-6">
                  {createError && (
                    <Alert variant="destructive">
                      <AlertDescription>{createError}</AlertDescription>
                    </Alert>
                  )}
                  {createSuccess && (
                    <Alert>
                      <AlertDescription>{createSuccess}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="create-name">Full Name</Label>
                    <Input
                      id="create-name"
                      value={createForm.name}
                      onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="create-email">Email</Label>
                    <Input
                      id="create-email"
                      type="email"
                      value={createForm.email}
                      onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="create-role">Role</Label>
                    <Select
                      value={createForm.role}
                      onValueChange={(value) => setCreateForm({ ...createForm, role: value })}
                    >
                      <SelectTrigger id="create-role">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin</SelectItem>
                        <SelectItem value="finance">Finance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="create-password">Temporary Password</Label>
                    <div className="relative">
                      <Input
                        id="create-password"
                        type={showCreatePassword ? "text" : "password"}
                        value={createForm.password}
                        onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                        required
                        className="pr-10"
                      />
                      <button
                        type="button"
                        aria-label={showCreatePassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground"
                        onClick={() => setShowCreatePassword((prev) => !prev)}
                      >
                        {showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <Button type="submit" variant="cta" className="min-h-11 w-full rounded-xl" disabled={createLoading}>
                    {createLoading ? "Creating..." : "Create Staff Account"}
                  </Button>
                </form>
              </SheetContent>
            </Sheet>

            <Button variant="outline-dark" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/admin/courses">
                <BookOpen className="h-4 w-4" />
                Review Courses
              </Link>
            </Button>
            <Button variant="outline-dark" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/admin/payments">
                <CreditCard className="h-4 w-4" />
                Payments
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ================= KPI SUMMARY STRIP ================= */}
      <section aria-label="Platform KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Users
            </CardTitle>
            <Users className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-extrabold text-[#231651]">{stats.totalUsers}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totalStudents} students · {stats.totalInstructors} instructors
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Courses
            </CardTitle>
            <BookOpen className="h-4 w-4 text-[#613399]" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-extrabold text-[#231651]">{stats.totalCourses}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.publishedCourses} published · {stats.draftCourses} drafts
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Enrolments
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-extrabold text-[#0A5C4A]">{stats.totalEnrollments}</div>
            <p className="mt-1 text-xs text-muted-foreground">Active course registrations</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Verified Revenue
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-[#0A5C4A]" />
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              <div className="font-mono text-xl font-extrabold text-[#231651]">
                NGN {(stats.verifiedRevenueByCurrency["NGN"] || 0).toLocaleString()}
              </div>
              <div className="flex flex-wrap gap-1 font-mono text-[11px] text-muted-foreground">
                {Object.entries(stats.verifiedRevenueByCurrency)
                  .filter(([curr]) => curr !== "NGN")
                  .map(([curr, val]) => (
                    <span key={curr} className="rounded border border-border/60 bg-muted px-1.5 py-0.5">
                      {curr} {val.toLocaleString()}
                    </span>
                  ))}
              </div>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{stats.pendingPayments} pending payments</p>
          </CardContent>
        </Card>
      </section>

      {/* ================= QUICK OPERATIONS GRID (Campuses, Cohorts, Installments & More) ================= */}
      <section aria-label="Academy operational modules" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_OPERATIONS.map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} className="group block">
              <Card className="h-full rounded-2xl border-border bg-card shadow-[var(--shadow-soft)] transition-all group-hover:border-[#613399]/60 group-hover:shadow-md">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 font-display text-sm font-bold text-[#231651]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8E3F5] text-[#613399] transition-colors group-hover:bg-[#231651] group-hover:text-[#D6FFF6]">
                      <Icon className="h-4 w-4" />
                    </span>
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </section>

      {/* ================= RECENT PAYMENTS & RECENT USERS ================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)] lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="font-display text-lg font-bold text-[#231651]">Recent Payments</CardTitle>
              <CardDescription>Latest Paystack transactions across the academy</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
              <Link href="/admin/payments">All Payments</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentPayments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {recentPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-[#F8FAFB] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono text-xs font-bold text-[#231651]">{payment.reference}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(payment.createdAt)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-display text-sm font-bold text-[#231651]">
                        {payment.currency} {payment.amount.toLocaleString()}
                      </div>
                      <Badge
                        variant={
                          payment.status === "completed" || payment.status === "success"
                            ? "mint"
                            : payment.status === "failed"
                              ? "destructive"
                              : "lavender"
                        }
                        className="mt-0.5 capitalize"
                      >
                        {payment.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="font-display text-lg font-bold text-[#231651]">Recent Users</CardTitle>
              <CardDescription>Latest registered accounts</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
              <Link href="/admin/users">Directory</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentUsers.length === 0 ? (
              <p className="text-sm text-muted-foreground">No users found.</p>
            ) : (
              <div className="space-y-3">
                {recentUsers.map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[#150C33]">{u.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                    </div>
                    <Badge variant="lavender" className="shrink-0 capitalize">
                      {u.role}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ================= ANALYTICS CHARTS ================= */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <RoleAnalyticsCard title={revenueChartMeta.title} subtitle={revenueChartMeta.subtitle}>
          {revenueTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="revenue" stroke="#231651" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No revenue data.</div>
          )}
        </RoleAnalyticsCard>

        <RoleAnalyticsCard title={roleDistributionMeta.title} subtitle={roleDistributionMeta.subtitle}>
          {roleDistribution.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="role" tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} />
                <YAxis tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#613399" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No user data.</div>
          )}
        </RoleAnalyticsCard>
      </div>

      {/* ================= AUDIT LOG & ADMIN PASSWORD ================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-lg font-bold text-[#231651]">
              <History className="h-4 w-4 text-[#613399]" />
              Admin Activity Log
            </CardTitle>
            <CardDescription>Audit trail of admin and finance account operations</CardDescription>
          </CardHeader>
          <CardContent>
            {logsLoading ? (
              <p className="text-sm text-muted-foreground">Loading logs...</p>
            ) : logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No admin activity recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {logs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border/80 bg-[#F8FAFB] p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#150C33]">
                        {log.action === "create_user" && `${log.actorName} created ${log.targetRole}`}
                        {log.action === "update_password" && `${log.actorName} updated their password`}
                        {log.action === "other" && `${log.actorName} performed an action`}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {log.actorEmail.replace(/@promptcareacademy\.com/gi, "@skillupdigitech.com")}
                        {log.targetEmail
                          ? ` · ${log.targetEmail.replace(/@promptcareacademy\.com/gi, "@skillupdigitech.com")}`
                          : ""}
                      </div>
                    </div>
                    <div className="shrink-0 text-xs text-muted-foreground">{formatDate(log.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-lg font-bold text-[#231651]">
              <LockKeyhole className="h-4 w-4 text-[#613399]" />
              Change Admin Password
            </CardTitle>
            <CardDescription>Keep your administrator account credentials up to date</CardDescription>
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
              <Label htmlFor="admin-current-password">Current Password</Label>
              <div className="relative">
                <Input
                  id="admin-current-password"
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
              <Label htmlFor="admin-new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="admin-new-password"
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
              <Label htmlFor="admin-confirm-password">Confirm New Password</Label>
              <div className="relative">
                <Input
                  id="admin-confirm-password"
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
