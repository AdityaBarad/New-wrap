"use client"

import { authenticatedFetch } from "@/lib/authenticated-fetch"
import { auth } from "@/lib/firebase"
import { clearSessionDraft, loadSessionDraft, saveSessionDraft } from "@/lib/session-draft"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createClient } from "@/lib/supabase/client"
import type { AiWrapContent } from "@/lib/ai-types"
import * as Sentry from "@sentry/nextjs"

export type Purpose = "couple" | "travel" | "birthday" | "life" | "group"

export type PurposeMeta = {
  id: Purpose
  label: string
  tag: string
  color: string // css var for accent
}

export const PURPOSES: PurposeMeta[] = [
  { id: "life", label: "PERSONAL / SELF", tag: "the main character era", color: "var(--wr-orange)" },
  { id: "couple", label: "COUPLE / LOVE STORY", tag: "two hearts, one chaos", color: "var(--wr-pink)" },
  { id: "birthday", label: "BIRTHDAY SPECIAL", tag: "another lap around the sun", color: "var(--wr-yellow)" },
  { id: "group", label: "GROUP / FAMILY", tag: "the group chat unhinged", color: "var(--wr-purple)" },
  { id: "travel", label: "TRAVEL MEMORIES", tag: "passport full of receipts", color: "var(--wr-green)" },
]

export type LocalPhoto = { name: string; url: string; file?: File }

export type SongData = { videoId: string; title: string; artist: string; thumbnail: string }

export type WrapData = {
  // Stage 1
  id?: string
  name: string
  phone: string
  whatsThisFor: string
  promoCode: string
  purpose: Purpose | null
  wrapTitle: string
  // Stage 2
  userNames: string
  chatExportName: string
  anniversaryDate: string
  destinationCity: string
  travelHours: string
  whereDidYouMeet: string
  locationVisited: string
  tripStartDate: string
  numberOfPeople: string
  delusionalHabit: string
  birthYear: string
  photos: LocalPhoto[]
  // AI personalization
  storyParagraph: string
  dedication?: string
  storyTheme?: "romance" | "scrapbook" | "minimal"
  // Selected song
  song: SongData | null
  // Plan type
  isBasicPlan?: boolean
  // Draft Slug
  slug?: string
  // DB Card Color
  cardColor?: string
  // Password protection
  hasPassword?: boolean
  password?: string
}

const initialData: WrapData = {
  name: "",
  phone: "",
  whatsThisFor: "",
  promoCode: "",
  purpose: null,
  wrapTitle: "",
  userNames: "",
  chatExportName: "",
  anniversaryDate: "",
  destinationCity: "",
  travelHours: "",
  whereDidYouMeet: "",
  locationVisited: "",
  tripStartDate: "",
  numberOfPeople: "",
  delusionalHabit: "",
  birthYear: "",
  photos: [],
  storyParagraph: "",
  song: null,
  hasPassword: false,
  password: "",
}

type Stage = 1 | 2 | 3 | 4

type WrapContextValue = {
  stage: Stage
  data: WrapData
  loading: boolean
  error: string | null
  aiContent: AiWrapContent | null
  generatedImageUrl: string | null
  aiLoading: boolean
  wrapSlug: string | null
  wrapUrl: string | null
  draftSessionId: string
  draftStep: number
  setDraftStep: (step: number | ((previous: number) => number)) => void
  clearDraft: () => void
  restoredDraft: boolean
  draftReady: boolean
  startNewDraft: () => void
  update: (patch: Partial<WrapData>) => void
  setStage: (s: Stage) => void
  submitStage1: (verifiedPhone?: string) => Promise<boolean>
  submitStage2: () => Promise<boolean>
  generateWrap: (planName: string) => Promise<boolean>
  reset: () => void
}

const WrapContext = createContext<WrapContextValue | null>(null)

function extForType(type: string) {
  return type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg"
}
/** Upload through the authenticated server endpoint. */
export async function uploadBlobToSupabase(blobUrl: string, bucket: string, path: string, fileObj?: File, admin = false): Promise<string | null> {
  try {
    let blob: Blob
    let contentType: string
    
    if (fileObj) {
      blob = fileObj
      contentType = fileObj.type
    } else {
      const res = await fetch(blobUrl)
      blob = await res.blob()
      contentType = blob.type
    }
    
    if (blob.size > 3000000 || !["image/jpeg","image/png","image/webp"].includes(contentType)) {
      const bitmap = await createImageBitmap(blob)
      const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Image processing unavailable")
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
      bitmap.close()
      const compressed = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,"image/jpeg",0.82))
      if (!compressed || compressed.size > 3500000) throw new Error("Image is too large")
      blob = compressed
      contentType = blob.type
    }
    const form = new FormData()
    form.append("file", blob, "image." + extForType(contentType))
    const res = admin ? await fetch("/api/admin/upload-asset", { method: "POST", body: form }) : await authenticatedFetch("/api/upload-asset", { method: "POST", body: form })
    if (!res.ok) throw new Error("Image upload failed")
    const result = await res.json()
    return result.url || null
  } catch (err) {
    console.error("[uploadBlobToSupabase] Upload failed:", err)
    Sentry.captureException(err)
    return null
  }
}

export function WrapProvider({
  children,
  initialWrapData,
  initialAiContent,
  initialImageUrl,
  initialWrapSlug,
  initialWrapUrl,
  initialPurpose,
  persistDraft = false,
}: {
  children: ReactNode
  initialWrapData?: WrapData
  initialAiContent?: AiWrapContent | null
  initialImageUrl?: string | null
  initialWrapSlug?: string | null
  initialWrapUrl?: string | null
  initialPurpose?: Purpose
  persistDraft?: boolean
}) {
  const [stage, setStage] = useState<Stage>(initialWrapData && initialAiContent ? 3 : 1)
  const [data, setData] = useState<WrapData>(initialWrapData || { ...initialData, purpose: initialPurpose || null })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aiContent, setAiContent] = useState<AiWrapContent | null>(initialAiContent || null)
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(initialImageUrl || null)
  const [aiLoading, setAiLoading] = useState(false)
  const [wrapSlug, setWrapSlug] = useState<string | null>(initialWrapSlug || null)
  const [wrapUrl, setWrapUrl] = useState<string | null>(initialWrapUrl || null)
  const [draftSessionId] = useState<string>(() => crypto.randomUUID())
  const [draftStep, setDraftStep] = useState(1)
  const [draftReady, setDraftReady] = useState(!persistDraft)
  const [restoredDraft, setRestoredDraft] = useState(false)
  const draftStopped = useRef(false)

  const restoreDraft = useCallback(async (uid: string) => {
    if (!persistDraft) return false
    const draft = await loadSessionDraft(uid)
    if (!draft || auth.currentUser?.uid !== uid ||
      (initialPurpose && draft.data.purpose && initialPurpose !== draft.data.purpose)) return false
    setData({ ...initialData, ...draft.data, phone: auth.currentUser.phoneNumber || draft.data.phone })
    setDraftStep(Math.max(1, Math.min(5, Number(draft.step) || 1)))
    setWrapSlug(draft.data.slug || null)
    setStage(draft.stage === 3 && draft.data.slug ? 3 : 2)
    setRestoredDraft(true)
    if (draft.photoRestoreFailed) setError("Some private photos could not be refreshed. Reload to retry or replace them.")
    return true
  }, [persistDraft, initialPurpose])

  useEffect(() => {
    if (!persistDraft) return
    let cancelled = false
    void auth.authStateReady().then(async () => {
      if (cancelled) return
      const uid = auth.currentUser?.uid
      if (uid) await restoreDraft(uid)
      if (!cancelled) setDraftReady(true)
    }).catch(() => { if (!cancelled) setDraftReady(true) })
    return () => { cancelled = true }
  }, [persistDraft, restoreDraft])

  useEffect(() => {
    const uid = auth.currentUser?.uid
    if (persistDraft && draftReady && !draftStopped.current && uid && (stage === 2 || stage === 3))
      saveSessionDraft(uid, data, stage, draftStep)
  }, [persistDraft, draftReady, data, stage, draftStep])

  const clearDraft = useCallback(() => {
    draftStopped.current = true
    const uid = auth.currentUser?.uid
    if (uid) clearSessionDraft(uid)
  }, [])

  const update = useCallback((patch: Partial<WrapData>) => {
    setData((d) => ({ ...d, ...patch }))
  }, [])

  const reset = useCallback(() => {
    clearDraft()
    draftStopped.current = false
    setDraftStep(1)
    setRestoredDraft(false)
    setData(initialData)
    setStage(1)
    setError(null)
    setAiContent(null)
    setGeneratedImageUrl(null)
    setAiLoading(false)
    setWrapSlug(null)
    setWrapUrl(null)
  }, [clearDraft])

  const startNewDraft = useCallback(() => {
    const user = auth.currentUser
    const name = data.name
    reset()
    if (user) { update({ name, phone: user.phoneNumber || "" }); setStage(2) }
  }, [data.name, reset, update])

  /** Call the Gemini API route to generate personalized wrap content */
  const generateAiContent = useCallback(async (wrapData: WrapData): Promise<AiWrapContent> => {
    try {
      const res = await authenticatedFetch("/api/generate-wrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: wrapData.slug,
          purpose: wrapData.purpose,
          userNames: wrapData.userNames,
          anniversaryDate: wrapData.anniversaryDate,
          destinationCity: wrapData.destinationCity,
          travelHours: wrapData.travelHours,
          whereDidYouMeet: wrapData.whereDidYouMeet,
          locationVisited: wrapData.locationVisited,
          tripStartDate: wrapData.tripStartDate,
          numberOfPeople: wrapData.numberOfPeople,
          delusionalHabit: wrapData.delusionalHabit,
          birthYear: wrapData.birthYear,
          storyParagraph: wrapData.storyParagraph,
          photoCount: wrapData.photos.length,
          song: wrapData.song ? `${wrapData.song.title} by ${wrapData.song.artist}` : null,
        }),
      })

      if (!res.ok) {
        throw new Error(`AI generation failed with status ${res.status}`)
      }

      const json = await res.json()
      return json.content as AiWrapContent
    } catch (err) {
      throw new Error(`AI generation failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [])

  const submitStage1 = useCallback(async (verifiedPhone?: string) => {
    setError(null)
    const phoneToUse = verifiedPhone || data.phone
    if (!data.name.trim() || !phoneToUse.trim()) {
      setError("Drop your name and number first.")
      return false
    }
    
    setLoading(true)
    try {
      const res = await authenticatedFetch("/api/save-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name, phone: phoneToUse }),
      })
      if (!res.ok) throw new Error("Failed to save lead")
      
      if (verifiedPhone) {
        update({ phone: verifiedPhone })
      }
      const uid = auth.currentUser?.uid
      if (uid && await restoreDraft(uid)) {
        setLoading(false)
        return true
      }
      setStage(2)
      setLoading(false)
      return true
    } catch (e) {
      console.error("[save-lead] error:", e)
      setError("Failed to save your details. Please try again.")
      setLoading(false)
      return false
    }
  }, [data, update, restoreDraft])

  const submitStage2 = useCallback(async (): Promise<boolean> => {
    setError(null)
    
    if (data.hasPassword && (!data.password || data.password.trim().length === 0)) {
      setError("Please enter a password for your wrap.")
      setDraftStep(1)
      return false
    }

    if (!data.storyParagraph || data.storyParagraph.trim().length < 80) {
      setError("Please write at least 80 characters so the AI can generate a highly personalized story for you.")
      return false
    }

    setLoading(true)
    try {
      const res = await authenticatedFetch("/api/save-draft-wrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wrapData: data }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.details ? JSON.stringify(errData.details) : "Failed to save draft")
      }
      const { slug } = await res.json()
      setWrapSlug(slug)
      update({ slug })
      setStage(3)
      setLoading(false)

      // Track event with new wrap slug
      import("@/lib/mixpanel").then(({ trackEvent }) => {
        trackEvent("Memory Deposit Completed", {
          wrap_slug: slug,
          draft_session_id: draftSessionId,
          purpose: data.purpose,
          promo_code: data.promoCode,
          whats_this_for: data.whatsThisFor,
          story_length: data.storyParagraph?.length || 0,
          photo_count: (data.photos || []).filter(Boolean).length,
          has_custom_song: !!data.song,
          destination: data.destinationCity,
        })
      })

      return true
    } catch (e) {
      console.error("[save-draft] error:", e)
      setError("Failed to save your details. Please try again.")
      setLoading(false)
      return false
    }
  }, [data, update])

  const generateWrap = useCallback(async (planName: string) => {
    setError(null)
    setStage(4) // Move to Stage 4 which will render the loading screen and basic success
    setLoading(true)
    setAiLoading(true)

    try {
      const content = await generateAiContent(data)
      setAiContent(content)

      // Fetch the image while the loading screen is still active
      let personalityBlobUrl: string | null = null
      if ((content as any).personalityCard?.imagePrompt) {
        try {
          const res = await authenticatedFetch("/api/generate-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug: data.slug, prompt: (content as any).personalityCard.imagePrompt }),
          })

          if (res.ok) {
            const blob = await res.blob()
            const url = URL.createObjectURL(blob)
            setGeneratedImageUrl(url)
            personalityBlobUrl = url
          } else {
            console.error("Failed to generate image in generateWrap")
          }
        } catch (err) {
          console.error("Error generating image in generateWrap", err)
        }
      }

      // Save wrap to Supabase and wait for it
      try {
        const wrapSlug = data.slug || "draft"
        let personalityImageUrl: string | null = null
        
        if (personalityBlobUrl) {
          try {
            personalityImageUrl = await uploadBlobToSupabase(
              personalityBlobUrl,
              "wrap-assets",
              `${wrapSlug}/personality`
            )
          } catch (e) {
            console.error("[save-wrap] Failed to upload personality image:", e)
          }
        }

        const photoUrls: string[] = []
        for (let i = 0; i < 14; i++) {
          const photo = data.photos[i]
          if (!photo) {
            photoUrls.push("")
          } else {
            // Already uploaded instantly! Just use the URL.
            photoUrls.push(photo.url)
          }
        }

        const saveRes = await authenticatedFetch("/api/save-wrap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wrapData: data,
            aiContent: content,
            personalityImageUrl,
            photoUrls,
          }),
        })

        if (saveRes.ok) {
          const { slug, url } = await saveRes.json()
          console.log("[save-wrap] Wrap updated!", url)
          
          import("@/lib/mixpanel").then(({ trackEvent }) => {
            trackEvent("Wrap Generation Completed", { plan: planName, wrap_slug: slug, draft_session_id: draftSessionId })
          })
          if (planName === "elite") {
            // Short delay to allow Mixpanel to flush before unloading page
            await new Promise((resolve) => setTimeout(resolve, 500))
            window.location.href = `/wrap/${slug}`
            return true
          } else {
            // For basic plan, stop loading and show basic success screen (which is Stage 4 without aiLoading)
            setAiLoading(false)
            setLoading(false)
            return true
          }
        } else {
          const errorData = await saveRes.json().catch(() => ({}));
          console.error("[save-wrap] Failed to save wrap:", saveRes.status, errorData)
          throw new Error(`Failed to save final wrap: ${errorData.error || saveRes.statusText}`)
        }
      } catch (e) {
        console.error("[save-wrap] Error saving wrap:", e)
        throw new Error(`Error saving final wrap: ${e instanceof Error ? e.message : String(e)}`)
      }

      setLoading(false)
      setAiLoading(false)
      return true
    } catch (e) {
      console.error("[generateWrap] error:", e)
      setError("AI generation failed. Please try again.")
      setLoading(false)
      setAiLoading(false)
      throw e
    }
  }, [data, generateAiContent])

  const value = useMemo<WrapContextValue>(
    () => ({ stage, data, loading, error, aiContent, generatedImageUrl, aiLoading, wrapSlug, wrapUrl, draftSessionId, draftStep, setDraftStep, clearDraft, restoredDraft, draftReady, startNewDraft, update, setStage, submitStage1, submitStage2, generateWrap, reset }),
    [stage, data, loading, error, aiContent, generatedImageUrl, aiLoading, wrapSlug, wrapUrl, draftSessionId, draftStep, clearDraft, restoredDraft, draftReady, startNewDraft, update, submitStage1, submitStage2, generateWrap, reset],
  )

  return <WrapContext.Provider value={value}>{children}</WrapContext.Provider>
}

export function useWrap() {
  const ctx = useContext(WrapContext)
  if (!ctx) throw new Error("useWrap must be used within WrapProvider")
  return ctx
}
