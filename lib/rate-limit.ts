import { createHash } from "node:crypto"
import { serverDb } from "@/lib/server-db"

export async function withinLimit(key: string, seconds: number, limit: number) {
  const hash = createHash("sha256").update(key).digest("hex")
  const { data, error } = await serverDb().rpc("consume_wrapsy_limit", { p_key: hash, p_seconds: seconds, p_limit: limit })
  if (error) throw new Error("Rate limit service unavailable")
  return data === true
}
