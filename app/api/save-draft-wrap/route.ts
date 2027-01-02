import { ownedAsset } from "@/lib/media-assets"
import { hashPassword } from "@/lib/wrap-access"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"
import { NextRequest, NextResponse } from "next/server"
import * as Sentry from "@sentry/nextjs"
import { createClient } from "@supabase/supabase-js"
import { generateSlug } from "@/lib/slug"
import { getCardColor } from "@/lib/color"

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}

export async function POST(req: NextRequest) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { wrapData } = await req.json()
    if (!wrapData) {
      return NextResponse.json({ error: "wrapData is required" }, { status: 400 })
    }
    if (wrapData.hasPassword && (typeof wrapData.password !== "string" || !wrapData.password.trim() || wrapData.password.length > 256)) {
      return NextResponse.json({ error: "A valid Wrap password is required" }, { status: 400 })
    }

    wrapData.phone = identity.phone
    const supabase = serverDb()

    // Reuse an owned, unpaid draft when editing a restored Wrap.
    let slug: string
    const editing = typeof wrapData.slug === "string" && /^[a-z0-9-]{1,80}$/.test(wrapData.slug)
    if (editing) {
      const { data: existing, error } = await supabase.from("wraps").select("slug")
        .eq("slug", wrapData.slug).eq("phone", identity.phone).eq("status", "draft").maybeSingle()
      if (error || !existing) return NextResponse.json({ error: "Draft unavailable" }, { status: 404 })
      const { data: payment, error: paymentError } = await supabase.from("payments").select("wrap_slug")
        .eq("wrap_slug", wrapData.slug).eq("status", "successful").limit(1).maybeSingle()
      if (paymentError || payment) return NextResponse.json({ error: "Draft cannot be edited" }, { status: 409 })
      slug = existing.slug
    } else {
      slug = generateSlug(wrapData.userNames || "wrap")
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data: existing } = await supabase.from("wraps").select("slug").eq("slug", slug).maybeSingle()
        if (!existing) break
        slug = generateSlug(wrapData.userNames || "wrap")
      }
    }

    // 2. Ensure user exists in users table (upsert)
    const { error: userError } = await supabase.from("users").upsert({
      phone: wrapData.phone,
      name: wrapData.name,
    }, { onConflict: "phone" })

    if (userError) throw userError

    // Extract photoUrls if they exist
    const photoUrls: string[] = []
    if (wrapData.photos && Array.isArray(wrapData.photos)) {
      for (let i = 0; i < 14; i++) {
        const photo = wrapData.photos[i]
        if (!photo) {
          photoUrls.push("")
        } else {
          const asset = ownedAsset(photo.url, identity.uid)
          if (!asset) return NextResponse.json({ error: "Invalid image" }, { status: 400 })
          photoUrls.push(asset)
        }
      }
    }

    // 3. Insert wrap row into database as draft
    const values = {
      phone: wrapData.phone,
      slug,
      name: wrapData.name,
      wrap_title: wrapData.wrapTitle || null,
      purpose: wrapData.purpose,
      user_names: wrapData.userNames || null,
      anniversary_date: wrapData.anniversaryDate || null,
      destination_city: wrapData.destinationCity || null,
      travel_hours: wrapData.travelHours || null,
      where_did_you_meet: wrapData.whereDidYouMeet || null,
      location_visited: wrapData.locationVisited || null,
      trip_start_date: wrapData.tripStartDate || null,
      number_of_people: wrapData.numberOfPeople || null,
      delusional_habit: wrapData.delusionalHabit || null,
      birth_year: wrapData.birthYear || null,
      story_paragraph: wrapData.storyParagraph || null,
      dedication: typeof wrapData.dedication === "string" ? wrapData.dedication.slice(0,280) : null,
      story_theme: ["romance","scrapbook","minimal"].includes(wrapData.storyTheme) ? wrapData.storyTheme : "romance",
      photo_urls: photoUrls.length > 0 ? photoUrls : null,
      song_video_id: wrapData.song?.videoId || null,
      song_title: wrapData.song?.title || null,
      song_artist: wrapData.song?.artist || null,
      song_thumbnail: wrapData.song?.thumbnail || null,
      status: "draft",
      is_active: false, // By default inactive, elite will make it active
      card_color: getCardColor(slug),
      has_password: wrapData.hasPassword || false,
      password: wrapData.hasPassword && typeof wrapData.password === "string" && wrapData.password.length > 0 && wrapData.password.length <= 256 ? hashPassword(wrapData.password) : null
    }
    const { error: dbError } = editing
      ? await supabase.from("wraps").update(values).eq("slug", slug).eq("phone", identity.phone).eq("status", "draft")
      : await supabase.from("wraps").insert(values)

    if (dbError) {
      console.error("[save-draft] DB insert error:", dbError)
      Sentry.captureException(dbError)
      return NextResponse.json({ error: "Failed to save draft", details: "Database write failed" }, { status: 500 })
    }

    return NextResponse.json({ slug })
  } catch (err: any) {
    console.error("[save-draft] Unexpected error:", err)
    Sentry.captureException(err)
    return NextResponse.json({ error: "Failed to save draft", details: err.message || err }, { status: 500 })
  }
}
