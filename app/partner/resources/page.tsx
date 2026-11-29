"use client"

import { useEffect, useState } from "react"
import { Copy, ExternalLink, FolderKanban } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MotifLoadingState } from "@/components/brand/motifs"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "@/lib/store"

const BUILTIN_COPY_TEMPLATES = [
  {
    id: "builtin-wa-1",
    title: "WhatsApp Broadcast — Skill Acquisition (₦50,000)",
    category: "copy_script",
    description: "Ready-to-send WhatsApp message highlighting practical Skill Acquisition courses.",
    copyText:
      "Ready to learn practical AI, Software Development, Digital Marketing, Graphic Design, or Video Editing? Join SkillUp Digitech Academy for hands-on project training (₦50,000 per Skill Acquisition course). Register directly with my official link: {{REFERRAL_LINK}}",
  },
  {
    id: "builtin-wa-2",
    title: "WhatsApp / LinkedIn Post — Career Readiness (₦150,000)",
    category: "copy_script",
    description: "Promotes 12-week packaged Career Readiness pathways with 50%/50% instalment flexibility.",
    copyText:
      "Build real portfolio projects in AI Engineering, Software Engineering, or Social Media Management with SkillUp Digitech Academy's Career Readiness Programme (₦150,000 fixed fee, 2-instalment option available). Start your registration here: {{REFERRAL_LINK}}",
  },
]

export default function PartnerResourcesPage() {
  const { token } = useAuthStore()
  const { toast } = useToast()
  const [loading, setLoading] = useState(true)
  const [referralUrl, setReferralUrl] = useState("https://skillup-digitech.com.ng/register")
  const [resources, setResources] = useState<any[]>([])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/partner/resources", {
          credentials: "include",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || "Failed to load marketing resources")
        if (json.referralUrl) setReferralUrl(json.referralUrl)
        setResources(json.resources || [])
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" })
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [token, toast])

  if (loading) {
    return (
      <div className="p-6 md:p-8">
        <MotifLoadingState label="Loading marketing kit..." />
      </div>
    )
  }

  const allItems = [...resources, ...BUILTIN_COPY_TEMPLATES]

  return (
    <div className="space-y-6 p-4 md:p-8">
      <Card className="border-[#E8E3F5]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg text-[#150C33]">
            <FolderKanban className="h-5 w-5 text-[#613399]" />
            Approved Partner Marketing Kit
          </CardTitle>
          <CardDescription>
            Share official SkillUp Digitech brochures, flyers, and approved copy pre-tagged with your referral link.
            Official brand assets must not be altered and unauthorised discounts may not be offered.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {allItems.map((item) => {
            const resolvedCopy = (item.copyText || "").replace(/\{\{REFERRAL_LINK\}\}/g, referralUrl)
            return (
              <Card key={item.id} className="border-[#E8E3F5] bg-[#F8FAFB]">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="lavender" className="capitalize">
                      {String(item.category || "resource").replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <CardTitle className="text-base text-[#150C33]">{item.title}</CardTitle>
                  {item.description ? <CardDescription className="text-xs">{item.description}</CardDescription> : null}
                </CardHeader>
                <CardContent className="space-y-3">
                  {resolvedCopy ? (
                    <div className="rounded-xl border border-[#E8E3F5] bg-white p-3 text-xs leading-relaxed text-[#150C33]">
                      {resolvedCopy}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {resolvedCopy ? (
                      <Button
                        size="sm"
                        variant="cta"
                        onClick={async () => {
                          await navigator.clipboard.writeText(resolvedCopy)
                          toast({ title: "Copy + Referral Link Copied!" })
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copy With My Link
                      </Button>
                    ) : null}
                    {item.fileUrl ? (
                      <Button size="sm" variant="outline" asChild>
                        <a href={item.fileUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Download Asset
                        </a>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
