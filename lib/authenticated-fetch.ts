import { auth } from "@/lib/firebase"

/** Send the current Firebase identity to our own API routes only. */
export async function authenticatedFetch(path: string, init: RequestInit = {}) {
  if (!path.startsWith("/api/") || path.startsWith("//")) throw new Error("Invalid API path")
  await auth.authStateReady()
  const user = auth.currentUser
  if (!user) throw new Error("Please verify your phone number again.")
  const token = await user.getIdToken()
  const headers = new Headers(init.headers)
  headers.set("Authorization", `Bearer ${token}`)
  return fetch(path, { ...init, headers })
}
