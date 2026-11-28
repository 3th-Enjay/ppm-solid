"use client"

import { useEffect, useState } from "react"
import { Award, Ban, BookOpen, CheckCircle, Mail, Search, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthStore } from "@/lib/store"
import type { Course, Enrollment, User } from "@/lib/types"
import { formatDate } from "@/lib/utils/format"

export default function AdminStudentsPage() {
  const { token } = useAuthStore()
  const [students, setStudents] = useState<User[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [filteredStudents, setFilteredStudents] = useState<User[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [coursesById, setCoursesById] = useState<Record<string, Course>>({})
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        const authHeader = token ? { Authorization: `Bearer ${token}` } : undefined
        const [studentsRes, enrollmentsRes, coursesRes] = await Promise.all([
          fetch("/api/users?role=student", { credentials: "include", headers: authHeader }),
          fetch("/api/enrollments?all=true", { credentials: "include", headers: authHeader }),
          fetch("/api/courses?includeDrafts=true", { credentials: "include", headers: authHeader }),
        ])

        const studentsData = studentsRes.ok ? await studentsRes.json() : { users: [] }
        const enrollmentsData = enrollmentsRes.ok ? await enrollmentsRes.json() : { enrollments: [] }
        const coursesData = coursesRes.ok ? await coursesRes.json() : { courses: [] }

        const allStudents = studentsData.users || []
        setStudents(allStudents)
        setFilteredStudents(allStudents)
        setEnrollments(enrollmentsData.enrollments || [])

        const map: Record<string, Course> = {}
        for (const course of coursesData.courses || []) {
          map[course.id] = course
        }
        setCoursesById(map)
      } catch (error) {
        console.error("Failed to load students:", error)
        setStudents([])
        setFilteredStudents([])
      }
    }

    void loadData()
  }, [token])

  useEffect(() => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      const filtered = students.filter(
        (student) =>
          student.name.toLowerCase().includes(q) ||
          student.email.toLowerCase().includes(q) ||
          student.studentProfile?.phoneNumber?.toLowerCase().includes(q) ||
          student.studentProfile?.whatsappNumber?.toLowerCase().includes(q) ||
          student.studentProfile?.currentRoleOrField?.toLowerCase().includes(q),
      )
      setFilteredStudents(filtered)
    } else {
      setFilteredStudents(students)
    }
  }, [searchQuery, students])

  const getStudentEnrollments = (userId: string) => enrollments.filter((e) => e.userId === userId)

  const getCompletedCourses = (userId: string) =>
    enrollments.filter((e) => e.userId === userId && e.progress === 100).length

  const toggleStudentStatus = async (userId: string) => {
    const student = students.find((s) => s.id === userId)
    if (!student) return
    const newStatus = student.status === "active" ? "suspended" : "active"
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) throw new Error("Failed to update user")
      setStudents((prev) => prev.map((s) => (s.id === userId ? { ...s, status: newStatus } : s)))
    } catch (error) {
      console.error("Failed to update student:", error)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      <div className="space-y-1.5">
        <Badge variant="lavender" className="text-xs font-bold uppercase tracking-wider">
          Learner Directory
        </Badge>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#231651] sm:text-3xl">
          Student Management
        </h1>
        <p className="text-sm text-muted-foreground">
          View student accounts, enrolment progress, Enugu BYOL status, and safeguarding records.
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Label htmlFor="admin-students-search" className="sr-only">
          Search students by name, email, or phone
        </Label>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="admin-students-search"
          placeholder="Search students by name, email, or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-5">
            <div className="font-display text-2xl font-extrabold text-[#231651]">{students.length}</div>
            <p className="text-xs font-semibold text-muted-foreground">Total Students</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-5">
            <div className="font-display text-2xl font-extrabold text-[#0A5C4A]">
              {students.filter((s) => s.status === "active").length}
            </div>
            <p className="text-xs font-semibold text-muted-foreground">Active Students</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-5">
            <div className="font-display text-2xl font-extrabold text-[#613399]">{enrollments.length}</div>
            <p className="text-xs font-semibold text-muted-foreground">Total Enrolments</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-[var(--shadow-soft)]">
          <CardContent className="p-5">
            <div className="font-display text-2xl font-extrabold text-[#231651]">
              {students.filter((s) => s.studentProfile).length}
            </div>
            <p className="text-xs font-semibold text-muted-foreground">Completed Profiles</p>
          </CardContent>
        </Card>
      </div>

      {/* Students List */}
      <div className="space-y-4">
        {filteredStudents.map((student) => {
          const studentEnrollments = getStudentEnrollments(student.id)
          const completedCourses = getCompletedCourses(student.id)
          const ext = student as { studentCategory?: string; guardianConsentStatus?: string; byolAcknowledged?: boolean }

          return (
            <Card key={student.id} className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
              <CardContent className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="flex min-w-0 flex-1 gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8E3F5] font-display text-lg font-extrabold text-[#231651]">
                      {student.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-base font-bold text-[#231651]">{student.name}</h2>
                        <Badge variant={student.status === "active" ? "mint" : "destructive"} className="capitalize">
                          {student.status}
                        </Badge>
                        {ext.studentCategory === "minor" ? (
                          <Badge variant="lavender">Teen (13–18)</Badge>
                        ) : null}
                      </div>

                      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{student.email}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-4 text-xs sm:text-sm">
                        <div>
                          <div className="mb-0.5 flex items-center gap-1.5 text-muted-foreground">
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>Courses</span>
                          </div>
                          <div className="font-semibold text-[#231651]">{studentEnrollments.length}</div>
                        </div>
                        <div>
                          <div className="mb-0.5 flex items-center gap-1.5 text-muted-foreground">
                            <Award className="h-3.5 w-3.5" />
                            <span>Completed</span>
                          </div>
                          <div className="font-semibold text-[#0A5C4A]">{completedCourses}</div>
                        </div>
                        <div>
                          <div className="mb-0.5 text-muted-foreground">Joined</div>
                          <div className="font-semibold text-[#231651]">{formatDate(student.createdAt)}</div>
                        </div>
                      </div>

                      {student.studentProfile ? (
                        <div className="mt-3 flex flex-wrap gap-2 text-xs">
                          <Badge variant="lavender" className="uppercase">
                            {student.studentProfile.trainingMode === "onsite" ? "Hybrid · Enugu" : "100% Online"}
                          </Badge>
                          {ext.byolAcknowledged ? <Badge variant="mint">BYOL Confirmed</Badge> : null}
                          {student.studentProfile.phoneNumber ? (
                            <Badge variant="outline">{student.studentProfile.phoneNumber}</Badge>
                          ) : null}
                        </div>
                      ) : (
                        <p className="mt-3 text-xs text-muted-foreground">No onboarding profile submitted yet.</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedStudent(student)}
                      disabled={!student.studentProfile}
                      className="rounded-xl"
                    >
                      View Record
                    </Button>
                    <Button
                      variant={student.status === "active" ? "destructive" : "cta"}
                      size="sm"
                      onClick={() => toggleStudentStatus(student.id)}
                      className="rounded-xl"
                    >
                      {student.status === "active" ? (
                        <>
                          <Ban className="h-3.5 w-3.5" />
                          Suspend
                        </>
                      ) : (
                        <>
                          <CheckCircle className="h-3.5 w-3.5" />
                          Activate
                        </>
                      )}
                    </Button>
                    <Button variant="outline" size="sm" asChild className="rounded-xl">
                      <a href={`mailto:${student.email}`}>
                        <Mail className="h-3.5 w-3.5" />
                        Email
                      </a>
                    </Button>
                  </div>
                </div>

                {studentEnrollments.length > 0 && (
                  <div className="mt-4 border-t border-border/70 pt-4">
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">Enrolled Courses</p>
                    <div className="flex flex-wrap gap-2">
                      {studentEnrollments.map((enrollment) => {
                        const course = coursesById[enrollment.courseId]
                        return course ? (
                          <Badge key={enrollment.id} variant="outline">
                            {course.title} ({enrollment.progress}%)
                          </Badge>
                        ) : null
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {filteredStudents.length === 0 && (
        <Card className="rounded-3xl border-border">
          <CardContent className="p-10 text-center">
            <Users className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h2 className="font-display text-lg font-bold text-[#231651]">No students found</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {searchQuery ? "Try adjusting your search terms." : "No students have registered yet."}
            </p>
          </CardContent>
        </Card>
      )}

      <Dialog open={Boolean(selectedStudent)} onOpenChange={(open) => !open && setSelectedStudent(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-[#231651]">Student Onboarding Record</DialogTitle>
            <DialogDescription>
              Verified learner contact, delivery mode, BYOL readiness, and safeguarding details.
            </DialogDescription>
          </DialogHeader>
          {selectedStudent?.studentProfile ? (
            <div className="space-y-4 text-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Full Name</p>
                  <p className="font-semibold text-[#231651]">{selectedStudent.name}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-semibold">{selectedStudent.email}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Phone Number</p>
                  <p className="font-semibold">{selectedStudent.studentProfile.phoneNumber || "Not provided"}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">WhatsApp Number</p>
                  <p className="font-semibold">{selectedStudent.studentProfile.whatsappNumber || "Not provided"}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Learner Category</p>
                  <p className="font-semibold capitalize">
                    {(selectedStudent as { studentCategory?: string }).studentCategory === "minor"
                      ? "Teen Scholar (13–18)"
                      : "Adult Learner (18+)"}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Current Role / Background</p>
                  <p className="font-semibold">{selectedStudent.studentProfile.currentRoleOrField || "Learner"}</p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Delivery Mode</p>
                  <p className="font-semibold">
                    {selectedStudent.studentProfile.trainingMode === "onsite"
                      ? "Hybrid (Enugu Main Learning Centre)"
                      : "100% Online"}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">BYOL Hardware Standard</p>
                  <p className="font-semibold">
                    {(selectedStudent as { byolAcknowledged?: boolean }).byolAcknowledged
                      ? "Acknowledged"
                      : "Not Required / Pending"}
                  </p>
                </div>
              </div>

              {selectedStudent.studentProfile.currentAddress ? (
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">City / Address</p>
                  <p className="font-semibold">{selectedStudent.studentProfile.currentAddress}</p>
                </div>
              ) : null}

              {selectedStudent.studentProfile.trainingInterest ? (
                <div className="rounded-xl border p-3">
                  <p className="text-xs text-muted-foreground">Primary Track Interest</p>
                  <p className="font-semibold">{selectedStudent.studentProfile.trainingInterest}</p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">No onboarding profile found.</div>
          )}
          <DialogFooter>
            <Button variant="cta" onClick={() => setSelectedStudent(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
