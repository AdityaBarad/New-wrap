import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex")
  return "scrypt:" + salt + ":" + scryptSync(password, salt, 64).toString("hex")
}
export function passwordMatches(input: string, stored: string | null) {
  if (!stored || input.length > 256) return false
  if (!stored.startsWith("scrypt:")) {
    const a = Buffer.from(input), b = Buffer.from(stored)
    return a.length === b.length && timingSafeEqual(a, b)
  }
  try {
    const [,salt,hash] = stored.split(":")
    const actual = scryptSync(input, salt, 64), expected = Buffer.from(hash,"hex")
    return actual.length === expected.length && timingSafeEqual(actual,expected)
  } catch { return false }
}
export function accessToken(slug: string, passwordHash: string, expires: number) {
  const secret = process.env.WRAP_ACCESS_SECRET
  if (!secret || secret.length < 32) throw new Error("Wrap access secret is not configured")
  return createHmac("sha256",secret).update(JSON.stringify([slug,passwordHash,expires])).digest("hex")
}
export function cookieName(slug: string) { return "wrap_access_" + slug }
export async function canReadWrap(slug: string, passwordHash: string | null) {
  if (!passwordHash) return false
  const value = (await cookies()).get(cookieName(slug))?.value
  if (!value) return false
  const [expiry,signature] = value.split(".")
  const expires = Number(expiry)
  if (!Number.isSafeInteger(expires) || expires < Date.now() || !/^[a-f0-9]{64}$/.test(signature || "")) return false
  try { return timingSafeEqual(Buffer.from(signature,"hex"),Buffer.from(accessToken(slug,passwordHash,expires),"hex")) }
  catch { return false }
}
