import { createPublicKey, verify } from "node:crypto"
import { NextResponse } from "next/server"

type Identity = { uid: string; phone: string }
let certificates: { expires: number; keys: Record<string, string> } | undefined

/** Verify Firebase ID tokens with Google's public signing certificates. */
export async function verifiedIdentity(req: Request): Promise<Identity | null> {
  try {
    const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    const token = req.headers.get("authorization")?.match(/^Bearer ([^ ]+)$/)?.[1]
    if (!project || !token || token.length > 8192) return null
    const parts = token.split(".")
    if (parts.length !== 3) return null
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString())
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString())
    const now = Math.floor(Date.now() / 1000)
    if (header.alg !== "RS256" || typeof header.kid !== "string" ||
      claims.aud !== project || claims.iss !== `https://securetoken.google.com/${project}` ||
      typeof claims.sub !== "string" || !claims.sub || claims.sub.length > 128 ||
      typeof claims.exp !== "number" || claims.exp <= now ||
      typeof claims.iat !== "number" || claims.iat > now + 60 ||
      typeof claims.auth_time !== "number" || claims.auth_time > now + 60 ||
      typeof claims.phone_number !== "string") return null
    if (!certificates || certificates.expires < Date.now()) {
      const res = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com", { cache: "no-store", signal: AbortSignal.timeout(5000) })
      if (!res.ok) return null
      const maxAge = Number(res.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] || 300)
      certificates = { keys: await res.json(), expires: Date.now() + Math.min(maxAge, 21600) * 1000 }
    }
    const pem = certificates.keys[header.kid]
    if (!pem || !verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey(pem), Buffer.from(parts[2], "base64url"))) return null
    return { uid: claims.sub, phone: claims.phone_number }
  } catch { return null }
}

export const unauthorized = () => NextResponse.json({ error: "Please verify your phone number again." }, { status: 401 })
