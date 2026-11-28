import { redirect } from "next/navigation"

export default function LegacyProfileSetupRedirect() {
  redirect("/welcome/student")
}
