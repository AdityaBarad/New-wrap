"use client"

import { authenticatedFetch } from "@/lib/authenticated-fetch"
import { auth } from "@/lib/firebase"
import { signOut } from "firebase/auth"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Sparkles, Loader2 } from "lucide-react"
import { PhoneVerifier } from "@/components/auth/phone-verifier"
import s from "./page.module.css"

type WrapInfo = {
  slug: string
  status?: string
  is_active?: boolean
  name: string
  purpose: string
  created_at: string
  personality_image_url: string | null
  photo_urls: string[] | null
  user_names: string | null
  wrap_title: string | null
}

import { WrapCard } from "@/components/shared/wrap-card"

/* ──────────────────────────── page ──────────────────────────── */
export default function MyWrapsPage() {
  const [phone, setPhone] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wraps, setWraps] = useState<WrapInfo[] | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    auth.authStateReady().then(() => {
      const savedPhone = auth.currentUser?.phoneNumber
      if (savedPhone) return handleSearch(savedPhone)
    }).finally(() => setIsInitializing(false))
  }, [])

  const handleSearch = async (verifiedPhone: string) => {
    setPhone(verifiedPhone)
    setLoading(true)
    setError(null)

    try {
      const res = await authenticatedFetch("/api/my-wraps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: verifiedPhone }),
      })

      if (!res.ok) throw new Error("Failed to fetch wraps")

      const data = await res.json()
      setWraps(data.wraps || [])
    } catch (err) {
      setError("Something went wrong loading your wraps. Try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    void signOut(auth)
    localStorage.removeItem("verified_phone")
    setWraps(null)
    setPhone("")
    setError(null)
  }

  return (
    <main className="relative min-h-screen w-full bg-ink overflow-x-hidden selection:bg-green/30 selection:text-green">
      {/* Decorative Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-[20%] -top-[20%] h-[70vw] w-[70vw] rounded-full bg-pink opacity-10 blur-[100px] mix-blend-screen" />
        <div className="absolute -bottom-[20%] -right-[20%] h-[70vw] w-[70vw] rounded-full bg-green opacity-10 blur-[100px] mix-blend-screen" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-12">
        <AnimatePresence mode="wait">
          {isInitializing ? (
            <motion.div key="init" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex py-20 justify-center">
              <Loader2 className="size-8 animate-spin text-pink" />
            </motion.div>
          ) : !wraps ? (
            <motion.div
              key="search"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="w-full max-w-md"
            >
              <div className="text-center">
                <span className="flex items-center justify-center gap-1.5 font-display text-xs font-black uppercase tracking-widest text-pink">
                  <Sparkles className="size-3.5" />
                  Welcome Back
                </span>
                <h1 className="mt-4 font-display text-5xl font-black uppercase tracking-tighter text-cream sm:text-6xl">
                  Find Your <br />
                  <span className="text-green">Wraps</span>
                </h1>
                <p className="mt-4 font-sans text-sm font-medium text-cream/60">
                  Enter the phone number you used to generate your wraps to access your entire collection.
                </p>
              </div>

              <div className="mt-10">
                <PhoneVerifier
                  onSuccess={handleSearch}
                  buttonText="Find My Wraps"
                />
              </div>

              {loading && (
                <div className="mt-6 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="size-6 animate-spin text-pink" />
                  <p className="font-sans text-sm text-cream/70">
                    Fetching your wraps...
                  </p>
                </div>
              )}
              {error && (
                <p className="mt-6 text-center font-sans text-sm font-bold text-orange">
                  {error}
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="w-full max-w-5xl"
            >
              <div className="mb-10 text-center flex flex-col items-center">
                <h2 className="font-display text-4xl font-black uppercase tracking-tight text-cream sm:text-5xl">
                  Your Archive
                </h2>
                <p className="mt-2 font-sans text-sm font-medium text-cream/50">
                  Found {wraps.length} {wraps.length === 1 ? "wrap" : "wraps"} for {phone}
                </p>
                <button
                  onClick={handleReset}
                  className="mt-4 font-sans text-xs font-bold uppercase tracking-wider text-green hover:underline"
                >
                  Change Number
                </button>
              </div>

              {wraps.length === 0 ? (
                <div className="rounded-3xl border border-cream/10 bg-cream/5 p-12 text-center backdrop-blur-md">
                  <p className="font-sans text-lg font-medium text-cream/70">
                    No wraps found for this number.
                  </p>
                  <a
                    href="/create"
                    className="mt-6 inline-block rounded-full bg-green px-8 py-3 font-display text-sm font-black uppercase tracking-widest text-ink hover:scale-105 transition-transform"
                  >
                    Create Your First Wrap
                  </a>
                </div>
              ) : (
                <div className={s.wrapGrid}>
                  {wraps.map((wrap, i) => (
                    <motion.div
                      key={wrap.slug}
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                    >
                      {!wrap.is_active ? <div className="rounded-xl border border-cream/20 p-5 text-cream">
                        <h3 className="font-bold">{wrap.wrap_title || wrap.name}</h3>
                        <p className="mt-2 text-sm text-cream/65">{wrap.status === "generated" ? "Awaiting review" : "Being prepared"}</p>
                      </div> : <WrapCard wrap={{
                        name: wrap.wrap_title || wrap.name,
                        purpose: wrap.purpose,
                        slug: wrap.slug,
                        photos: wrap.photo_urls || [],
                        userNames: wrap.user_names,
                        personalityImageUrl: wrap.personality_image_url,
                        cardColor: (wrap as any).card_color,
                        href: `/wrap/${wrap.slug}`
                      }} />}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  )
}
