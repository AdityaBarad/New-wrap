import { serverDb } from "@/lib/server-db"

const bucket = "wrap-assets"
export function assetPath(value: unknown): string | null {
  if (typeof value !== "string") return null
  if (value.startsWith("wrapasset:")) return value.slice(10)
  try {
    const url = new URL(value)
    if (url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin) return null
    const match = url.pathname.match(/^\/storage\/v1\/object\/(?:public|sign)\/wrap-assets\/(.+)$/)
    return match ? decodeURIComponent(match[1]) : null
  } catch { return null }
}
export function ownedAsset(value: unknown, uid: string) {
  const path = assetPath(value)
  return path && path.startsWith("users/" + uid + "/") && !path.includes("..") ? "wrapasset:" + path : null
}
export async function signedAsset(value: unknown): Promise<string | null> {
  const path = assetPath(value)
  if (!path) return typeof value === "string" && value ? value : null
  const { data, error } = await serverDb().storage.from(bucket).createSignedUrl(path, 3600)
  return error ? null : data.signedUrl
}
export async function signedAssets(values: unknown): Promise<string[]> {
  return Array.isArray(values) ? Promise.all(values.map(async v => (await signedAsset(v)) || "")) : []
}
