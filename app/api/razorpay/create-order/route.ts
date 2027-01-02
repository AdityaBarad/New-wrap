import { withinLimit } from "@/lib/rate-limit"
import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"
import { razorpayApi } from "@/lib/razorpay-server"

export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { planName, wrapSlug } = await req.json()
    if (!["basic","elite"].includes(planName) || typeof wrapSlug !== "string")
      return NextResponse.json({ error: "Invalid order" }, { status: 400 })
    if (!await withinLimit('order:' + identity.uid, 3600, 20)) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 })
    const db = serverDb()
    const { data: wrap, error: wrapError } = await db.from("wraps").select("slug,status").eq("slug", wrapSlug).eq("phone", identity.phone).single()
    if (wrapError || !wrap) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const { data: plan, error } = await db.from("plans").select("id,price").eq("name", planName).single()
    const amount = Math.round(Number(plan?.price) * 100)
    if (error || !plan || !Number.isSafeInteger(amount) || amount <= 0) return NextResponse.json({ error: "Invalid plan" }, { status: 400 })
    const order = await razorpayApi("orders", { amount, currency: "INR", receipt: randomUUID(),
      notes: { wrap_slug: wrapSlug, plan_id: plan.id, uid: identity.uid } })
    return NextResponse.json({ order, planId: plan.id })
  } catch { return NextResponse.json({ error: "Failed to create order" }, { status: 500 }) }
}
