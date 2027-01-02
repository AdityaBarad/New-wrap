import { NextResponse } from "next/server"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { ownedAsset, signedAsset } from "@/lib/media-assets"

export async function POST(req: Request) {
  const identity = await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    const { photos } = await req.json()
    if (!Array.isArray(photos) || photos.length > 14)
      return NextResponse.json({ error: "Invalid photos" }, { status: 400 })
    const paths = photos.map((photo: unknown) => photo ? ownedAsset(photo, identity.uid) : "")
    if (paths.some((path: string | null) => path === null))
      return NextResponse.json({ error: "Invalid photos" }, { status: 400 })
    const urls = await Promise.all(paths.map((path: string | null) => path ? signedAsset(path) : ""))
    return NextResponse.json({ urls }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return NextResponse.json({ error: "Unable to restore photos" }, { status: 500 })
  }
}
