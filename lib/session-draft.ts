import type { WrapData } from "@/context/wrap-context"
import { authenticatedFetch } from "@/lib/authenticated-fetch"

type Draft = { data: WrapData; stage: 2 | 3; step: number; savedAt: number; photoRestoreFailed?: boolean; fromServer?: boolean }
const key = (uid: string) => `wrapsy:session-draft:v1:${uid}`
const lifetime = 24 * 60 * 60 * 1000

function photoReference(url: string): string | null {
  if (url.startsWith("wrapasset:")) return url
  try {
    const match = new URL(url).pathname.match(/^\/storage\/v1\/object\/(?:public|sign)\/wrap-assets\/(.+)$/)
    return match ? "wrapasset:" + decodeURIComponent(match[1]) : null
  } catch { return null }
}

export function clearSessionDraft(uid: string) {
  try {
    sessionStorage.removeItem(key(uid))
    sessionStorage.setItem(key(uid) + ":skip-server", "1")
  } catch { /* Storage may be unavailable. */ }
}

export function saveSessionDraft(uid: string, data: WrapData, stage: 2 | 3, step: number) {
  try {
    const photos = Array.from(data.photos || [], photo => {
      const url = photo && photoReference(photo.url)
      return url ? { name: photo.name, url } : null
    })
    // Never persist the Wrap password or original File objects in browser storage.
    const safe = { ...data, password: "", photos } as WrapData
    sessionStorage.setItem(key(uid), JSON.stringify({ data: safe, stage, step, savedAt: Date.now() }))
  } catch { /* The form remains usable when browser storage is unavailable. */ }
}

export async function loadSessionDraft(uid: string): Promise<Draft | null> {
  try {
    const raw = sessionStorage.getItem(key(uid))
    if (!raw) {
      if (sessionStorage.getItem(key(uid) + ":skip-server")) return null
      const res = await authenticatedFetch("/api/resume-draft", { cache: "no-store" })
      if (!res.ok) return null
      const { draft } = await res.json() as { draft: WrapData | null }
      return draft ? { data: draft, stage: 2, step: 1, savedAt: Date.now(), fromServer: true } : null
    }
    const draft = JSON.parse(raw) as Draft
    if (!draft.data || ![2, 3].includes(draft.stage) || Date.now() - draft.savedAt > lifetime) {
      clearSessionDraft(uid)
      return null
    }
    const photos = Array.from(draft.data.photos || []).slice(0, 14)
    if (photos.some(Boolean)) {
      try {
        const res = await authenticatedFetch("/api/resume-draft-photos", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ photos: photos.map(p => p?.url || "") }),
        })
        if (!res.ok) throw new Error("Photo restoration failed")
        const { urls } = await res.json() as { urls: string[] }
        draft.photoRestoreFailed = photos.some((p, i) => p && !urls[i])
        draft.data.photos = photos.map((p, i) => p ? { name: p.name, url: urls[i] || p.url } : null) as WrapData["photos"]
      } catch {
        draft.photoRestoreFailed = true
      }
    }
    draft.data.password = ""
    return draft
  } catch { return null }
}
