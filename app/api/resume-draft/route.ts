import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"
import { signedAssets } from "@/lib/media-assets"

// Return only the verified owner's latest unpaid draft. Password hashes are never returned.
export async function GET(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const db = serverDb()
    const { data: drafts, error } = await db.from("wraps")
      .select("slug,name,wrap_title,purpose,user_names,anniversary_date,destination_city,travel_hours,where_did_you_meet,location_visited,trip_start_date,number_of_people,delusional_habit,birth_year,story_paragraph,dedication,story_theme,photo_urls,song_video_id,song_title,song_artist,song_thumbnail,has_password")
      .eq("phone", identity.phone).eq("status", "draft").order("created_at", { ascending: false }).limit(10)
    if (error) throw error
    if (!drafts?.length) return NextResponse.json({ draft: null }, { headers: { "Cache-Control": "no-store" } })
    const { data: paid, error: paymentError } = await db.from("payments").select("wrap_slug")
      .in("wrap_slug", drafts.map(d => d.slug)).eq("status", "successful")
    if (paymentError) throw paymentError
    const row = drafts.find(d => !paid?.some(p => p.wrap_slug === d.slug))
    if (!row) return NextResponse.json({ draft: null }, { headers: { "Cache-Control": "no-store" } })
    const urls = await signedAssets(row.photo_urls)
    const draft = {
      slug: row.slug, name: row.name || "", phone: identity.phone, wrapTitle: row.wrap_title || "",
      purpose: row.purpose, userNames: row.user_names || "", anniversaryDate: row.anniversary_date || "",
      destinationCity: row.destination_city || "", travelHours: row.travel_hours || "",
      whereDidYouMeet: row.where_did_you_meet || "", locationVisited: row.location_visited || "",
      tripStartDate: row.trip_start_date || "", numberOfPeople: String(row.number_of_people || ""),
      delusionalHabit: row.delusional_habit || "", birthYear: String(row.birth_year || ""),
      storyParagraph: row.story_paragraph || "", dedication: row.dedication || "", storyTheme: row.story_theme || "romance",
      hasPassword: !!row.has_password, password: "", chatExportName: "", whatsThisFor: "", promoCode: "",
      photos: urls.map((url, i) => url ? { name: `Photo ${i + 1}`, url } : null),
      song: row.song_video_id ? { videoId: row.song_video_id, title: row.song_title || "", artist: row.song_artist || "", thumbnail: row.song_thumbnail || "" } : null,
    }
    return NextResponse.json({ draft }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Unable to retrieve draft" }, { status: 500 })
  }
}
