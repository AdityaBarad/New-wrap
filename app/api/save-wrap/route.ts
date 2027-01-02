import { assetPath } from "@/lib/media-assets"
import { isAdminRequest } from "@/lib/admin-auth"
import { ownedAsset } from "@/lib/media-assets"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"
import { ownsPaidWrap } from "@/lib/paid-wrap"
import { NextRequest, NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"
import { createClient } from "@supabase/supabase-js"
import { generateSlug } from "@/lib/slug"

// Use service-level client for storage uploads + DB writes
function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}

export async function POST(req: NextRequest) {
  const admin = isAdminRequest(req.headers)
  const identity = admin ? { uid: "admin", phone: "" } : await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const body = await req.json()
    

    
    const {
      wrapData,
      aiContent,
      personalityImageUrl,
      photoUrls,
    } = body

    if (!wrapData || !aiContent) {
      return NextResponse.json(
        { error: "wrapData and aiContent are required" },
        { status: 400 },
      )
    }

    if (!wrapData.slug) {
      return NextResponse.json(
        { error: "wrapData.slug is required" },
        { status: 400 },
      )
    }

    if (!admin && !await ownsPaidWrap(wrapData.slug, identity.phone)) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    const normalized = Array.isArray(photoUrls) ? photoUrls.map((url: unknown) => url ? (admin ? (assetPath(url) ? "wrapasset:" + assetPath(url) : null) : ownedAsset(url, identity.uid)) : "") : []
    const image = personalityImageUrl ? (admin ? (assetPath(personalityImageUrl) ? "wrapasset:" + assetPath(personalityImageUrl) : null) : ownedAsset(personalityImageUrl, identity.uid)) : null
    if ((Array.isArray(photoUrls) && photoUrls.some((url: unknown, i: number) => url && !normalized[i])) || (personalityImageUrl && !image))
      return NextResponse.json({ error: "Invalid image" }, { status: 400 })
    const supabase = serverDb()
    const slug = wrapData.slug

    // 2. Update wrap row in database
    const { data: row, error: dbError } = await supabase
      .from("wraps")
      .update({
        photo_urls: normalized.length > 0 ? normalized : null,
        song_video_id: wrapData.song?.videoId || null,
        song_title: wrapData.song?.title || null,
        song_artist: wrapData.song?.artist || null,
        song_thumbnail: wrapData.song?.thumbnail || null,
        ai_content: aiContent,
        personality_image_url: image,
        status: "generated"
      })
      .eq("slug", slug)
      .select("slug")
      .single()

    if (dbError) {
      console.error("[save-wrap] DB update error:", dbError)
      Sentry.captureException(new Error(`Supabase Error [save-wrap]: ${dbError.message || JSON.stringify(dbError)}`))
      return NextResponse.json(
        { error: "Failed to update wrap" },
        { status: 500 },
      )
    }

    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin
    const wrapUrl = `${baseUrl}/wrap/${slug}`

    return NextResponse.json({
      slug,
      url: wrapUrl,
    })
  } catch (err) {
    console.error("[save-wrap] Unexpected error:", err)
    Sentry.captureException(err)
    return NextResponse.json(
      { error: "Failed to save wrap" },
      { status: 500 },
    )
  }
}
