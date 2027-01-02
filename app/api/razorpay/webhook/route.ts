import { NextResponse } from "next/server"
import { finalizePayment, validSignature } from "@/lib/razorpay-server"

export async function POST(req: Request) {
  const raw = await req.text()
  if (!validSignature(raw, req.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET))
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  try {
    const event = JSON.parse(raw)
    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity
      await finalizePayment(payment.order_id, payment.id)
    }
    return NextResponse.json({ received: true })
  } catch { return NextResponse.json({ error: "Retry required" }, { status: 500 }) }
}
