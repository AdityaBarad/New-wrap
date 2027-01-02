import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { finalizePayment, validSignature } from "@/lib/razorpay-server"

export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature, wrapSlug } = await req.json()
    if (typeof order !== "string" || typeof payment !== "string" ||
      !validSignature(order + "|" + payment, signature, process.env.RAZORPAY_KEY_SECRET))
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
    const result = await finalizePayment(order, payment, identity)
    if (result.wrapSlug !== wrapSlug) return NextResponse.json({ error: "Order does not match this wrap" }, { status: 400 })
    return NextResponse.json({ success: true, ...result })
  } catch { return NextResponse.json({ error: "Payment confirmation pending. Please contact support if charged." }, { status: 500 }) }
}
