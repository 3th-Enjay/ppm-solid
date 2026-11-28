import { Suspense } from "react"
import VerifyOtpClient from "./verify-otp-client"
import { MotifLoadingState } from "@/components/brand/motifs"

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<MotifLoadingState label="Preparing email verification..." />}>
      <VerifyOtpClient />
    </Suspense>
  )
}
