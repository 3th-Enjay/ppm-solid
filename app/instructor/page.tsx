"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Edit,
  Eye,
  FileCheck,
  MapPin,
  Plus,
  Settings,
  Users,
  Video,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { GrowthPathMotif, MakerLanguageMotif, MotifLoadingState } from "@/components/brand/motifs"
import { useAuthStore } from "@/lib/store"
import { getAcademyName } from "@/lib/brand-config"
import type { ClassSession, Course, Enrollment } from "@/lib/types"

interface PendingSubmissionItem {
  id: string
  submissionType: "assignment" | "project"
  courseId: string
  courseTitle: string
  studentName: string
  title: string
  submittedAt: string | Date
}

function getCourseStatusBadge(course: Course) {
  if (course.published && course.approved !== false) {
    return <Badge variant="mint" className="shrink-0 text-[11px]">Published</Badge>
  }
  if (!course.approved && course.published) {
    return <Badge variant="lavender" className="shrink-0 text-[11px]">Pending Approval</Badge>
  }
  return <Badge variant="outline" className="shrink-0 text-[11px]">Draft</Badge>
}

export default function InstructorDashboard() {
  const { user, token, hydrated } = useAuthStore()
  const [courses, setCourses] = useState<Course[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [sessions, setSessions] = useState<ClassSession[]>([])
  const [pendingSubmissions, setPendingSubmissions] = useState<PendingSubmissionItem[]>([])
  const [loading, setLoading] = useState(true)

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }, [token])

  useEffect(() => {
    if (!hydrated || !user) return
    let cancelled = false

    const loadInstructorData = async () => {
      setLoading(true)
      try {
        const [coursesRes, sessionsRes] = await Promise.all([
          fetch(`/api/courses?instructorId=${encodeURIComponent(user.id)}&includeDrafts=true`, {
            credentials: "include",
            headers: authHeaders,
          }),
          fetch("/api/sessions", {
            credentials: "include",
            headers: authHeaders,
          }),
        ])

        if (cancelled) return

        const coursesData = coursesRes.ok ? await coursesRes.json() : { courses: [] }
        const instructorCourses: Course[] = coursesData.courses || []
        setCourses(instructorCourses)

        const sessionsData = sessionsRes.ok ? await sessionsRes.json() : { sessions: [] }
        setSessions((sessionsData.sessions || []) as ClassSession[])

        const courseIds = instructorCourses.map((c) => c.id)
        if (courseIds.length > 0) {
          const enrRes = await fetch(`/api/enrollments?courseIds=${courseIds.join(",")}`, {
            credentials: "include",
            headers: authHeaders,
          })
          if (!cancelled && enrRes.ok) {
            const enrData = await enrRes.json()
            setEnrollments(enrData.enrollments || [])
          }

          const allPending: PendingSubmissionItem[] = []
          await Promise.all(
            instructorCourses.map(async (course) => {
              try {
                const subRes = await fetch(`/api/courses/${course.id}/submissions`, {
                  credentials: "include",
                  headers: authHeaders,
                })
                if (!subRes.ok) return
                const subData = await subRes.json()

                for (const asub of subData.assignmentSubmissions || []) {
                  if (!asub.grade) {
                    allPending.push({
                      id: asub.id,
                      submissionType: "assignment",
                      courseId: course.id,
                      courseTitle: course.title,
                      studentName: asub.student?.name || "Student",
                      title: `Assignment (${asub.assignmentId?.slice(0, 8) || "Task"})`,
                      submittedAt: asub.submittedAt,
                    })
                  }
                }

                for (const psub of subData.projectSubmissions || []) {
                  if (!psub.grade) {
                    allPending.push({
                      id: psub.id,
                      submissionType: "project",
                      courseId: course.id,
                      courseTitle: course.title,
                      studentName: psub.student?.name || "Student",
                      title: psub.title || "Capstone Project",
                      submittedAt: psub.submittedAt,
                    })
                  }
                }
              } catch {
                // Skip individual course error
              }
            }),
          )

          if (!cancelled) {
            allPending.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
            setPendingSubmissions(allPending)
          }
        }
      } catch (error) {
        console.error("Error loading instructor workspace:", error)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadInstructorData()
    return () => {
      cancelled = true
    }
  }, [hydrated, user, authHeaders])

  const stats = useMemo(() => {
    const publishedCourses = courses.filter((c) => c.published).length
    const draftCourses = courses.length - publishedCourses
    const uniqueStudents = new Set(enrollments.map((e) => e.userId)).size
    const activeSessions = sessions.filter((s) => s.status !== "cancelled")
    return {
      totalCourses: courses.length,
      publishedCourses,
      draftCourses,
      uniqueStudents,
      upcomingSessionsCount: activeSessions.length,
      pendingEvaluations: pendingSubmissions.length,
    }
  }, [courses, enrollments, sessions, pendingSubmissions.length])

  const upcomingSessions = useMemo(
    () => sessions.filter((s) => s.status !== "cancelled").slice(0, 4),
    [sessions],
  )

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center p-6">
        <MotifLoadingState label="Syncing your teaching schedule, grading queue, and courses..." />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* ================= BLOCK 1: TEACHING-FIRST ACTION HERO ================= */}
      <section className="relative overflow-hidden rounded-3xl bg-skillup-hero p-6 text-white shadow-[var(--shadow-lifted)] sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#613399]/40 blur-3xl" />
        <GrowthPathMotif className="pointer-events-none absolute right-2 bottom-0 h-44 w-72 text-[#D6FFF6] opacity-30" />
        <MakerLanguageMotif className="pointer-events-none absolute right-12 top-6 hidden h-20 w-24 text-[#D6FFF6] opacity-20 lg:block" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="mint" className="text-xs font-bold uppercase tracking-wider">
                {getAcademyName()} Faculty Workspace
              </Badge>
              {stats.pendingEvaluations > 0 ? (
                <Badge variant="outline" className="border-[#D6FFF6]/40 bg-white/10 text-xs text-[#D6FFF6]">
                  {stats.pendingEvaluations} Submission{stats.pendingEvaluations === 1 ? "" : "s"} Awaiting Review
                </Badge>
              ) : null}
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
              Welcome back, <span className="text-[#D6FFF6]">{user?.name?.split(" ")[0] || "Instructor"}</span>
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E8E3F5]/90 md:text-base">
              Run live Enugu lab and virtual sessions, grade student assignments &amp; capstones against academic
              rubrics, and author curriculum tracks.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button variant="mint" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/instructor/courses/new">
                <Plus className="h-4 w-4" />
                Create Course
              </Link>
            </Button>
            <Button variant="outline-dark" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/instructor/attendance">
                <Calendar className="h-4 w-4" />
                Take Attendance
              </Link>
            </Button>
            <Button variant="outline-dark" size="lg" asChild className="min-h-11 rounded-2xl text-xs sm:text-sm">
              <Link href="/instructor/evaluations">
                <ClipboardCheck className="h-4 w-4" />
                Grade Submissions
                {stats.pendingEvaluations > 0 ? (
                  <span className="ml-1 rounded-full bg-[#D6FFF6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0A5C4A]">
                    {stats.pendingEvaluations}
                  </span>
                ) : null}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ================= BLOCK 2: 4-KPI TEACHING STRIP ================= */}
      <section aria-label="Faculty summary metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Active Courses</p>
            <BookOpen className="h-4 w-4 text-[#613399]" />
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#231651]">{stats.totalCourses}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {stats.publishedCourses} published · {stats.draftCourses} draft
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Evaluation Queue</p>
            <ClipboardCheck className="h-4 w-4 text-[#0A5C4A]" />
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#613399]">{stats.pendingEvaluations}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {stats.pendingEvaluations > 0 ? "Awaiting rubric score" : "All caught up"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Scheduled Sessions</p>
            <CalendarClock className="h-4 w-4 text-[#613399]" />
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#231651]">{stats.upcomingSessionsCount}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Enugu labs &amp; live online</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-muted-foreground">Enrolled Students</p>
            <Users className="h-4 w-4 text-[#0A5C4A]" />
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0A5C4A]">{stats.uniqueStudents}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            <Link href="/instructor/analytics" className="font-semibold text-[#613399] hover:underline">
              Open Analytics &rarr;
            </Link>
          </p>
        </div>
      </section>

      {/* ================= BLOCK 3: TEACHING PRIORITIES (SESSIONS + GRADING QUEUE) ================= */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming Teaching Sessions */}
        <Card className="flex flex-col overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0A5C4A]">Live Timetable</p>
                <CardTitle className="mt-0.5 font-display text-lg font-bold text-[#231651]">
                  Upcoming Teaching Sessions
                </CardTitle>
              </div>
              <Button asChild variant="outline" size="sm" className="min-h-10 rounded-xl text-xs">
                <Link href="/instructor/attendance">
                  Attendance Console
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-5">
            {upcomingSessions.length > 0 ? (
              <div className="space-y-3">
                {upcomingSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={session.deliveryChannel === "physical" ? "mint" : "lavender"} className="text-[10px]">
                          {session.deliveryChannel === "physical" ? (
                            <>
                              <MapPin className="h-3 w-3" /> Enugu Lab
                            </>
                          ) : (
                            <>
                              <Video className="h-3 w-3" /> Live Virtual
                            </>
                          )}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {new Date(session.sessionDate).toLocaleDateString("en-NG", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          · {session.startTime}
                        </span>
                      </div>
                      <h2 className="font-display text-sm font-bold text-[#231651]">{session.title}</h2>
                      <p className="text-xs text-muted-foreground">
                        Seats booked: {session.bookedSeatsCount || 0} / {session.maxCapacity || 30}
                      </p>
                    </div>

                    <Button asChild variant="cta" size="sm" className="min-h-11 shrink-0 rounded-xl px-4 text-xs">
                      <Link href="/instructor/attendance">Take Attendance</Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <img
                  src="/images/illustrations/empty-schedule.svg"
                  alt="No teaching sessions scheduled yet"
                  className="mb-3 h-24 w-40 object-contain"
                />
                <h2 className="font-display text-sm font-bold text-[#231651]">No Scheduled Sessions Assigned</h2>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  Cohort sessions scheduled by academy administration will appear here with one-click roster check-in.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Evaluation Queue */}
        <Card className="flex flex-col overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
          <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#613399]">Rubric Review</p>
                <CardTitle className="mt-0.5 font-display text-lg font-bold text-[#231651]">
                  Pending Evaluation Queue
                </CardTitle>
              </div>
              <Button asChild variant="outline" size="sm" className="min-h-10 rounded-xl text-xs">
                <Link href="/instructor/evaluations">
                  All Evaluations
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="flex-1 p-5">
            {pendingSubmissions.length > 0 ? (
              <div className="space-y-3">
                {pendingSubmissions.slice(0, 4).map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={sub.submissionType === "project" ? "mint" : "lavender"} className="text-[10px]">
                          {sub.submissionType === "project" ? "Capstone" : "Assignment"}
                        </Badge>
                        <span className="truncate text-xs text-muted-foreground">{sub.courseTitle}</span>
                      </div>
                      <h2 className="truncate font-display text-sm font-bold text-[#231651]">{sub.title}</h2>
                      <p className="text-xs text-muted-foreground">
                        {sub.studentName} &bull; {new Date(sub.submittedAt).toLocaleDateString("en-NG")}
                      </p>
                    </div>
                    <Button asChild variant="cta" size="sm" className="min-h-11 shrink-0 rounded-xl px-4 text-xs">
                      <Link href="/instructor/evaluations">
                        <FileCheck className="h-3.5 w-3.5" />
                        Grade Work
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <img
                  src="/images/illustrations/empty-submissions.svg"
                  alt="Evaluation queue is clear"
                  className="mb-3 h-24 w-40 object-contain"
                />
                <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#0A5C4A]">
                  <CheckCircle2 className="h-4 w-4" />
                  Evaluation Queue Clear
                </div>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  No pending student assignments or capstone submissions right now.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* ================= BLOCK 4: ASSIGNED COURSES & CURRICULUM ================= */}
      <Card className="overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
        <CardHeader className="border-b border-border/70 bg-[#F8FAFB] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#613399]">Curriculum Ownership</p>
              <CardTitle className="mt-0.5 font-display text-xl font-bold text-[#231651]">
                Assigned Courses &amp; Tracks
              </CardTitle>
              <CardDescription className="text-xs">
                Manage lessons, practical assignments, and publish readiness. View deep charts in{" "}
                <Link href="/instructor/analytics" className="font-semibold text-[#613399] hover:underline">
                  Instructor Analytics
                </Link>
                .
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" asChild className="min-h-10 rounded-xl text-xs">
                <Link href="/instructor/analytics">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild className="min-h-10 rounded-xl text-xs">
                <Link href="/instructor/courses">View All ({courses.length})</Link>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {courses.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 6).map((course) => (
                <div
                  key={course.id}
                  className="flex flex-col justify-between space-y-4 rounded-2xl border border-border bg-[#F8FAFB] p-4 transition-colors hover:border-[#613399]/50"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="line-clamp-2 font-display text-sm font-bold text-[#231651]">{course.title}</h2>
                      {getCourseStatusBadge(course)}
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{course.description}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{course.category}</span>
                      <span className="font-mono font-semibold text-[#231651]">
                        {course.enrollmentCount || 0} learners
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                      <Button variant="cta" size="sm" asChild className="min-h-10 flex-1 rounded-xl text-xs">
                        <Link href={`/instructor/courses/${course.id}/content`}>
                          <Edit className="h-3.5 w-3.5" />
                          Curriculum
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm" asChild className="min-h-10 rounded-xl text-xs">
                        <Link href={`/instructor/courses/${course.id}/edit`}>
                          <Settings className="h-3.5 w-3.5" />
                          Details
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm" asChild className="min-h-10 rounded-xl text-xs">
                        <Link href={`/courses/${course.slug}`}>
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center py-8 text-center">
              <img
                src="/images/illustrations/empty-courses.svg"
                alt="No courses authored yet"
                className="mb-4 h-28 w-44 object-contain"
              />
              <h2 className="font-display text-base font-bold text-[#231651]">Create Your First Course</h2>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Draft a structured curriculum with video walkthroughs, practical labs, and rubric assessments.
              </p>
              <Button asChild variant="cta" className="mt-4 min-h-11 rounded-xl">
                <Link href="/instructor/courses/new">
                  <Plus className="h-4 w-4" />
                  Create New Course
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
