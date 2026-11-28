"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Cpu,
  ExternalLink,
  HardDrive,
  Laptop,
  MapPin,
  PlugZap,
  ShieldCheck,
  Users,
  Wifi,
  Zap,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ConnectedThinkingMotif, DigitalGridMotif, MotifLoadingState } from "@/components/brand/motifs"
import { useAuthStore } from "@/lib/store"

interface CampusClassroom {
  id: string
  name: string
  roomNumber?: string | null
  capacity?: number | null
  equipment?: string[] | null
}

interface CampusRecord {
  id: string
  name: string
  slug: string
  address: string
  city: string
  state: string
  contactPhone?: string | null
  contactEmail?: string | null
  classrooms?: CampusClassroom[]
}

interface CohortRecord {
  id: string
  code: string
  name: string
  deliveryArrangement: string
  startDate: string
  endDate: string
  maxCapacity: number
  enrolledCount: number
  status: string
  fixedTimetableSummary?: string | null
}

interface StudentSession {
  id: string
  title: string
  sessionType: string
  deliveryChannel?: string
  sessionDate: string
  startTime: string
  endTime: string
  classroomName: string | null
  roomNumber: string | null
  meetingUrl: string | null
  status?: string
}

interface StudentProgrammeSummary {
  id: string
  programmeName: string
  pathwayName: string | null
  deliveryArrangement: "hybrid" | "online"
  byolAcknowledged: boolean
  cohort: {
    id: string
    code: string
    name: string
    startDate: string
    endDate: string
  } | null
  campus: {
    id: string
    name: string
    address: string
    city: string
  } | null
  sessions: StudentSession[]
}

const BYOL_CHECKLIST = [
  {
    icon: Cpu,
    title: "Processor & Memory",
    detail: "Intel Core i5 / AMD Ryzen 5 (or Apple Silicon) with at least 8GB RAM (16GB recommended for AI & Backend).",
  },
  {
    icon: HardDrive,
    title: "Storage & OS",
    detail: "256GB+ SSD with Windows 10/11, macOS, or Linux capable of running VS Code, Git, and Node.js/Python.",
  },
  {
    icon: PlugZap,
    title: "Charger & Adapter",
    detail: "Bring your laptop charger to every lab session. Every seat at Enugu Main Learning Centre has dedicated power.",
  },
]

function formatCohortDate(value?: string) {
  if (!value) return "Schedule TBA"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "Schedule TBA"
  return d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })
}

export default function CampusAndSchedulePage() {
  const { user, token } = useAuthStore()
  const [campuses, setCampuses] = useState<CampusRecord[]>([])
  const [cohorts, setCohorts] = useState<CohortRecord[]>([])
  const [studentProgrammes, setStudentProgrammes] = useState<StudentProgrammeSummary[]>([])
  const [loading, setLoading] = useState(true)

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }, [token])

  useEffect(() => {
    let cancelled = false

    async function loadCampusData() {
      setLoading(true)
      try {
        const [campusesRes, cohortsRes, studentProgRes] = await Promise.all([
          fetch("/api/campuses", { credentials: "include" }),
          fetch("/api/cohorts?deliveryArrangement=hybrid", { credentials: "include" }),
          fetch("/api/student/programmes", { headers: authHeaders, credentials: "include" }),
        ])

        if (cancelled) return

        if (campusesRes.ok) {
          const data = await campusesRes.json()
          setCampuses(data.campuses || [])
        }
        if (cohortsRes.ok) {
          const data = await cohortsRes.json()
          setCohorts(data.cohorts || [])
        }
        if (studentProgRes.ok) {
          const data = await studentProgRes.json()
          setStudentProgrammes(data.enrolments || [])
        }
      } catch (err) {
        console.error("Failed to load campus & schedule data:", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadCampusData()
    return () => {
      cancelled = true
    }
  }, [authHeaders, user?.id])

  const primaryCampus = campuses[0] || {
    id: "enugu-main",
    name: "SkillUp Main Learning Centre",
    slug: "enugu-main-centre",
    address: "14 Garden Avenue, GRA",
    city: "Enugu",
    state: "Enugu State",
    contactEmail: "admissions@skillupdigitech.com",
    classrooms: [
      { id: "lab-1", name: "Lab 1 — Turing Room", roomNumber: "Room 101", capacity: 24 },
      { id: "lab-2", name: "Lab 2 — Lovelace Room", roomNumber: "Room 102", capacity: 24 },
    ],
  }

  const primaryCampusAddress = useMemo(() => {
    const addr = (primaryCampus.address || "").trim()
    const city = (primaryCampus.city || "").trim()
    if (!city || addr.toLowerCase().includes(city.toLowerCase())) return addr
    return `${addr}, ${city}`
  }, [primaryCampus.address, primaryCampus.city])

  const hybridEnrolment = useMemo(
    () => studentProgrammes.find((p) => p.deliveryArrangement === "hybrid") || null,
    [studentProgrammes],
  )

  const upcomingSessions = useMemo(() => {
    return (hybridEnrolment?.sessions || []).filter((s) => s.status !== "cancelled")
  }, [hybridEnrolment])

  const openCohorts = useMemo(() => {
    return cohorts.filter((c) => c.status !== "archived" && c.status !== "completed")
  }, [cohorts])

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Loading Enugu Centre labs, cohorts, and timetable..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-4 md:p-6 lg:p-8">
      {/* ================= HERO: ENUGU MAIN LEARNING CENTRE ================= */}
      <section className="relative overflow-hidden rounded-3xl bg-skillup-hero text-white shadow-[var(--shadow-lifted)]">
        <DigitalGridMotif className="pointer-events-none absolute inset-0 h-full w-full text-[#D6FFF6] opacity-[0.09]" />
        <div className="relative z-10 grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:p-10">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="mint" className="text-xs font-bold uppercase tracking-wider">
                Campus &amp; Schedule
              </Badge>
              <Badge variant="outline" className="border-[#D6FFF6]/40 bg-white/10 text-xs text-[#D6FFF6]">
                <MapPin className="h-3.5 w-3.5" />
                Enugu GRA Campus
              </Badge>
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
              {primaryCampus.name}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90 md:text-base">
              Hands-on hybrid engineering and digital design labs at{" "}
              <strong className="text-white">{primaryCampusAddress}</strong>. Every physical cohort follows a published Fixed Timetable backed by uninterrupted dual-source power,
              enterprise fibre internet, and instructor-led code reviews.
            </p>

            <div className="flex flex-wrap gap-3 pt-1 text-xs font-semibold text-[#D6FFF6]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6FFF6]/25 bg-white/10 px-3 py-1.5">
                <Zap className="h-3.5 w-3.5" /> 100% Dual-Source Power
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6FFF6]/25 bg-white/10 px-3 py-1.5">
                <Wifi className="h-3.5 w-3.5" /> Dedicated Fibre Internet
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6FFF6]/25 bg-white/10 px-3 py-1.5">
                <Laptop className="h-3.5 w-3.5" /> Mandatory BYOL Standard
              </span>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {hybridEnrolment ? (
                <Button variant="mint" size="lg" asChild className="rounded-2xl text-xs sm:text-sm">
                  <Link href="/dashboard/courses">
                    Open Active Courses
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <Button variant="mint" size="lg" asChild className="rounded-2xl text-xs sm:text-sm">
                  <Link href="/courses">
                    Enrol in a Hybrid Cohort
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              <Button variant="outline-dark" size="lg" asChild className="rounded-2xl text-xs sm:text-sm">
                <Link href="/welcome/student">Configure Learning Mode</Link>
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#150C33] shadow-xl">
            <img
              src="/images/campus/enugu-coding-lab.jpg"
              alt="SkillUp Digitech Academy coding lab at Enugu Main Learning Centre"
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="flex items-center justify-between gap-2 bg-[#150C33]/95 px-4 py-3 text-xs text-[#E8E3F5]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Building2 className="h-3.5 w-3.5 text-[#D6FFF6]" />
                {primaryCampusAddress}
              </span>
              <span className="font-mono text-[11px] text-[#D6FFF6]">Mon–Sat Labs</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= YOUR ACTIVE TIMETABLE & SESSIONS ================= */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)] lg:col-span-2">
          <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#613399]">Live Schedule</p>
                <CardTitle className="mt-0.5 font-display text-xl font-bold text-[#231651]">
                  {hybridEnrolment ? "Your Assigned Enugu Lab Sessions" : "Upcoming Enugu Hybrid Cohorts"}
                </CardTitle>
              </div>
              <Badge variant={hybridEnrolment ? "mint" : "lavender"}>
                {hybridEnrolment
                  ? `Cohort ${hybridEnrolment.cohort?.code || "Active"}`
                  : `${openCohorts.length} Live ${openCohorts.length === 1 ? "Cohort" : "Cohorts"}`}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-6">
            {hybridEnrolment ? (
              upcomingSessions.length > 0 ? (
                <div className="space-y-3">
                  {upcomingSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-sm font-bold text-[#231651]">{session.title}</h2>
                          <Badge variant="lavender" className="text-[10px] capitalize">
                            {session.deliveryChannel || session.sessionType || "Lab"}
                          </Badge>
                        </div>
                        <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-[#613399]" />
                            {formatCohortDate(session.sessionDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="h-3.5 w-3.5 text-[#613399]" />
                            {session.startTime} – {session.endTime}
                          </span>
                          {session.classroomName ? (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#0A5C4A]" />
                              {session.classroomName}
                              {session.roomNumber ? ` (${session.roomNumber})` : ""}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      {session.meetingUrl ? (
                        <Button asChild size="sm" variant="outline" className="shrink-0 rounded-xl text-xs">
                          <a href={session.meetingUrl} target="_blank" rel="noopener noreferrer">
                            Join Online Stream
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <img
                    src="/images/illustrations/empty-schedule.svg"
                    alt="Lab timetable awaiting instructor publication"
                    className="mb-3 h-28 w-44 object-contain"
                  />
                  <h2 className="font-display text-base font-bold text-[#231651]">
                    Cohort Seat Active — Timetable Publishing Soon
                  </h2>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    You are enrolled in <strong>{hybridEnrolment.pathwayName || hybridEnrolment.programmeName}</strong>{" "}
                    ({hybridEnrolment.cohort?.name || "Enugu Hybrid Cohort"}). As soon as your instructor posts
                    weekly lab sessions, dates and room assignments will appear here automatically.
                  </p>
                </div>
              )
            ) : openCohorts.length > 0 ? (
              <div className="space-y-3">
                {openCohorts.map((cohort) => {
                  const seatsRemaining = Math.max(0, (cohort.maxCapacity || 24) - (cohort.enrolledCount || 0))
                  return (
                    <div
                      key={cohort.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#E8E3F5] px-2 py-0.5 font-mono text-xs font-semibold text-[#613399]">
                            {cohort.code}
                          </span>
                          <h2 className="font-display text-sm font-bold text-[#231651]">{cohort.name}</h2>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatCohortDate(cohort.startDate)} – {formatCohortDate(cohort.endDate)}
                          {cohort.fixedTimetableSummary ? ` · ${cohort.fixedTimetableSummary}` : ""}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <Badge variant={seatsRemaining > 0 ? "mint" : "outline"} className="text-xs">
                          <Users className="h-3 w-3" />
                          {seatsRemaining > 0 ? `${seatsRemaining} seats open` : "Cohort Full"}
                        </Badge>
                        <Button asChild size="sm" variant="cta" className="rounded-xl text-xs">
                          <Link href="/courses">
                            Select Track
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <img
                  src="/images/illustrations/empty-schedule.svg"
                  alt="No open hybrid cohorts right now"
                  className="mb-3 h-28 w-44 object-contain"
                />
                <h2 className="font-display text-base font-bold text-[#231651]">
                  Next Enugu Hybrid Intake Opening Soon
                </h2>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Browse our self-paced and live online programmes today, or complete your 3-step onboarding preferences
                  so admissions can reserve your seat in the next Enugu GRA cohort.
                </p>
                <Button asChild size="sm" variant="cta" className="mt-4">
                  <Link href="/courses">Explore All Programmes</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: ENUGU CLASSROOMS & FIXED TIMETABLE POLICY */}
        <div className="space-y-6">
          <Card className="relative overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
            <ConnectedThinkingMotif className="pointer-events-none absolute -right-6 -bottom-6 h-32 w-32 text-[#613399] opacity-15" />
            <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
              <CardTitle className="font-display text-base font-bold text-[#231651]">
                Enugu Training Labs
              </CardTitle>
              <CardDescription className="text-xs">
                Dedicated rooms at {primaryCampusAddress}
              </CardDescription>
            </CardHeader>
            <CardContent className="relative z-10 space-y-3 p-5">
              {(primaryCampus.classrooms || []).map((room) => (
                <div
                  key={room.id}
                  className="rounded-2xl border border-border/80 bg-[#F8FAFB] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-[#231651]">{room.name}</p>
                    {room.capacity ? (
                      <Badge variant="lavender" className="text-[10px]">
                        {room.capacity} seats max
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {room.roomNumber ? `${room.roomNumber} · ` : ""}Power at every desk, projector &amp; high-speed
                    fibre Wi-Fi
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
            <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0A5C4A]" />
                <CardTitle className="font-display text-base font-bold text-[#231651]">
                  Fixed Timetable &amp; Tuition Policy
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-5 text-xs leading-relaxed text-muted-foreground">
              <p>
                <strong className="text-[#150C33]">Fixed Cohort Schedule:</strong> Hybrid cohorts run on structured
                weekly sessions (no ad-hoc rescheduling) so students complete projects on time with their cohort peers.
              </p>
              <p>
                <strong className="text-[#150C33]">Flexible Paystack Tuition:</strong> Pay in full or use the 60% / 40%
                two-installment option directly at checkout—atomic seat locking reserves your physical lab desk upon
                confirmation.
              </p>
              <Button asChild variant="outline" size="sm" className="w-full rounded-xl text-xs">
                <Link href="/dashboard/payments">View Payment History &amp; Receipts</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ================= MANDATORY BYOL HARDWARE CHECKLIST ================= */}
      <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
        <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0A5C4A]">Mandatory Hybrid Standard</p>
              <CardTitle className="mt-0.5 font-display text-xl font-bold text-[#231651]">
                Bring Your Own Laptop (BYOL) Hardware Checklist
              </CardTitle>
            </div>
            <Badge variant={hybridEnrolment?.byolAcknowledged ? "mint" : "lavender"}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {hybridEnrolment?.byolAcknowledged ? "BYOL Acknowledged" : "Required for Enugu Labs"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 p-6 md:grid-cols-3">
          {BYOL_CHECKLIST.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.title}
                className="space-y-2 rounded-2xl border border-border/80 bg-[#F8FAFB] p-4"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8E3F5] text-[#613399]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-display text-sm font-bold text-[#231651]">{item.title}</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
