'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { revokeMetaMarketingConsent, trackMetaPageView } from '@/lib/meta-pixel'

type ConsentChoice = 'accepted' | 'rejected' | 'unknown' | null
const CONSENT_KEY = 'wrapsy-meta-marketing-consent'

export function MetaPixelProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [choice, setChoice] = useState<ConsentChoice>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const saved = window.localStorage.getItem(CONSENT_KEY)
    setChoice(saved === 'accepted' || saved === 'rejected' ? saved : 'unknown')

    const openSettings = () => setSettingsOpen(true)
    window.addEventListener('wrapsy-open-meta-consent', openSettings)
    return () => window.removeEventListener('wrapsy-open-meta-consent', openSettings)
  }, [])

  useEffect(() => {
    if (choice === 'accepted') trackMetaPageView(pathname)
  }, [choice, pathname])

  const saveChoice = (nextChoice: 'accepted' | 'rejected') => {
    window.localStorage.setItem(CONSENT_KEY, nextChoice)
    if (nextChoice === 'rejected') revokeMetaMarketingConsent()
    setChoice(nextChoice)
    setSettingsOpen(false)
  }

  const bannerOpen = choice === 'unknown' || settingsOpen

  return (
    <>
      {children}
      {choice !== null && !bannerOpen && (
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="fixed bottom-3 left-3 z-[90] rounded-full border border-white/20 bg-black/90 px-3 py-2 text-xs font-semibold text-white shadow-lg transition hover:border-pink hover:text-pink"
          aria-label="Open Meta advertising privacy settings"
        >
          Privacy choices
        </button>
      )}
      {bannerOpen && (
        <aside
          aria-label="Optional Meta advertising tracking"
          className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-2xl rounded-2xl border border-white/20 bg-[#101010] p-4 text-white shadow-2xl sm:inset-x-6 sm:bottom-6 sm:p-5"
        >
          <p className="text-sm font-bold">Your privacy choices</p>
          <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">
            Optional Meta advertising measurement helps us understand which ads lead to purchases. If you allow it, Meta receives generic page views, checkout starts, and purchase amount/currency, along with browser or cookie identifiers. We do not send your name, phone number, photos, or Wrap story content to Meta. The Pixel stays off unless you allow it. See our{' '}
            <a href="/privacy" className="underline underline-offset-2 hover:text-pink">Privacy Policy</a>.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => saveChoice('accepted')}
              className="rounded-full bg-green px-4 py-2 text-xs font-bold text-black transition hover:brightness-110 sm:text-sm"
            >
              Allow Meta measurement
            </button>
            <button
              type="button"
              onClick={() => saveChoice('rejected')}
              className="rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white transition hover:border-white/60 sm:text-sm"
            >
              No thanks
            </button>
            {settingsOpen && (
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="ml-auto px-2 py-2 text-xs text-white/60 underline underline-offset-2 hover:text-white"
              >
                Close
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  )
}
