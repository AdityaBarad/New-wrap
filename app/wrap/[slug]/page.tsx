import { signedAssets, signedAsset } from "@/lib/media-assets"
import { serverDb } from "@/lib/server-db"
import { canReadWrap } from "@/lib/wrap-access"
import { headers } from "next/headers"
import { isAdminRequest } from "@/lib/admin-auth"
import { LockedWrap } from "./locked-wrap"
import type { Metadata } from "next"
import { createClient } from "@supabase/supabase-js"
import { WrapViewer } from "./wrap-viewer"
import type { WrapData, SongData } from "@/context/wrap-context"
import type { AiWrapContent } from "@/lib/ai-types"

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

// Supabase client for server-side data fetching
async function getWrap(slug: string, isPreview: boolean = false) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null
  const supabase = serverDb()
  const admin = isPreview && isAdminRequest(await headers())
  const { data, error } = await supabase
    .from("wraps")
    .select("*, plan:plans(name)")
    .eq("slug", slug)
    .maybeSingle()

  if (error || !data) return null

  // Check if active (default true for older wraps that don't have this field)
  if (data.is_active === false && !admin) return null

  if (data.has_password && !admin && !await canReadWrap(slug, data.password)) return { locked: true }

  // Increment view count (fire-and-forget)
  supabase
    .from("wraps")
    .update({ views: (data.views || 0) + 1 })
    .eq("id", data.id)
    .then(() => {})

  return data
}

// Dynamic OG metadata for social sharing
export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const searchParams = await props.searchParams
  const isPreview = searchParams?.preview === 'true'
  
  const { slug } = params
  const wrap = await getWrap(slug, isPreview)

  if (!wrap || wrap.locked) {
    return {
      title: "Wrap Not Found — Your Story, Wrapped",
      description: "This wrap doesn't exist or has been removed.",
    }
  }

  const title = wrap.wrap_title || `${wrap.name}'s Story, Wrapped`
  
  const description = wrap.user_names
    ? `${wrap.user_names} Slayed ${wrap.purpose === "couple" ? "Love" : wrap.purpose === "travel" ? "Travel" : wrap.purpose === "birthday" ? "Birthday" : wrap.purpose === "group" ? "Group" : "Life"} — Story Wrapped`
    : `${wrap.name}'s Story, Wrapped`

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  }
}

export default async function WrapPage(props: Props) {
  const params = await props.params
  const searchParams = await props.searchParams
  const isPreview = searchParams?.preview === 'true'
  
  const { slug } = params
  const wrap = await getWrap(slug, isPreview)

  if (wrap?.locked) return <LockedWrap slug={slug} />

  if (!wrap) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#0b0b0b] text-white">
        <h1 className="font-display text-5xl font-black tracking-tight">404</h1>
        <p className="mt-4 text-lg text-white/60">This wrap doesn't exist or has been removed.</p>
        <a
          href="/"
          className="mt-8 rounded-full bg-white/10 px-6 py-3 text-sm font-semibold transition-colors hover:bg-white/20"
        >
          Go Home
        </a>
      </div>
    )
  }

  const signedPhotos = await signedAssets(wrap.photo_urls)
  const planName = Array.isArray(wrap.plan) ? wrap.plan[0]?.name : wrap.plan?.name
  const isBasicPlan = planName === 'basic'

  // Reconstruct WrapData from the stored fields
  const wrapData: WrapData = {
    name: wrap.name,
    wrapTitle: wrap.wrap_title || "",
    phone: "", // Not stored in wraps table (privacy)
    whatsThisFor: "",
    promoCode: "",
    purpose: wrap.purpose,
    userNames: wrap.user_names || "",
    chatExportName: "",
    anniversaryDate: wrap.anniversary_date || "",
    destinationCity: wrap.destination_city || "",
    whereDidYouMeet: wrap.where_did_you_meet || "",
    locationVisited: wrap.location_visited || "",
    tripStartDate: wrap.trip_start_date || "",
    numberOfPeople: wrap.number_of_people || "",
    travelHours: wrap.travel_hours || "",
    delusionalHabit: wrap.delusional_habit || "",
    birthYear: wrap.birth_year || "",
    storyParagraph: wrap.story_paragraph || "",
    dedication: wrap.dedication || "",
    storyTheme: ["romance","scrapbook","minimal"].includes(wrap.story_theme) ? wrap.story_theme : "romance",
    photos: signedPhotos.slice(0, isBasicPlan ? 2 : undefined).map((url: string, i: number) => ({
      name: `photo-${i + 1}`,
      url,
    })),
    song: wrap.song_title && !isBasicPlan
      ? {
          videoId: wrap.song_video_id || "",
          title: wrap.song_title,
          artist: wrap.song_artist || "",
          thumbnail: wrap.song_thumbnail || "",
        } as SongData
      : null,
    isBasicPlan,
    cardColor: wrap.card_color,
    slug: wrap.slug,
    hasPassword: wrap.has_password || false,
  }

  const aiContent = wrap.ai_content as AiWrapContent
  
  // In basic plan, we slice the pages array instead of aiContent.slides
  // This is now handled inside buildPages using data.isBasicPlan

  const personalityImageUrl = await signedAsset(wrap.personality_image_url)

  return (
    <WrapViewer
      wrapData={wrapData}
      aiContent={aiContent}
      personalityImageUrl={personalityImageUrl}
      slug={wrap.slug}
      views={wrap.views || 0}
    />
  )
}
