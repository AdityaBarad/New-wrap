"use client"

import { useState } from "react"
import { buildPages } from "@/components/player/pages"
import { WrapProvider, type WrapData } from "@/context/wrap-context"
import type { AiWrapContent } from "@/lib/ai-types"

const sample: WrapData = {
  name: "Zeynep",
  phone: "000",
  whatsThisFor: "",
  promoCode: "",
  purpose: "life",
  userNames: "Zeynep",
  chatExportName: "",
  wrapTitle: "Zeyne’s Story",
  whereDidYouMeet: "", locationVisited: "", tripStartDate: "", numberOfPeople: "", song: null,
  anniversaryDate: "",
  destinationCity: "Tokyo",
  travelHours: "220",
  delusionalHabit: "manifesting",
  birthYear: "1999",
  photos: [
    { name: "1", url: "/wrapped-portrait-1.png" },
    { name: "2", url: "/wrapped-portrait-2.png" },
    { name: "3", url: "/wrapped-portrait-3.png" },
  ],
  storyParagraph: "",
}

const mockAi: AiWrapContent = {
  intro: { 
    kicker: "Now streaming", 
    lines: ["The", "main character", "universe"], 
    sub: "Your year had range. Villain arc, glow up, redemption. All of it. Wrapped." 
  },
  share: {
    title: "Share your unhinged era",
    hashtag: "#YourStoryWrapped"
  },
  dataHighlight: { kicker: "Time on the clock", value: 365, label: "Days of memories", note: "A year full of memorable moments." },
  highlightCard: { kicker: "Core memory", title: "Tokyo nights", subtitle: "A city worth remembering" },
  topListTitle: "Favorite moments", topList: ["City walks", "Late nights", "Coffee", "Trips", "Photos"],
  statProfile: { name: "Zeynep", stat1Label: "Memories", stat1Value: "100", stat2Label: "Trips", stat2Value: "5", stat3Label: "Late nights", stat3Value: "12", stat4Label: "Coffee", stat4Value: "Many" },
  globalFootprint: { title: "City explorer", description1: "Always exploring.", description2: "A story in motion." },
  photoRanking: { title: "Favorite moments", items: ["City walks", "Late nights", "Coffee", "Trips", "Photos"] },
  blockRanking: { title: "Little rituals", items: ["Morning coffee", "Evening walks", "City lights", "Weekend trips", "Photo albums"] },
  summaryDashboard: { list1Title: "Moments", list1: ["City walks"], list2Title: "Memories", list2: ["Tokyo"], list3Title: "Rituals", list3: ["Coffee"], bottomMetric: "365", bottomMetricLabel: "Days" },
  finale: { title: "Your story", tagline: "A year to remember.", metricValue: "365", metricLabel: "days", topPercent: "1", topPercentLabel: "explorer" },
  personalityCard: { title: "Explorer", description: "A curious storyteller.", imagePrompt: "" },
}

export default function PreviewPlayerClient() {
  return (
    <WrapProvider>
      <PreviewInner />
    </WrapProvider>
  )
}

function PreviewInner() {
  const [i, setI] = useState(0)
  const pages = buildPages(sample, mockAi)
  const page = pages[i]
  return (
    <div className="fixed inset-0 bg-ink">
      <div className="absolute inset-0" style={{ backgroundColor: page.bg }}>
        {page.node}
      </div>
      <div className="absolute bottom-2 left-1/2 z-50 flex -translate-x-1/2 gap-1">
        {pages.map((_, n) => (
          <button
            key={n}
            onClick={() => setI(n)}
            className={`size-3 rounded-full border border-white ${n === i ? "bg-white" : "bg-transparent"}`}
          />
        ))}
      </div>
    </div>
  )
}
