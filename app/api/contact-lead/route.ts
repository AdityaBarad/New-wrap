import { NextResponse } from "next/server"
import { serverDb } from "@/lib/server-db"
import { withinLimit } from "@/lib/rate-limit"

export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin")
    if (!origin || new URL(origin).host !== new URL(req.url).host)
      return NextResponse.json({ error: "Invalid origin" }, { status: 403 })
    const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim()
    if (!await withinLimit("contact-lead:" + ip, 900, 10))
      return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 })
    const { name, phone } = await req.json()
    if (typeof name !== "string" || !name.trim() || name.trim().length > 120 ||
        typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone))
      return NextResponse.json({ error: "Invalid contact details" }, { status: 400 })
    const { error } = await serverDb().from("unverified_contact_leads").insert({ name: name.trim(), phone })
    if (error) throw error
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: "Could not save contact details. Please try again." }, { status: 503 })
  }
}
