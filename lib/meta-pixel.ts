const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1203944549282208'
const META_CONSENT_KEY = 'wrapsy-meta-marketing-consent'

type MetaEventParams = {
  value?: number
  currency?: string
}

type MetaFbq = ((...args: any[]) => void) & {
  callMethod?: (...args: any[]) => void
  queue: any[][]
  push?: (...args: any[]) => void
  loaded?: boolean
  version?: string
}

declare global {
  interface Window {
    fbq?: MetaFbq
    _fbq?: MetaFbq
    __wrapsyMetaPixelInitialized?: boolean
  }
}

export function hasMetaMarketingConsent() {
  return typeof window !== 'undefined' && window.localStorage.getItem(META_CONSENT_KEY) === 'accepted'
}

function ensureMetaPixel() {
  if (typeof window === 'undefined' || !hasMetaMarketingConsent()) return

  if (!window.fbq) {
    const fbq = function (...args: any[]) {
      if (fbq.callMethod) fbq.callMethod.apply(fbq, args)
      else fbq.queue.push(args)
    } as MetaFbq

    fbq.queue = []
    fbq.loaded = true
    fbq.version = '2.0'
    fbq.push = fbq
    window.fbq = fbq
    window._fbq = fbq

    if (!document.querySelector('script[src="https://connect.facebook.net/en_US/fbevents.js"]')) {
      const script = document.createElement('script')
      script.async = true
      script.src = 'https://connect.facebook.net/en_US/fbevents.js'
      document.head.appendChild(script)
    }
  }

  window.fbq('consent', 'grant')
  if (!window.__wrapsyMetaPixelInitialized) {
    window.fbq('init', META_PIXEL_ID)
    window.__wrapsyMetaPixelInitialized = true
  }
}

export function trackMetaPageView(pathname: string) {
  if (pathname !== '/' && pathname !== '/create') return false
  if (!hasMetaMarketingConsent()) return false

  ensureMetaPixel()
  window.fbq?.('track', 'PageView')
  return true
}

export function trackMetaEvent(eventName: 'InitiateCheckout' | 'Purchase', params: MetaEventParams) {
  if (!hasMetaMarketingConsent()) return

  ensureMetaPixel()
  window.fbq?.('track', eventName, params)
}

export function revokeMetaMarketingConsent() {
  if (typeof window !== 'undefined') window.fbq?.('consent', 'revoke')
}
