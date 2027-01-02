import { serverDb } from "@/lib/server-db"

export async function ownsPaidWrap(slug: unknown, phone: string) {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(slug)) return false
  const db = serverDb()
  const { data: wrap, error } = await db.from("wraps").select("slug").eq("slug", slug).eq("phone", phone).maybeSingle()
  if (error || !wrap) return false
  const { data: payment, error: paymentError } = await db.from("payments").select("wrap_slug").eq("wrap_slug", slug).eq("status", "successful").limit(1).maybeSingle()
  return !paymentError && !!payment
}
