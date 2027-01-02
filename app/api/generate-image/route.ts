import { isAdminRequest } from "@/lib/admin-auth"
import { withinLimit } from "@/lib/rate-limit"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { ownsPaidWrap } from "@/lib/paid-wrap"
import { NextRequest, NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"

export async function POST(req: NextRequest) {
  const admin = isAdminRequest(req.headers)
  const identity = admin ? { uid: "admin", phone: "" } : await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { prompt, slug } = await req.json()
    if (!admin && !await ownsPaidWrap(slug, identity.phone)) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    if (!await withinLimit('image:' + identity.uid + ':' + String(slug), 3600, 10)) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 })
    if (typeof prompt !== "string" || prompt.length > 4000) return NextResponse.json({ error: "Invalid prompt" }, { status: 400 })

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 },
      )
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID
    const apiToken = process.env.CLOUDFLARE_API_TOKEN

    // Try Cloudflare first if credentials exist
    if (accountId && apiToken) {
      try {
        const res = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/stabilityai/stable-diffusion-xl-base-1.0`,
          {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ prompt }),
          }
        )

        if (res.ok) {
          const imageBuffer = await res.arrayBuffer()
          return new NextResponse(imageBuffer, {
            status: 200,
            headers: {
              "Content-Type": "image/png",
              "Cache-Control": "private, no-store",
            },
          })
        } else {
          const errText = await res.text()
          console.warn("[generate-image] Cloudflare API failed, falling back to pollinations...", res.status, errText)
        }
      } catch (cfErr) {
        console.warn("[generate-image] Cloudflare request failed, falling back to pollinations...", cfErr)
      }
    }

    if (process.env.ALLOW_EXTERNAL_IMAGE_FALLBACK !== "true") return NextResponse.json({ error: "Image provider unavailable" }, { status: 503 })

    // Fallback to Pollinations.ai (Free, no keys required)
    console.warn("[generate-image] Using configured fallback")
    const encodedPrompt = encodeURIComponent(prompt)
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=512&height=768&nologo=true`
    
    const fallbackRes = await fetch(pollinationsUrl)
    
    if (!fallbackRes.ok) {
      throw new Error(`Pollinations API returned ${fallbackRes.status}`)
    }

    const fallbackBuffer = await fallbackRes.arrayBuffer()

    return new NextResponse(fallbackBuffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
      },
    })

  } catch (err) {
    console.error("[generate-image] Unexpected error:", err)
    Sentry.captureException(err)
    return NextResponse.json(
      { error: "Failed to generate image" },
      { status: 500 },
    )
  }
}
