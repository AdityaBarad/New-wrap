import { isAdminRequest } from "@/lib/admin-auth"
import { withinLimit } from "@/lib/rate-limit"
import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { verifiedIdentity, unauthorized } from "@/lib/server-auth"
import { serverDb } from "@/lib/server-db"

export async function POST(req: Request) {
  const admin = isAdminRequest(req.headers)
  const identity = admin ? { uid: "admin", phone: "" } : await verifiedIdentity(req)
  if (!identity) return unauthorized()
  try {
    if (!await withinLimit('upload:' + identity.uid, 3600, 100)) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 })
    if (Number(req.headers.get("content-length") || 0) > 12000000) return NextResponse.json({ error:"File too large" },{status:413})
    const form = await req.formData(), file = form.get("file")
    if (!(file instanceof File) || file.size > 10000000 || file.size < 12)
      return NextResponse.json({ error:"Invalid image size" },{status:400})
    const bytes = Buffer.from(await file.arrayBuffer())
    const format = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? ["jpg","image/jpeg"] :
      bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? ["png","image/png"] :
      bytes.toString("ascii",0,4) === "RIFF" && bytes.toString("ascii",8,12) === "WEBP" ? ["webp","image/webp"] : null
    if (!format) return NextResponse.json({ error:"Use a JPEG, PNG or WebP image" },{status:400})
    const path = "users/" + identity.uid + "/" + randomUUID() + "." + format[0]
    const storage = serverDb().storage.from("wrap-assets")
    const { error } = await storage.upload(path, bytes, { contentType: format[1], upsert:false })
    if (error) throw error
    const { data, error: signError } = await storage.createSignedUrl(path,3600)
    if (signError) throw signError
    return NextResponse.json({ url: data.signedUrl },{headers:{"Cache-Control":"no-store"}})
  } catch { return NextResponse.json({ error:"Upload failed" },{status:500}) }
}
