"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Laptop,
  Loader2,
  Lock,
  Mail,
  Save,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ConnectedThinkingMotif, MotifLoadingState } from "@/components/brand/motifs"
import { UserAvatar } from "@/components/skillup/user-avatar"
import { useToast } from "@/hooks/use-toast"
import { buildProfileRouteQuery, parseProfileRouteState, type ProfileTab } from "@/lib/profile-route-state"
import { useAuthStore } from "@/lib/store"

interface ProgrammeRecord {
  id: string
  programmeName: string
  pathwayName: string | null
  deliveryArrangement: "hybrid" | "online"
  byolAcknowledged: boolean
  status: string
  overallProgress: number
  cohort: {
    id: string
    code: string
    name: string
    startDate: string
    endDate: string
  } | null
}

function StudentProfileContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { user, token, setAuth } = useAuthStore()
  const { toast } = useToast()

  const routeState = useMemo(() => parseProfileRouteState(searchParams), [searchParams])
  const [activeTab, setActiveTab] = useState<ProfileTab>(routeState.tab || "general")

  const [loadingProgrammes, setLoadingProgrammes] = useState(true)
  const [programmes, setProgrammes] = useState<ProgrammeRecord[]>([])
  const [studentCategory, setStudentCategory] = useState<"adult" | "minor">(
    ((user as { studentCategory?: string } | null)?.studentCategory === "minor" ? "minor" : "adult"),
  )
  const [guardianConsentStatus, setGuardianConsentStatus] = useState<string>(
    (user as { guardianConsentStatus?: string } | null)?.guardianConsentStatus || "not_applicable",
  )

  const [accountForm, setAccountForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phoneNumber: user?.studentProfile?.phoneNumber || "",
    whatsappNumber: user?.studentProfile?.whatsappNumber || "",
    currentAddress: user?.studentProfile?.currentAddress || "",
    bio: user?.bio || "",
    avatar: user?.avatar || "",
  })

  const [safeguardingForm, setSafeguardingForm] = useState({
    schoolName: (user as { schoolName?: string } | null)?.schoolName || "",
    guardianName: (user as { guardianName?: string } | null)?.guardianName || "",
    guardianEmail: (user as { guardianEmail?: string } | null)?.guardianEmail || "",
    guardianPhone: (user as { guardianPhone?: string } | null)?.guardianPhone || "",
  })

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [savingAccount, setSavingAccount] = useState(false)
  const [savingSafeguarding, setSavingSafeguarding] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [bannerMessage, setBannerMessage] = useState<string | null>(null)

  const authHeaders = useMemo(() => {
    return token ? { Authorization: `Bearer ${token}` } : undefined
  }, [token])

  useEffect(() => {
    if (routeState.tab) {
      setActiveTab(routeState.tab)
    } else if (routeState.setup === "complete" || routeState.success === "setup-complete") {
      setActiveTab("training")
      setBannerMessage("Your 3-step learning setup has been saved.")
    } else if (routeState.success === "profile-saved") {
      setActiveTab("general")
      setBannerMessage("Your account and contact details have been updated.")
    } else if (routeState.success === "password-updated") {
      setActiveTab("security")
      setBannerMessage("Your password has been updated securely.")
    }
  }, [routeState])

  useEffect(() => {
    if (!user) return
    setAccountForm({
      name: user.name || "",
      email: user.email || "",
      phoneNumber: user.studentProfile?.phoneNumber || "",
      whatsappNumber: user.studentProfile?.whatsappNumber || "",
      currentAddress: user.studentProfile?.currentAddress || "",
      bio: user.bio || "",
      avatar: user.avatar || "",
    })
    const ext = user as {
      studentCategory?: string
      guardianConsentStatus?: string
      schoolName?: string
      guardianName?: string
      guardianEmail?: string
      guardianPhone?: string
    }
    if (ext.studentCategory === "minor") setStudentCategory("minor")
    if (ext.guardianConsentStatus) setGuardianConsentStatus(ext.guardianConsentStatus)
    setSafeguardingForm({
      schoolName: ext.schoolName || "",
      guardianName: ext.guardianName || "",
      guardianEmail: ext.guardianEmail || "",
      guardianPhone: ext.guardianPhone || "",
    })
  }, [user])

  useEffect(() => {
    if (!user) return
    let cancelled = false

    async function loadProgrammes() {
      setLoadingProgrammes(true)
      try {
        const res = await fetch("/api/student/programmes", {
          headers: authHeaders,
          credentials: "include",
        })
        if (!res.ok || cancelled) return
        const data = await res.json()
        setProgrammes(data.enrolments || [])
        if (data.studentCategory === "minor" || data.studentCategory === "adult") {
          setStudentCategory(data.studentCategory)
        }
        if (data.guardianConsentStatus) {
          setGuardianConsentStatus(data.guardianConsentStatus)
        }
        if (data.schoolName) {
          setSafeguardingForm((prev) => ({ ...prev, schoolName: prev.schoolName || data.schoolName }))
        }
      } catch (err) {
        console.error("Failed to load student programmes for profile:", err)
      } finally {
        if (!cancelled) setLoadingProgrammes(false)
      }
    }

    void loadProgrammes()
    return () => {
      cancelled = true
    }
  }, [user?.id, authHeaders])

  const handleTabChange = (nextTab: string) => {
    const resolved = (nextTab as ProfileTab) || "general"
    setActiveTab(resolved)
    const query = buildProfileRouteQuery(searchParams, { tab: resolved, success: null, setup: null })
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (accountForm.name.trim().length < 2) {
      toast({
        title: "Invalid name",
        description: "Please enter your full name (at least 2 characters).",
        variant: "destructive",
      })
      return
    }

    setSavingAccount(true)
    setBannerMessage(null)

    try {
      const userRes = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(authHeaders || {}),
        },
        body: JSON.stringify({
          name: accountForm.name.trim(),
          bio: accountForm.bio.trim(),
          ...(accountForm.avatar.trim() ? { avatar: accountForm.avatar.trim() } : {}),
        }),
      })
      const userData = await userRes.json()
      if (!userRes.ok || !userData?.user) {
        throw new Error(userData?.error || "Unable to update account details.")
      }

      let latestUser = userData.user

      const hasContactUpdate =
        accountForm.phoneNumber.trim() || accountForm.whatsappNumber.trim() || accountForm.currentAddress.trim()

      if (hasContactUpdate) {
        const primaryDelivery = programmes[0]?.deliveryArrangement || "online"
        const profileRes = await fetch("/api/profile/setup", {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(authHeaders || {}),
          },
          body: JSON.stringify({
            phoneNumber: accountForm.phoneNumber.trim(),
            whatsappNumber: accountForm.whatsappNumber.trim(),
            currentAddress: accountForm.currentAddress.trim(),
            bio: accountForm.bio.trim(),
            deliveryArrangement: primaryDelivery,
            byolAcknowledged:
              primaryDelivery === "hybrid"
                ? Boolean(programmes[0]?.byolAcknowledged || (user as { byolAcknowledged?: boolean }).byolAcknowledged || true)
                : false,
            studentCategory,
            ...(studentCategory === "minor"
              ? {
                  schoolName: safeguardingForm.schoolName.trim(),
                  guardianName: safeguardingForm.guardianName.trim() || "Parent / Guardian",
                  guardianEmail: safeguardingForm.guardianEmail.trim() || user.email,
                  guardianPhone: safeguardingForm.guardianPhone.trim(),
                }
              : {}),
          }),
        })
        if (profileRes.ok) {
          const profileData = await profileRes.json()
          if (profileData?.user) {
            latestUser = { ...profileData.user, name: latestUser.name, avatar: latestUser.avatar }
          }
        }
      }

      setAuth(latestUser, token || "")
      setBannerMessage("Your account and contact details have been saved.")
      toast({
        title: "Profile saved",
        description: "Your account and contact details are up to date.",
      })
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err?.message || "Could not save profile changes.",
        variant: "destructive",
      })
    } finally {
      setSavingAccount(false)
    }
  }

  const handleSaveSafeguarding = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!safeguardingForm.guardianName.trim() || !safeguardingForm.guardianEmail.trim()) {
      toast({
        title: "Guardian details required",
        description: "Please provide both parent/guardian name and email address.",
        variant: "destructive",
      })
      return
    }

    setSavingSafeguarding(true)
    setBannerMessage(null)

    try {
      const primaryDelivery = programmes[0]?.deliveryArrangement || "online"
      const res = await fetch("/api/profile/setup", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(authHeaders || {}),
        },
        body: JSON.stringify({
          studentCategory: "minor",
          schoolName: safeguardingForm.schoolName.trim(),
          guardianName: safeguardingForm.guardianName.trim(),
          guardianEmail: safeguardingForm.guardianEmail.trim(),
          guardianPhone: safeguardingForm.guardianPhone.trim(),
          deliveryArrangement: primaryDelivery,
          byolAcknowledged: primaryDelivery === "hybrid" ? true : false,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || "Unable to update safeguarding details.")
      }

      setAuth(data.user, token || "")
      setBannerMessage("Parent/guardian safeguarding details saved and consent email dispatched.")
      toast({
        title: "Guardian consent email sent",
        description: `We sent a safeguarding verification link to ${safeguardingForm.guardianEmail.trim()}.`,
      })
    } catch (err: any) {
      toast({
        title: "Save failed",
        description: err?.message || "Unable to update safeguarding information.",
        variant: "destructive",
      })
    } finally {
      setSavingSafeguarding(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordForm.newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "New password must be at least 6 characters long.",
        variant: "destructive",
      })
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({
        title: "Passwords do not match",
        description: "Please confirm your new password identically.",
        variant: "destructive",
      })
      return
    }

    setSavingPassword(true)
    setBannerMessage(null)

    try {
      const res = await fetch("/api/users/password", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(authHeaders || {}),
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || "Failed to update password.")
      }

      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" })
      setBannerMessage("Your password has been updated securely.")
      toast({
        title: "Password updated",
        description: "Use your new password the next time you sign in.",
      })
    } catch (err: any) {
      toast({
        title: "Password update failed",
        description: err?.message || "Please verify your current password and try again.",
        variant: "destructive",
      })
    } finally {
      setSavingPassword(false)
    }
  }

  const primaryProgramme = programmes[0] || null
  const isHybrid = primaryProgramme?.deliveryArrangement === "hybrid"

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* ================= CLEAN PROFILE HEADER CARD ================= */}
      <Card className="relative overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-soft)]">
        <ConnectedThinkingMotif className="pointer-events-none absolute -right-8 -top-6 h-40 w-44 text-[#613399] opacity-15" />
        <CardContent className="relative z-10 flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar name={user?.name || "Student"} imageUrl={user?.avatar || null} size="lg" />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="lavender" className="text-xs">
                  {studentCategory === "minor" ? "Teen Scholar (13–18)" : "Adult Learner (18+)"}
                </Badge>
                <Badge variant={isHybrid ? "mint" : "outline"} className="text-xs">
                  {isHybrid ? "Hybrid · Enugu Centre" : "100% Online"}
                </Badge>
              </div>
              <h1 className="truncate font-display text-2xl font-extrabold text-[#231651]">
                {user?.name || "Student Profile"}
              </h1>
              <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link href="/welcome/student">Update Track</Link>
            </Button>
            <Button asChild variant="cta" size="sm" className="rounded-xl">
              <Link href="/courses">
                Explore Programmes
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {bannerMessage ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[#0A5C4A]/25 bg-[#D6FFF6]/60 px-4 py-3 text-sm font-medium text-[#0A5C4A]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{bannerMessage}</span>
        </div>
      ) : null}

      {/* ================= 3-TAB STUDENT PROFILE V2 ================= */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl border border-border bg-white p-1.5 shadow-[var(--shadow-soft)]">
          <TabsTrigger
            value="general"
            className="gap-1.5 rounded-xl py-2.5 text-xs font-semibold data-[state=active]:bg-[#231651] data-[state=active]:text-white sm:gap-2 sm:text-sm"
          >
            <UserIcon className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Account</span>
            <span className="hidden sm:inline">Account &amp; Contact</span>
          </TabsTrigger>
          <TabsTrigger
            value="training"
            className="gap-1.5 rounded-xl py-2.5 text-xs font-semibold data-[state=active]:bg-[#231651] data-[state=active]:text-white sm:gap-2 sm:text-sm"
          >
            <GraduationCap className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Academic</span>
            <span className="hidden sm:inline">Academic &amp; Safeguarding</span>
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="gap-1.5 rounded-xl py-2.5 text-xs font-semibold data-[state=active]:bg-[#231651] data-[state=active]:text-white sm:gap-2 sm:text-sm"
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">Security</span>
            <span className="hidden sm:inline">Security &amp; Password</span>
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: ACCOUNT & CONTACT */}
        <TabsContent value="general">
          <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardHeader>
              <CardTitle className="font-display text-lg font-bold text-[#231651]">Account &amp; Contact Details</CardTitle>
              <CardDescription>
                Keep your display name, WhatsApp contact, and short bio accurate for instructors and certificates.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveAccount} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="profile-name">Full Name</Label>
                    <Input
                      id="profile-name"
                      value={accountForm.name}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Your full name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-email">Email Address</Label>
                    <Input id="profile-email" value={accountForm.email} disabled readOnly className="bg-muted/50" />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="profile-phone">Phone Number</Label>
                    <Input
                      id="profile-phone"
                      type="tel"
                      value={accountForm.phoneNumber}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, phoneNumber: e.target.value }))}
                      placeholder="e.g. +234 803 000 0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-whatsapp">WhatsApp Number</Label>
                    <Input
                      id="profile-whatsapp"
                      type="tel"
                      value={accountForm.whatsappNumber}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, whatsappNumber: e.target.value }))}
                      placeholder="For cohort schedule reminders"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="profile-address">City &amp; State</Label>
                    <Input
                      id="profile-address"
                      value={accountForm.currentAddress}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, currentAddress: e.target.value }))}
                      placeholder="e.g. Enugu, Enugu State"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-avatar">Profile Photo URL (Optional)</Label>
                    <Input
                      id="profile-avatar"
                      type="url"
                      value={accountForm.avatar}
                      onChange={(e) => setAccountForm((prev) => ({ ...prev, avatar: e.target.value }))}
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profile-bio">Short Learner Bio</Label>
                  <Textarea
                    id="profile-bio"
                    rows={3}
                    value={accountForm.bio}
                    onChange={(e) => setAccountForm((prev) => ({ ...prev, bio: e.target.value }))}
                    placeholder="Share your learning goals, tech interests, or projects you want to build..."
                  />
                </div>

                <div className="flex justify-end border-t border-border/70 pt-4">
                  <Button type="submit" variant="cta" disabled={savingAccount} className="rounded-xl">
                    {savingAccount ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving Changes...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Account Details
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: ACADEMIC & SAFEGUARDING */}
        <TabsContent value="training" className="space-y-6">
          <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-display text-lg font-bold text-[#231651]">
                    Academic Track &amp; BYOL Status
                  </CardTitle>
                  <CardDescription>
                    Your active SkillUp programme, learning delivery mode, and laptop readiness.
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="outline" className="rounded-xl">
                  <Link href="/welcome/student">Adjust Track Preferences</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingProgrammes ? (
                <div className="py-4">
                  <MotifLoadingState label="Loading academic record..." />
                </div>
              ) : programmes.length > 0 ? (
                programmes.map((prog) => (
                  <div
                    key={prog.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-[#F8FAFB] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-sm font-bold text-[#231651]">
                          {prog.pathwayName || prog.programmeName}
                        </p>
                        {prog.cohort ? (
                          <span className="rounded bg-[#E8E3F5] px-2 py-0.5 font-mono text-xs font-semibold text-[#613399]">
                            {prog.cohort.code}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {prog.programmeName} &bull; Progress: {prog.overallProgress}%
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={prog.deliveryArrangement === "hybrid" ? "mint" : "lavender"}>
                        {prog.deliveryArrangement === "hybrid" ? "Hybrid · Enugu GRA" : "100% Online"}
                      </Badge>
                      {prog.deliveryArrangement === "hybrid" ? (
                        <Badge variant="outline" className="gap-1 text-xs">
                          <Laptop className="h-3 w-3 text-[#0A5C4A]" />
                          {prog.byolAcknowledged ? "BYOL Confirmed" : "BYOL Required"}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-border bg-[#F8FAFB] p-5 text-sm text-muted-foreground">
                  <p className="font-semibold text-[#231651]">No formal programme track selected yet</p>
                  <p className="mt-1 text-xs">
                    Use the 3-step learning setup to choose a Career Readiness Pathway or Skill Acquisition track.
                  </p>
                </div>
              )}

              <div className="flex items-start gap-3 rounded-2xl border border-[#0A5C4A]/20 bg-[#D6FFF6]/45 p-4 text-xs text-[#0A5C4A]">
                <Laptop className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Enugu Main Learning Centre BYOL Standard</p>
                  <p className="mt-0.5 leading-relaxed">
                    All physical hybrid workshops at 14 Garden Avenue, GRA, Enugu require a personal laptop (Core
                    i5/Ryzen 5+, 8GB RAM, 256GB SSD). Dedicated power and fibre Wi-Fi are provided at every desk.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#613399]" />
                  <div>
                    <CardTitle className="font-display text-lg font-bold text-[#231651]">
                      Learner Category &amp; Safeguarding
                    </CardTitle>
                    <CardDescription>
                      Age-appropriate safeguarding records for SkillUp Teens (13–18) and Adult learners (18+).
                    </CardDescription>
                  </div>
                </div>
                {studentCategory === "minor" ? (
                  <Badge variant={guardianConsentStatus === "approved" ? "mint" : "lavender"} className="capitalize">
                    Guardian Consent: {guardianConsentStatus.replace("_", " ")}
                  </Badge>
                ) : (
                  <Badge variant="mint">Adult Learner (18+)</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {studentCategory === "minor" ? (
                <form onSubmit={handleSaveSafeguarding} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="safeguarding-school">School Name</Label>
                      <Input
                        id="safeguarding-school"
                        value={safeguardingForm.schoolName}
                        onChange={(e) => setSafeguardingForm((prev) => ({ ...prev, schoolName: e.target.value }))}
                        placeholder="Secondary school name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="safeguarding-guardian-name">Parent / Guardian Full Name</Label>
                      <Input
                        id="safeguarding-guardian-name"
                        value={safeguardingForm.guardianName}
                        onChange={(e) => setSafeguardingForm((prev) => ({ ...prev, guardianName: e.target.value }))}
                        placeholder="Parent or guardian name"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="safeguarding-guardian-email">Parent / Guardian Email</Label>
                      <Input
                        id="safeguarding-guardian-email"
                        type="email"
                        value={safeguardingForm.guardianEmail}
                        onChange={(e) => setSafeguardingForm((prev) => ({ ...prev, guardianEmail: e.target.value }))}
                        placeholder="guardian@example.com"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="safeguarding-guardian-phone">Parent / Guardian Phone</Label>
                      <Input
                        id="safeguarding-guardian-phone"
                        type="tel"
                        value={safeguardingForm.guardianPhone}
                        onChange={(e) => setSafeguardingForm((prev) => ({ ...prev, guardianPhone: e.target.value }))}
                        placeholder="+234 800 000 0000"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end border-t border-border/70 pt-4">
                    <Button type="submit" variant="cta" disabled={savingSafeguarding} className="rounded-xl">
                      {savingSafeguarding ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Sending Consent Link...
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" />
                          Save &amp; Resend Guardian Consent Email
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="rounded-2xl border border-border bg-[#F8FAFB] p-4 text-sm text-muted-foreground">
                  <p className="font-semibold text-[#231651]">Adult Learner Account (18+)</p>
                  <p className="mt-1 text-xs leading-relaxed">
                    Parent or guardian safeguarding consent is not required for adult learners. If you registered under
                    the wrong age bracket, update your preference in{" "}
                    <Link href="/welcome/student" className="font-semibold text-[#613399] underline underline-offset-4">
                      3-Step Learning Setup
                    </Link>
                    .
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: SECURITY & PASSWORD */}
        <TabsContent value="security" className="space-y-6">
          <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardHeader>
              <CardTitle className="font-display text-lg font-bold text-[#231651]">Change Password</CardTitle>
              <CardDescription>
                Choose a strong password of at least 6 characters to keep your student account protected.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdatePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="current-password">Current Password</Label>
                  <div className="relative">
                    <Input
                      id="current-password"
                      type={showCurrentPassword ? "text" : "password"}
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
                      required
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((v) => !v)}
                      aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <div className="relative">
                      <Input
                        id="new-password"
                        type={showNewPassword ? "text" : "password"}
                        value={passwordForm.newPassword}
                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
                        required
                        minLength={6}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm New Password</Label>
                    <div className="relative">
                      <Input
                        id="confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                        required
                        minLength={6}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-border/70 pt-4">
                  <Button type="submit" variant="cta" disabled={savingPassword} className="rounded-xl">
                    {savingPassword ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Updating Password...
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" />
                        Update Password
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-border bg-card shadow-[var(--shadow-soft)]">
            <CardContent className="flex flex-col justify-between gap-3 p-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#231651]">Session &amp; Email Verification</p>
                <p>
                  Your SkillUp session is secured with encrypted HttpOnly cookies. Email verification status:{" "}
                  <strong className="text-[#0A5C4A]">{user?.emailVerified ? "Verified" : "Active"}</strong>.
                </p>
              </div>
              <Badge variant="mint" className="shrink-0">
                <ShieldCheck className="h-3.5 w-3.5" />
                Protected Session
              </Badge>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center p-6">
          <MotifLoadingState label="Loading your student profile..." />
        </div>
      }
    >
      <StudentProfileContent />
    </Suspense>
  )
}
