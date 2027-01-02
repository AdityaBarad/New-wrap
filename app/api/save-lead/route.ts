import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"

export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { name } = await req.json()
    if (typeof name !== "string" || !name.trim() || name.length > 120)
      return NextResponse.json({ error: "Valid name required" }, { status: 400 })
    const { error } = await serverDb().from("users").upsert({ phone: identity.phone, name: name.trim() }, { onConflict: "phone" })
    if (error) throw error
    return NextResponse.json({ success: true })
  } catch { return NextResponse.json({ error: "Failed to save lead" }, { status: 500 }) }
}
