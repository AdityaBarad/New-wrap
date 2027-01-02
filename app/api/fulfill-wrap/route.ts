import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { ownsPaidWrap } from "@/lib/paid-wrap"
import { runFulfillment } from "@/lib/fulfillment"
import { serverDb } from "@/lib/server-db"
export const maxDuration = 300
export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { slug } = await req.json()
    if (!await ownsPaidWrap(slug,identity.phone)) return NextResponse.json({ error:"Forbidden" },{status:403})
    try { await runFulfillment(slug) } catch { /* The persisted job can be retried by the customer or an administrator. */ }
    const { data } = await serverDb().from("wraps").select("status,is_active").eq("slug",slug).single()
    return NextResponse.json({ ready:data?.status === "generated", active:data?.is_active === true })
  } catch { return NextResponse.json({ error:"Unable to check order" },{status:500}) }
}
