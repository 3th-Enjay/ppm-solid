"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowRight, BookOpen, Clock, Play } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { MotifLoadingState } from "@/components/brand/motifs"
import { useAuthStore } from "@/lib/store"
import type { Course, Enrollment } from "@/lib/types"
import { formatDuration } from "@/lib/utils/format"

export default function MyCoursesPage() {
  const { user, token } = useAuthStore()
  const [enrollments, setEnrollments] = useState<(Enrollment & { course: Course | undefined })[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const loadEnrollments = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/enrollments?userId=${user.id}`, {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const data = await res.json()
        setEnrollments(data.enrollments || [])
      } catch (error) {
        console.error("Failed to load enrollments:", error)
        setEnrollments([])
      } finally {
        setLoading(false)
      }
    }
    void loadEnrollments()
  }, [user, token])

  const activeCount = useMemo(
    () => enrollments.filter((item) => item.status === "active" || (item.progress || 0) < 100).length,
    [enrollments],
  )
  const completedCount = useMemo(
    () => enrollments.filter((item) => item.status === "completed" || item.progress === 100).length,
    [enrollments],
  )

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <Badge variant="lavender" className="text-xs font-bold uppercase tracking-wider">
            Learning Workspace
          </Badge>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
            My Courses
          </h1>
          <p className="text-sm text-muted-foreground">
            Resume your lessons, complete practical assignments, and track progress toward certification.
          </p>
        </div>
        <Button variant="outline" asChild className="self-start rounded-xl sm:self-auto">
          <Link href="/courses">
            Browse Catalog
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <MotifLoadingState label="Loading your enrolled courses..." />
        </div>
      ) : enrollments.length > 0 ? (
        <>
          <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">In Progress</p>
                  <p className="font-display text-xl font-extrabold text-[#231651]">{activeCount}</p>
                </div>
                <div className="h-8 w-px bg-border" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Completed</p>
                  <p className="font-display text-xl font-extrabold text-[#0A5C4A]">{completedCount}</p>
                </div>
              </div>
              <Button variant="cta" size="sm" asChild className="self-start rounded-xl sm:self-auto">
                <Link href="/dashboard/certificates">View Certificates</Link>
              </Button>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enrollment) => {
              const isFreeFoundation =
                (enrollment.course as { isFoundationCourse?: boolean } | undefined)?.isFoundationCourse ||
                enrollment.course?.price?.NGN === 0
              const thumbSrc =
                enrollment.course?.thumbnail && !enrollment.course.thumbnail.includes("placeholder")
                  ? enrollment.course.thumbnail
                  : "/images/courses/frontend-dev.png"

              return (
                <Card
                  key={enrollment.id}
                  className="flex flex-col overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)] transition-all hover:border-[#613399]/50"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#150C33]">
                    <img
                      src={thumbSrc}
                      alt={enrollment.course?.title || "Enrolled course"}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                      {isFreeFoundation ? (
                        <Badge variant="mint" className="text-[10px] font-bold uppercase tracking-wider shadow-sm">
                          Free Foundation
                        </Badge>
                      ) : (
                        <span />
                      )}
                      <span className="rounded-lg bg-[#150C33]/85 px-2.5 py-1 font-mono text-xs font-semibold text-[#D6FFF6] backdrop-blur-sm">
                        {enrollment.progress}% done
                      </span>
                    </div>
                  </div>
                  <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                    <div className="space-y-2">
                      <h2 className="line-clamp-2 font-display text-base font-bold text-[#231651]">
                        {enrollment.course?.title || "SkillUp Course"}
                      </h2>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 text-[#613399]" />
                        <span>
                          {formatDuration(enrollment.course?.totalDuration || 0)} &bull;{" "}
                          {enrollment.course?.level || "Structured Track"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Progress value={enrollment.progress} className="h-2 rounded-full" />
                      <Button variant="cta" className="w-full rounded-xl text-xs" asChild>
                        <Link href={`/dashboard/courses/${enrollment.courseId}/learn`}>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          {enrollment.progress === 0 ? "Start Course" : "Continue Learning"}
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
            <img
              src="/images/illustrations/empty-courses.svg"
              alt="No enrolled courses yet"
              className="mb-4 h-36 w-52 object-contain"
            />
            <h2 className="font-display text-xl font-bold text-[#231651]">No Enrolled Courses Yet</h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Explore our Career Readiness Pathways and Skill Acquisition tracks—or start today with our free Basic AI
              101 and Basic Digital Literacy courses.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Button asChild variant="cta" className="rounded-xl">
                <Link href="/courses">
                  <BookOpen className="h-4 w-4" />
                  Browse Programmes
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/welcome/student">Complete 3-Step Setup</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
