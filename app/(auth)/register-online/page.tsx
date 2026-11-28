import { redirect } from "next/navigation"

export default function RegisterOnlineRedirectPage() {
  redirect("/register?programme=skill-acquisition")
}
