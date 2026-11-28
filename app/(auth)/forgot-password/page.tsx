"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"

export default function ForgotPasswordPage() {
  const { toast } = useToast()
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })

      const result = await res.json()
      if (!res.ok) {
        throw new Error(result.error || "Failed to send reset link")
      }

      setSuccess(true)
      toast({
        title: "Reset link sent",
        description: "If an account exists for this email, password reset instructions have been sent.",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send reset link. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="gap-0 overflow-hidden rounded-3xl border-border bg-card py-0 shadow-[var(--shadow-lifted)]">
      <div className="h-1.5 w-full bg-gradient-to-r from-[#231651] via-[#613399] to-[#D6FFF6]" />

      <CardHeader className="space-y-3 border-b border-border/70 bg-[#F8FAFB] px-6 py-6 sm:px-8">
        <Badge variant="lavender">Account Recovery</Badge>
        <div className="space-y-1">
          <CardTitle as="h1" className="font-display text-2xl font-extrabold text-[#231651]">Forgot your password?</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            {success
              ? "We have dispatched password reset instructions to your inbox."
              : "Enter your registered email address and we will send a secure reset link."}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="p-6 sm:p-8">
        {success ? (
          <div className="space-y-5">
            <Alert className="rounded-2xl border-[#0A5C4A]/25 bg-[#D6FFF6]/45 text-[#0A5C4A]">
              <CheckCircle2 className="h-4 w-4 text-[#0A5C4A]" />
              <AlertDescription className="text-[#0A5C4A]">
                Reset instructions sent to <strong>{email}</strong>. Please check your inbox and spam folder.
              </AlertDescription>
            </Alert>

            <div className="space-y-2.5">
              <Button variant="cta" size="lg" className="w-full" onClick={() => setSuccess(false)}>
                Send another link
              </Button>
              <Button variant="outline" size="lg" className="w-full" asChild>
                <Link href="/login">
                  <ArrowLeft className="h-4 w-4" />
                  Back to Sign In
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Email Address</Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <Button type="submit" variant="cta" size="lg" className="w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loading ? "Sending link..." : "Send Reset Link"}
              {!loading ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>

            <Button variant="ghost" className="w-full" asChild>
              <Link href="/login">
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
