import { withinLimit } from "@/lib/rate-limit"
import { NextResponse } from "next/server"
import { serverDb } from "@/lib/server-db"
import { accessToken, cookieName, hashPassword, passwordMatches } from "@/lib/wrap-access"

export async function POST(req: Request) {
  try {
    const { slug, password } = await req.json()
    if (typeof slug !== "string" || !/^[a-z0-9-]{1,80}$/.test(slug) || typeof password !== "string")
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    if (!await withinLimit('password:' + slug + ':' + (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0], 900, 20)) return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 })
    const db = serverDb()
    const { data: wrap } = await db.from("wraps").select("password,has_password,is_active").eq("slug",slug).maybeSingle()
    if (!wrap || !wrap.is_active || !wrap.has_password || !passwordMatches(password,wrap.password))
      return NextResponse.json({ error: "Incorrect password or unavailable wrap" }, { status: 401 })
    let hash = wrap.password as string
    if (!hash.startsWith("scrypt:")) {
      hash = hashPassword(password)
      const { error } = await db.from("wraps").update({ password: hash }).eq("slug",slug)
      if (error) throw error
    }
    const expires = Date.now() + 3600000
    const response = NextResponse.json({ success: true })
    response.cookies.set(cookieName(slug),expires + "." + accessToken(slug,hash,expires), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/wrap/" + slug, maxAge: 3600
    })
    return response
  } catch { return NextResponse.json({ error: "Verification failed" }, { status: 500 }) }
}
