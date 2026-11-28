"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Award, BookOpen, CheckCircle2, Clock, Download, ExternalLink, ShieldCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MotifCertificateBorder, MotifLoadingState } from "@/components/brand/motifs"
import { useToast } from "@/hooks/use-toast"
import { getAcademyName } from "@/lib/brand-config"
import { useAuthStore } from "@/lib/store"
import type { Certificate, Enrollment } from "@/lib/types"

type CertificateWithCourse = Certificate & {
  course?: {
    id: string
    title: string
    slug: string
    thumbnail?: string
    level?: string
  }
}

export default function CertificatesPage() {
  const { toast } = useToast()
  const { user, token } = useAuthStore()
  const [certificates, setCertificates] = useState<CertificateWithCourse[]>([])
  const [enrollments, setEnrollments] = useState<
    (Enrollment & { course?: { id: string; title: string; slug: string } })[]
  >([])
  const [loading, setLoading] = useState(true)
  const [requestingCourseId, setRequestingCourseId] = useState<string | null>(null)

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }, [token])

  const loadData = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const [certificatesRes, enrollmentsRes] = await Promise.all([
        fetch("/api/certificates", { headers: authHeaders, credentials: "include" }),
        fetch(`/api/enrollments?userId=${user.id}`, { headers: authHeaders, credentials: "include" }),
      ])

      const certificatesData = certificatesRes.ok ? await certificatesRes.json() : { certificates: [] }
      const enrollmentsData = enrollmentsRes.ok ? await enrollmentsRes.json() : { enrollments: [] }

      setCertificates(certificatesData.certificates || [])
      setEnrollments(enrollmentsData.enrollments || [])
    } catch (error) {
      console.error("Failed to load certificates page:", error)
    } finally {
      setLoading(false)
    }
  }, [authHeaders, user])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleClaimCertificate = async (courseId: string) => {
    setRequestingCourseId(courseId)
    try {
      const res = await fetch("/api/certificates/issue", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(authHeaders || {}),
        },
        body: JSON.stringify({ courseId }),
      })

      const data = await res.json()
      if (!res.ok || !data.cleared) {
        const issues = data.missingRequirements?.join(" ") || data.error || "Clearance requirements not met."
        toast({
          title: "Clearance Incomplete",
          description: issues,
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Certificate Issued",
        description: "Your verified credential has been officially generated and registered.",
      })

      void loadData()
    } catch (err: any) {
      toast({
        title: "Clearance Evaluation Failed",
        description: err.message,
        variant: "destructive",
      })
    } finally {
      setRequestingCourseId(null)
    }
  }

  const completedWithoutCertificate = useMemo(() => {
    const certificateCourseIds = new Set(certificates.map((certificate) => certificate.courseId))
    return enrollments.filter(
      (enrollment) =>
        (enrollment.status === "completed" || enrollment.progress === 100) &&
        !certificateCourseIds.has(enrollment.courseId),
    )
  }, [certificates, enrollments])

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <Badge variant="lavender" className="text-xs font-bold uppercase tracking-wider">
            Academic Credentials
          </Badge>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
            Verified Certificates
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Review your earned SkillUp credentials, share public verification links with employers, and download
            diplomas for your portfolio.
          </p>
        </div>
        <Button variant="outline" asChild className="self-start rounded-xl sm:self-auto">
          <Link href="/verify">
            <ShieldCheck className="h-4 w-4 text-[#0A5C4A]" />
            Public Verification Portal
          </Link>
        </Button>
      </div>

      {/* KPI Summary Strip */}
      <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
        <CardContent className="grid gap-4 p-5 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Certificates Earned</p>
            <p className="font-display text-3xl font-extrabold text-[#231651]">
              {loading ? "—" : certificates.length}
            </p>
            <p className="text-xs text-muted-foreground">Issued by {getAcademyName()}</p>
          </div>

          <div className="space-y-1 border-t border-border/60 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Awaiting Clearance</p>
            <p className="font-display text-3xl font-extrabold text-[#613399]">
              {loading ? "—" : completedWithoutCertificate.length}
            </p>
            <p className="text-xs text-muted-foreground">Completed courses ready for clearance check</p>
          </div>

          <div className="space-y-1 border-t border-border/60 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Verification Engine</p>
            <p className="flex items-center gap-2 font-display text-2xl font-extrabold text-[#0A5C4A]">
              <ShieldCheck className="h-6 w-6" />
              Active
            </p>
            <p className="text-xs text-muted-foreground">Tamper-evident public verification codes</p>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex min-h-[35vh] items-center justify-center">
          <MotifLoadingState label="Retrieving your verified academic credentials..." />
        </div>
      ) : certificates.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {certificates.map((certificate) => (
            <div
              key={certificate.id}
              className="relative overflow-hidden rounded-3xl border border-[#613399]/25 bg-card shadow-[var(--shadow-soft)]"
            >
              <MotifCertificateBorder className="pointer-events-none absolute inset-0 h-full w-full text-[#613399]" />
              <div className="relative z-10 flex h-full flex-col justify-between space-y-5 p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <Badge variant="mint" className="font-mono text-[11px]">
                      Verified Diploma
                    </Badge>
                    <h2 className="truncate font-display text-lg font-extrabold text-[#231651]">
                      {certificate.course?.title || "SkillUp Technical Certificate"}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Issued{" "}
                      {new Date(certificate.issuedAt).toLocaleDateString("en-NG", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8E3F5] text-[#613399]">
                    <Award className="h-6 w-6" />
                  </div>
                </div>

                <div className="space-y-1.5 rounded-2xl border border-border bg-[#F8FAFB] p-3.5 font-mono text-xs">
                  <div className="flex items-center justify-between gap-2 text-muted-foreground">
                    <span>Verification ID</span>
                    <span className="select-all font-bold text-[#231651]">{certificate.verificationCode}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] font-sans font-semibold text-[#0A5C4A]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Publicly verifiable via skillupdigitech.com/verify</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="cta" className="rounded-xl text-xs">
                    <Link href={`/verify/${certificate.verificationCode}`}>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verify Credential
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
                    <a href={certificate.certificateUrl} target="_blank" rel="noreferrer">
                      <Download className="h-3.5 w-3.5" />
                      Download Diploma
                    </a>
                  </Button>
                  {certificate.course?.slug ? (
                    <Button asChild variant="ghost" size="sm" className="rounded-xl text-xs">
                      <Link href={`/courses/${certificate.course.slug}`}>
                        <ExternalLink className="h-3.5 w-3.5" />
                        Course Details
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="flex flex-col items-center p-10 text-center">
            <img
              src="/images/illustrations/empty-certificates.svg"
              alt="No certificates earned yet"
              className="mb-4 h-36 w-52 object-contain"
            />
            <h2 className="font-display text-xl font-bold text-[#231651]">No Certificates Earned Yet</h2>
            <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
              Complete all course modules, graded assessments, and your capstone deliverable to unlock a publicly
              verifiable SkillUp diploma.
            </p>
            <Button asChild variant="cta" className="mt-5 rounded-xl">
              <Link href="/dashboard/courses">
                <BookOpen className="h-4 w-4" />
                Go to My Courses
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && completedWithoutCertificate.length > 0 ? (
        <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 font-display text-base font-bold text-[#231651]">
              <Clock className="h-4 w-4 text-[#613399]" />
              Completed Courses Ready for Graduation Clearance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {completedWithoutCertificate.map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-display text-sm font-bold text-[#231651]">
                    {enrollment.course?.title || enrollment.courseId}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    All lessons finished (100% progress). Run final graduation clearance to issue your certificate.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <Badge variant="lavender">Pending Clearance</Badge>
                  <Button
                    size="sm"
                    variant="cta"
                    className="h-9 rounded-xl text-xs"
                    disabled={requestingCourseId === enrollment.courseId}
                    onClick={() => handleClaimCertificate(enrollment.courseId)}
                  >
                    {requestingCourseId === enrollment.courseId ? "Evaluating..." : "Claim Certificate"}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
