import { signedAssets, signedAsset } from "@/lib/media-assets"
import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"

export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { data, error } = await serverDb().from("wraps")
      .select("slug, name, wrap_title, purpose, created_at, status, is_active, plan_id, personality_image_url, photo_urls, user_names, card_color")
      .eq("phone", identity.phone).not("plan_id", "is", null).order("created_at", { ascending: false })
    if (error) throw error
    const wraps = await Promise.all((data || []).map(async w => ({ ...w, photo_urls: await signedAssets(w.photo_urls), personality_image_url: await signedAsset(w.personality_image_url) })))
    return NextResponse.json({ wraps }, { headers: { "Cache-Control": "private, no-store" } })
  } catch { return NextResponse.json({ error: "Failed to load your wraps" }, { status: 500 }) }
}
