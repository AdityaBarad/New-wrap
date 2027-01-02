import { createHmac, timingSafeEqual } from "node:crypto"
import { serverDb } from "@/lib/server-db"

export function validSignature(message: string, signature: unknown, secret: string | undefined) {
  if (!secret || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false
  const expected = createHmac("sha256", secret).update(message).digest()
  return timingSafeEqual(expected, Buffer.from(signature, "hex"))
}
export async function razorpayApi(path: string, body?: unknown) {
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET
  if (!id || !secret) throw new Error("Payment provider not configured")
  const res = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64"), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(15000)
  })
  if (!res.ok) throw new Error("Payment provider request failed")
  return res.json()
}
export async function finalizePayment(orderId: string, paymentId: string, owner?: { uid: string; phone: string }) {
  if (!/^order_[a-zA-Z0-9]+$/.test(orderId) || !/^pay_[a-zA-Z0-9]+$/.test(paymentId)) throw new Error("Invalid payment IDs")
  const [order, payment] = await Promise.all([razorpayApi("orders/" + orderId), razorpayApi("payments/" + paymentId)])
  const notes = order.notes || {}
  if (payment.order_id !== orderId || payment.status !== "captured" || payment.amount !== order.amount ||
    payment.currency !== "INR" || order.currency !== "INR" || !notes.wrap_slug || !notes.plan_id || !notes.uid ||
    (owner && owner.uid !== notes.uid)) throw new Error("Payment details do not match or payment is not captured")
  const db = serverDb()
  const { data: wrap, error: wrapError } = await db.from("wraps").select("phone").eq("slug", notes.wrap_slug).single()
  if (wrapError || !wrap || (owner && wrap.phone !== owner.phone)) throw new Error("Wrap ownership mismatch")
  const { data: plan, error: planError } = await db.from("plans").select("id,name").eq("id", notes.plan_id).single()
  if (planError || !plan || !["basic","elite"].includes(plan.name)) throw new Error("Invalid plan")
  const { error: paymentError } = await db.from("payments").upsert({
    wrap_slug: notes.wrap_slug, razorpay_order_id: orderId, razorpay_payment_id: paymentId,
    amount: payment.amount / 100, status: "successful", plan_id: plan.id
  }, { onConflict: "razorpay_payment_id" })
  if (paymentError) throw paymentError
  const { error: updateError } = await db.from("wraps").update({ plan_id: plan.id }).eq("slug", notes.wrap_slug)
  if (updateError) throw updateError
  const { error: jobError } = await db.from("wrap_fulfillment_jobs").upsert(
    { slug: notes.wrap_slug, state: "pending" }, { onConflict: "slug", ignoreDuplicates: true })
  if (jobError) throw jobError
  return { planName: plan.name, wrapSlug: notes.wrap_slug }
}
