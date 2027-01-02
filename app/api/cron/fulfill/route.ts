import { NextResponse } from "next/server"
import { timingSafeEqual } from "node:crypto"
import { runFulfillment } from "@/lib/fulfillment"
export const maxDuration = 300
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  const supplied = req.headers.get("authorization") || ""
  const expected = "Bearer " + (secret || "")
  if (!secret || Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied),Buffer.from(expected))) return NextResponse.json({ error:"Unauthorized" },{status:401})
  try {
    const slug = await runFulfillment()
    return NextResponse.json({ processed:!!slug })
  } catch { return NextResponse.json({ error:"Job will retry" },{status:500}) }
}
