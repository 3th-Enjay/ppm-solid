"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  Laptop,
  MapPin,
  MessageSquare,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  TrendingUp,
  Wifi,
  Zap,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { GrowthPathMotif, MotifLoadingState } from "@/components/brand/motifs"
import { WriteToInstructorModal } from "@/components/student/write-to-instructor-modal"
import { useAuthStore } from "@/lib/store"
import type { Certificate, Course, Enrollment, LearningNote, Payment } from "@/lib/types"
import { formatDuration } from "@/lib/utils/format"

interface StudentProgrammeEnrolment {
  id: string
  programmeId: string
  programmeCode: string
  programmeName: string
  programmeType: string
  pathwayId: string | null
  pathwayCode: string | null
  pathwayName: string | null
  deliveryArrangement: "hybrid" | "online"
  byolAcknowledged: boolean
  status: string
  enrolledAt: string
  overallProgress: number
  cohort: {
    id: string
    code: string
    name: string
    startDate: string
    endDate: string
    deliveryArrangement?: string
    delivery?: string
  } | null
  campus: {
    id: string
    name: string
    address: string
    city: string
  } | null
  courses: Array<{
    id: string
    code: string | null
    title: string
    slug: string
    category: string
    role: string
    isFoundation: boolean
    thumbnail: string
    progress: number
    status: string
  }>
  sessions: Array<{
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
    isCancelled?: boolean
  }>
}

type StudentLifecycleState =
  | "graduated"
  | "awaiting_activation"
  | "active_hybrid"
  | "active_online"
  | "onboarding_incomplete"

function formatSessionDate(dateStr?: string) {
  if (!dateStr) return ""
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("en-NG", { weekday: "short", month: "short", day: "numeric" })
}

export default function StudentDashboardPage() {
  const { user, token } = useAuthStore()
  const [programmes, setProgrammes] = useState<StudentProgrammeEnrolment[]>([])
  const [enrollments, setEnrollments] = useState<(Enrollment & { course: Course | undefined })[]>([])
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [notes, setNotes] = useState<LearningNote[]>([])
  const [studentCategory, setStudentCategory] = useState<string>("adult")
  const [guardianConsentStatus, setGuardianConsentStatus] = useState<string>("not_applicable")
  const [schoolName, setSchoolName] = useState<string | null>(null)
  const [newNoteContent, setNewNoteContent] = useState("")
  const [savingNote, setSavingNote] = useState(false)
  const [loading, setLoading] = useState(true)
  const [writeModalOpen, setWriteModalOpen] = useState(false)
  const [selectedCourseForModal, setSelectedCourseForModal] = useState<{ id?: string; title?: string }>({})

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }, [token])

  useEffect(() => {
    if (!user) return

    async function loadDashboardData() {
      setLoading(true)
      try {
        const [progRes, enrRes, certRes, payRes, notesRes] = await Promise.all([
          fetch("/api/student/programmes", { headers: authHeaders, credentials: "include" }),
          fetch(`/api/enrollments?userId=${user?.id}`, { headers: authHeaders, credentials: "include" }),
          fetch("/api/certificates", { headers: authHeaders, credentials: "include" }),
          fetch(`/api/payments?userId=${user?.id}`, { headers: authHeaders, credentials: "include" }),
          fetch("/api/notes", { headers: authHeaders, credentials: "include" }),
        ])

        if (progRes.ok) {
          const progData = await progRes.json()
          setProgrammes(progData.enrolments || [])
          if (progData.studentCategory) setStudentCategory(progData.studentCategory)
          if (progData.guardianConsentStatus) setGuardianConsentStatus(progData.guardianConsentStatus)
          if (progData.schoolName) setSchoolName(progData.schoolName)
        }

        if (enrRes.ok) {
          const enrData = await enrRes.json()
          setEnrollments(enrData.enrollments || [])
        }

        if (certRes.ok) {
          const certData = await certRes.json()
          setCertificates(certData.certificates || [])
        }

        if (payRes.ok) {
          const payData = await payRes.json()
          setPayments(payData.payments || [])
        }

        if (notesRes.ok) {
          const notesData = await notesRes.json()
          setNotes(notesData.notes || [])
        }
      } catch (err) {
        console.error("Dashboard data load error:", err)
      } finally {
        setLoading(false)
      }
    }

    void loadDashboardData()
  }, [user, authHeaders])

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNoteContent.trim() || savingNote) return

    setSavingNote(true)
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(authHeaders || {}),
        },
        body: JSON.stringify({ content: newNoteContent.trim() }),
      })

      if (res.ok) {
        const data = await res.json()
        setNotes((prev) => [data.note, ...prev].slice(0, 12))
        setNewNoteContent("")
      }
    } catch (err) {
      console.error("Failed to add note:", err)
    } finally {
      setSavingNote(false)
    }
  }

  const handleDeleteNote = async (id: string) => {
    try {
      const res = await fetch(`/api/notes?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
        headers: authHeaders,
      })
      if (res.ok) {
        setNotes((prev) => prev.filter((n) => n.id !== id))
      }
    } catch (err) {
      console.error("Failed to delete note:", err)
    }
  }

  const activeCourse = useMemo(() => {
    if (enrollments.length === 0) return null
    const inProgress = enrollments
      .filter((e) => (e.progress || 0) < 100)
      .sort((a, b) => (b.progress || 0) - (a.progress || 0))
    return inProgress[0] || enrollments[0]
  }, [enrollments])

  const totalCoursesEnrolled = enrollments.length
  const completedCourses = enrollments.filter((e) => e.progress === 100 || e.status === "completed").length
  const averageProgress =
    enrollments.length > 0
      ? Math.round(enrollments.reduce((acc, curr) => acc + (curr.progress || 0), 0) / enrollments.length)
      : 0

  const primaryProgramme = programmes[0] || null
  const isHybrid = primaryProgramme?.deliveryArrangement === "hybrid"
  const isMinor =
    studentCategory === "minor" || (user as { studentCategory?: string } | null)?.studentCategory === "minor"
  const resolvedSchoolName = schoolName || (user as { schoolName?: string } | null)?.schoolName || null
  const guardianPending = isMinor && guardianConsentStatus === "pending"
  const pendingPayment = useMemo(
    () => payments.find((p) => p.status === "pending" || p.status === "processing") || null,
    [payments],
  )
  const programmeAwaitingDeposit = programmes.some(
    (p) => p.status === "pending_payment" || p.status === "awaiting_deposit",
  )

  const upcomingSessions = useMemo(() => {
    return (primaryProgramme?.sessions || [])
      .filter((s) => s.status !== "cancelled" && !s.isCancelled)
      .slice(0, 3)
  }, [primaryProgramme])

  const nextSession = upcomingSessions[0] || null

  const onboardingIncomplete =
    !user?.onboardingState?.welcomeSeenAt && programmes.length === 0 && enrollments.length === 0

  const lifecycleState: StudentLifecycleState = useMemo(() => {
    if (certificates.length > 0 || (enrollments.length > 0 && completedCourses === enrollments.length)) {
      return "graduated"
    }
    if (guardianPending || Boolean(pendingPayment) || programmeAwaitingDeposit) {
      return "awaiting_activation"
    }
    if (isHybrid) {
      return "active_hybrid"
    }
    if (enrollments.length > 0 || programmes.length > 0) {
      return "active_online"
    }
    return "onboarding_incomplete"
  }, [
    certificates.length,
    enrollments.length,
    completedCourses,
    guardianPending,
    pendingPayment,
    programmeAwaitingDeposit,
    isHybrid,
    programmes.length,
  ])

  const heroMeta = useMemo(() => {
    const firstName = (user?.name || "Learner").split(" ")[0]
    switch (lifecycleState) {
      case "graduated":
        return {
          badge: "Graduate Credential Ready",
          headline: `Congratulations, ${firstName}`,
          description:
            certificates.length > 0
              ? `You have earned ${certificates.length} verified SkillUp ${certificates.length === 1 ? "certificate" : "certificates"}. Download your diploma or share your public verification link with employers.`
              : `You completed all ${completedCourses} enrolled course${completedCourses === 1 ? "" : "s"}. Claim your verified certificate from your credentials hub.`,
          primaryCta: { label: "Download & Verify Certificate", href: "/dashboard/certificates", icon: Award },
          secondaryCta: { label: "Public Verification Portal", href: "/verify" },
        }
      case "awaiting_activation":
        return {
          badge: guardianPending ? "Guardian Consent Pending" : "Action Required · Activation",
          headline: `Almost ready, ${firstName}`,
          description: guardianPending
            ? "Your parent or guardian safeguarding confirmation email is pending approval. Once approved, full teen cohort access unlocks automatically."
            : "You have a pending tuition or cohort activation step. Complete payment verification to lock your seat and unlock full curriculum access.",
          primaryCta: guardianPending
            ? { label: "Review Safeguarding Status", href: "/dashboard/profile?tab=training", icon: ShieldCheck }
            : { label: "Complete Payment", href: "/dashboard/payments", icon: CreditCard },
          secondaryCta: { label: "Start Free Foundations", href: "/courses" },
        }
      case "active_hybrid":
        return {
          badge: "Active Hybrid Learner · Enugu Centre",
          headline: `Welcome back, ${firstName}`,
          description: nextSession
            ? `Next session: ${nextSession.title} (${formatSessionDate(nextSession.sessionDate)} · ${nextSession.startTime}). Remember your laptop for Enugu Main Learning Centre.`
            : activeCourse
              ? `Continue "${activeCourse.course?.title}" (${activeCourse.progress}% complete) and review your Enugu Centre lab schedule.`
              : "Your Enugu Main Learning Centre hybrid track is active. Check your timetable and bring your laptop to scheduled lab sessions.",
          primaryCta: activeCourse
            ? { label: "Resume Next Lesson", href: `/dashboard/courses/${activeCourse.courseId}/learn`, icon: Play }
            : { label: "View Campus & Schedule", href: "/dashboard/onsite-training", icon: Calendar },
          secondaryCta: { label: "Campus & Schedule", href: "/dashboard/onsite-training" },
        }
      case "active_online":
        return {
          badge: "Active Online Learner",
          headline: `Welcome back, ${firstName}`,
          description: activeCourse
            ? `Continue "${activeCourse.course?.title}" (${activeCourse.progress}% complete), submit practical assignments, or message your instructor directly.`
            : "Your online learning track is ready. Continue your lessons, track progress, and build portfolio-ready projects.",
          primaryCta: activeCourse
            ? { label: "Resume Next Lesson", href: `/dashboard/courses/${activeCourse.courseId}/learn`, icon: Play }
            : { label: "Open My Courses", href: "/dashboard/courses", icon: BookOpen },
          secondaryCta: null,
        }
      case "onboarding_incomplete":
      default:
        return {
          badge: onboardingIncomplete ? "New Learner · Setup" : "Ready to Start Learning",
          headline: `Welcome to SkillUp, ${firstName}`,
          description:
            "Complete your 3-step learning setup to pick a Career Readiness Pathway or Skill Acquisition track, or start immediately with our free Basic AI 101 and Basic Digital Literacy foundation courses.",
          primaryCta: onboardingIncomplete
            ? { label: "Complete 3-Step Setup", href: "/welcome/student", icon: Sparkles }
            : { label: "Explore Programmes", href: "/courses", icon: ArrowRight },
          secondaryCta: { label: "Free Foundation Courses", href: "/courses" },
        }
    }
  }, [
    lifecycleState,
    user?.name,
    certificates.length,
    completedCourses,
    guardianPending,
    nextSession,
    activeCourse,
    onboardingIncomplete,
  ])

  const PrimaryIcon = heroMeta.primaryCta.icon

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Syncing your courses, schedule, and progress..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* ================= BLOCK 1: STATE-AWARE HERO ACTION BANNER ================= */}
      <section className="relative overflow-hidden rounded-3xl bg-skillup-hero p-6 text-white shadow-[var(--shadow-lifted)] sm:p-8 md:p-9">
        <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#613399]/35 blur-3xl" />
        <GrowthPathMotif className="pointer-events-none absolute right-2 bottom-0 h-44 w-72 text-[#D6FFF6] opacity-35" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="mint" className="text-xs font-bold uppercase tracking-wider">
                {heroMeta.badge}
              </Badge>
              {isMinor ? (
                <Badge variant="outline" className="border-[#D6FFF6]/40 bg-white/10 text-xs text-[#D6FFF6]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Teen Scholar {resolvedSchoolName ? `· ${resolvedSchoolName}` : "(13–18)"}
                </Badge>
              ) : (
                <Badge variant="outline" className="border-[#D6FFF6]/40 bg-white/10 text-xs text-[#D6FFF6]">
                  <GraduationCap className="h-3.5 w-3.5" />
                  SkillUp Academy Learner
                </Badge>
              )}
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
              {heroMeta.headline}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90 md:text-base">
              {heroMeta.description}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Button variant="mint" size="lg" asChild className="rounded-2xl text-xs sm:text-sm">
              <Link href={heroMeta.primaryCta.href}>
                <PrimaryIcon className="h-4 w-4" />
                {heroMeta.primaryCta.label}
              </Link>
            </Button>

            {heroMeta.secondaryCta ? (
              <Button variant="outline-dark" size="lg" asChild className="rounded-2xl text-xs sm:text-sm">
                <Link href={heroMeta.secondaryCta.href}>
                  {heroMeta.secondaryCta.label}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button
                variant="outline-dark"
                size="lg"
                onClick={() => {
                  setSelectedCourseForModal({
                    id: activeCourse?.courseId,
                    title: activeCourse?.course?.title,
                  })
                  setWriteModalOpen(true)
                }}
                className="rounded-2xl text-xs sm:text-sm"
              >
                <MessageSquare className="h-4 w-4" />
                Ask Instructor
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Conditional Compact Activation Checklist Alert */}
      {lifecycleState === "awaiting_activation" ? (
        <div
          role="status"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#613399]/30 bg-[#E8E3F5]/60 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#613399]" />
            <div className="space-y-0.5 text-sm">
              <p className="font-semibold text-[#231651]">
                {guardianPending
                  ? "Parent / Guardian Safeguarding Consent Needed"
                  : "Complete Tuition Verification to Lock Your Cohort Seat"}
              </p>
              <p className="text-xs text-muted-foreground">
                {guardianPending
                  ? "We sent an approval link via email to your parent or guardian. You can update guardian details or resend the link anytime."
                  : "Your payment is still pending confirmation. Check your receipt status or complete checkout to activate full access."}
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="cta" className="shrink-0">
            <Link href={guardianPending ? "/dashboard/profile?tab=training" : "/dashboard/payments"}>
              {guardianPending ? "Manage Guardian Details" : "Review Payments"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      ) : null}

      {/* ================= BLOCK 2: 4-KPI SUMMARY STRIP ================= */}
      <section aria-label="Learning summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-semibold text-muted-foreground">Enrolled Courses</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#231651]">{totalCoursesEnrolled}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-semibold text-muted-foreground">Average Progress</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#613399]">{averageProgress}%</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-semibold text-muted-foreground">Completed Units</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0A5C4A]">{completedCourses}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-semibold text-muted-foreground">Verified Certificates</p>
          <div className="mt-1 flex items-center justify-between">
            <p className="font-display text-2xl font-extrabold text-[#231651]">{certificates.length}</p>
            <Award className="h-5 w-5 text-[#613399]" />
          </div>
        </div>
      </section>

      {/* ================= BLOCK 3: MAIN 2-COLUMN WORKSPACE ================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* LEFT COLUMN (2/3): MY PROGRAMMES & ACTIVE COURSE */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
            <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#613399]">Enrolled Curriculum</p>
                  <CardTitle className="mt-0.5 font-display text-xl font-bold text-[#231651]">
                    My Academic Programmes
                  </CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="lavender">
                    {programmes.length} Active {programmes.length === 1 ? "Track" : "Tracks"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedCourseForModal({
                        id: activeCourse?.courseId,
                        title: activeCourse?.course?.title,
                      })
                      setWriteModalOpen(true)
                    }}
                    className="h-8 rounded-xl text-xs"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#613399]" />
                    Ask Instructor
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5 p-6">
              {programmes.length > 0 ? (
                programmes.map((prog) => (
                  <div
                    key={prog.id}
                    className="space-y-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#613399]/50"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-base font-bold text-[#231651]">
                            {prog.pathwayName || prog.programmeName}
                          </h2>
                          <span className="rounded-md bg-[#E8E3F5] px-2 py-0.5 font-mono text-xs font-semibold text-[#613399]">
                            {prog.cohort?.code || "ACTIVE"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {prog.programmeName} &bull; Cohort: {prog.cohort?.name || "Standard Schedule"}
                        </p>
                      </div>

                      <Badge variant={prog.deliveryArrangement === "hybrid" ? "mint" : "lavender"}>
                        {prog.deliveryArrangement === "hybrid" ? "Hybrid · Enugu Centre" : "100% Online"}
                      </Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-muted-foreground">Overall Track Progress</span>
                        <span className="font-mono text-[#231651]">{prog.overallProgress}%</span>
                      </div>
                      <Progress value={prog.overallProgress} className="h-2 rounded-full" />
                    </div>

                    {prog.courses.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {prog.courses.map((c) => (
                          <Link
                            key={c.id}
                            href={`/dashboard/courses/${c.id}/learn`}
                            className="flex items-center justify-between rounded-xl border border-border/70 bg-[#F8FAFB] p-3 text-xs transition-colors hover:border-[#613399]/40"
                          >
                            <div className="mr-2 min-w-0">
                              <p className="truncate font-semibold text-[#150C33]">{c.title}</p>
                              <span className="text-[11px] capitalize text-muted-foreground">{c.role} unit</span>
                            </div>
                            {c.isFoundation ? (
                              <Badge variant="mint" className="shrink-0 text-[10px]">
                                Free
                              </Badge>
                            ) : (
                              <span className="shrink-0 font-mono text-[11px] font-semibold text-[#613399]">
                                {c.progress}%
                              </span>
                            )}
                          </Link>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0A5C4A]" />
                        {prog.deliveryArrangement === "hybrid" && prog.byolAcknowledged
                          ? "BYOL Acknowledged · Enugu Power & Fibre Ready"
                          : "Online LMS Access Active"}
                      </span>
                      <Button asChild size="sm" variant="cta" className="text-xs">
                        <Link href="/dashboard/courses">
                          Open Curriculum
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))
              ) : activeCourse ? (
                <div className="flex flex-col gap-4 rounded-2xl border border-border bg-[#F8FAFB] p-5 sm:flex-row sm:items-center">
                  <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-[#150C33] sm:w-48">
                    <img
                      src={activeCourse.course?.thumbnail || "/images/courses/frontend-dev.png"}
                      alt={activeCourse.course?.title || "Active course cover"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="mint" className="text-[11px]">
                        In Progress
                      </Badge>
                      <span className="font-mono text-xs font-semibold text-[#613399]">
                        {activeCourse.progress}% complete
                      </span>
                    </div>
                    <h2 className="truncate font-display text-lg font-bold text-[#231651]">
                      {activeCourse.course?.title}
                    </h2>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {formatDuration(activeCourse.course?.totalDuration || 0)} &bull; {activeCourse.course?.level}
                    </p>
                    <Progress value={activeCourse.progress} className="h-2 rounded-full" />
                    <div className="pt-1">
                      <Button asChild size="sm" variant="cta" className="text-xs">
                        <Link href={`/dashboard/courses/${activeCourse.courseId}/learn`}>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Resume Course Player
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center py-6 text-center">
                  <img
                    src="/images/illustrations/empty-courses.svg"
                    alt="No academic programmes enrolled yet"
                    className="mb-4 h-32 w-48 object-contain"
                  />
                  <h2 className="font-display text-base font-bold text-[#231651]">
                    Start Your First SkillUp Track
                  </h2>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    Choose a Career Readiness Pathway or Skill Acquisition Course to unlock mentor-led labs, practical
                    projects, and our 2 free foundation courses (Basic AI 101 &amp; Basic Digital Literacy).
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <Button asChild variant="cta" size="sm">
                      <Link href="/courses">
                        Explore Programmes
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/welcome/student">Open 3-Step Setup</Link>
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT COLUMN (1/3): CAMPUS & SCHEDULE + CREDENTIALS */}
        <div className="space-y-6">
          <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
            <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#0A5C4A]" />
                <CardTitle className="font-display text-base font-bold text-[#231651]">
                  {isHybrid ? "Enugu Centre Schedule" : "Campus & Live Sessions"}
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                {isHybrid
                  ? "14 Garden Avenue, GRA, Enugu · Fixed Timetable"
                  : "Live cohort workshops and Enugu campus seat availability."}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4 p-5">
              {upcomingSessions.length > 0 ? (
                <div className="space-y-3">
                  {upcomingSessions.map((session) => (
                    <div
                      key={session.id}
                      className="space-y-2 rounded-2xl border border-border bg-[#F8FAFB] p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2 font-bold text-[#231651]">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#613399]" />
                          {session.title}
                        </span>
                        <Badge variant="mint" className="shrink-0 text-[10px]">
                          {session.startTime}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">
                        {formatSessionDate(session.sessionDate)} &bull;{" "}
                        {session.classroomName
                          ? `${session.classroomName}${session.roomNumber ? ` (${session.roomNumber})` : ""}`
                          : "Live Online Session"}
                      </p>
                      {session.meetingUrl ? (
                        <Button asChild size="sm" variant="outline" className="w-full text-xs">
                          <a href={session.meetingUrl} target="_blank" rel="noopener noreferrer">
                            Join Virtual Session
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : isHybrid ? (
                <div className="space-y-2 rounded-2xl border border-[#0A5C4A]/20 bg-[#D6FFF6]/45 p-4 text-xs text-[#0A5C4A]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <Laptop className="h-4 w-4" />
                    Enugu Centre Facilities Ready
                  </div>
                  <p className="leading-relaxed">
                    Bring your laptop to 14 Garden Avenue, GRA, Enugu. Your next scheduled lab session will appear here
                    once published by your cohort instructor.
                  </p>
                  <div className="flex items-center gap-3 pt-1 text-[11px] font-semibold">
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3" /> Dual Power
                    </span>
                    <span className="flex items-center gap-1">
                      <Wifi className="h-3 w-3" /> Fibre Wi-Fi
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center py-2 text-center">
                  <img
                    src="/images/illustrations/empty-schedule.svg"
                    alt="No live sessions scheduled yet"
                    className="mb-2 h-24 w-40 object-contain"
                  />
                  <p className="font-display text-sm font-bold text-[#231651]">No Live Sessions Yet</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Enrol in a structured cohort to unlock live mentor sessions and Enugu GRA lab workshops.
                  </p>
                </div>
              )}

              <Button asChild variant="outline" size="sm" className="w-full rounded-xl text-xs">
                <Link href="/dashboard/onsite-training">Open Campus &amp; Schedule</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
            <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#613399]" />
                <CardTitle className="font-display text-base font-bold text-[#231651]">
                  Credentials &amp; Verification
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 p-5">
              {certificates.length > 0 ? (
                <div className="rounded-2xl border border-[#0A5C4A]/20 bg-[#D6FFF6]/45 p-3.5 text-xs text-[#0A5C4A]">
                  <p className="font-bold">
                    {certificates.length} Verified {certificates.length === 1 ? "Certificate" : "Certificates"}
                  </p>
                  <p className="mt-1">Download diplomas or share tamper-evident verification IDs.</p>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Complete your course units, assessments, and capstone evaluation to unlock verifiable SkillUp
                  credentials.
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
                  <Link href="/dashboard/certificates">Certificates</Link>
                </Button>
                <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
                  <Link href="/verify">Verify ID</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ================= BLOCK 4: SYNCED STUDY SCRATCHPAD ================= */}
      <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
        <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-[#231651]" />
              <CardTitle className="font-display text-base font-bold text-[#231651]">Study Scratchpad</CardTitle>
            </div>
            <Badge variant="lavender" className="text-[10px]">
              Synced to Account
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-5">
          <form onSubmit={handleAddNote} className="space-y-2">
            <Label htmlFor="quick-study-note" className="text-xs font-semibold text-[#231651]">
              Quick Study Note
            </Label>
            <div className="flex gap-2">
              <input
                id="quick-study-note"
                type="text"
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                placeholder="Save a key concept, terminal command, or reminder..."
                className="h-11 flex-1 rounded-xl border border-border bg-[#F8FAFB] px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-[#613399] focus:outline-none focus:ring-2 focus:ring-[#613399]/20"
              />
              <Button
                type="submit"
                size="sm"
                variant="cta"
                disabled={savingNote || !newNoteContent.trim()}
                aria-label="Add study note"
                className="h-11 shrink-0 rounded-xl px-4"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Save</span>
              </Button>
            </div>
          </form>

          {notes.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border/70 bg-[#F8FAFB] p-3 text-xs text-foreground"
                >
                  <p className="leading-relaxed">{note.content}</p>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.id)}
                    aria-label="Delete study note"
                    className="shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-3.5 text-xs text-muted-foreground">
              <BookOpen className="h-4 w-4 shrink-0 text-[#613399]" />
              <span>No study notes yet. Capture concepts, Git commands, or questions for your next class above.</span>
            </div>
          )}
        </CardContent>
      </Card>

      <WriteToInstructorModal
        isOpen={writeModalOpen}
        onClose={() => setWriteModalOpen(false)}
        defaultCourseId={selectedCourseForModal.id}
        courseTitle={selectedCourseForModal.title}
      />
    </div>
  )
}
