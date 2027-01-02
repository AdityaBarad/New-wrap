"use client"

import { motion, useReducedMotion } from "framer-motion"
import type { WrapData } from "@/context/wrap-context"
import type { AiWrapContent } from "@/lib/ai-types"

const themes = {
  romance: { bg:"#281824", accent:"#ffadc8", ink:"#fff1ec" },
  scrapbook: { bg:"#292345", accent:"#ffd56f", ink:"#fff8e8" },
  minimal: { bg:"#161b22", accent:"#b7d8d0", ink:"#f4f1eb" }
}
export function CoupleStoryScene({ index, data, ai }: { index:number; data:WrapData; ai:AiWrapContent }) {
  const reduce = useReducedMotion()
  const theme = themes[data.storyTheme || "romance"] || themes.romance
  const photos = (data.photos || []).filter(Boolean)
  const scenes = [
    { label:"A story for two", title:data.userNames || data.wrapTitle, text:ai.intro?.sub || "Your story begins here." },
    { label:"The beginning", title:data.anniversaryDate ? new Date(data.anniversaryDate + "T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"}) : "How it began", text:data.whereDidYouMeet || ai.dataHighlight?.note || "" },
    { label:"A favorite memory", title:ai.highlightCard?.title || "The moment", text:ai.highlightCard?.subtitle || "" },
    { label:"Little things", title:ai.topListTitle || "Your little rituals", text:(ai.topList || []).slice(0,3).join(" · ") },
    { label:"Together", title:ai.personalityCard?.title || "A perfect pair", text:ai.personalityCard?.description || "" },
    { label:"The memories", title:ai.photoRanking?.title || "Our moments", text:(ai.photoRanking?.items || []).slice(0,3).join(" · ") },
    { label:"A message for you", title:"With love", text:data.dedication || ai.finale?.tagline || "" },
    { label:"The next chapter", title:data.wrapTitle || "To be continued", text:ai.finale?.tagline || "Here’s to the memories still to come." }
  ]
  const scene = scenes[index] || scenes[0]
  const photo = photos[index % Math.max(photos.length,1)]?.url
  return <div className="relative h-full w-full overflow-hidden" style={{background:theme.bg,color:theme.ink}}>
    {photo && <div className="absolute inset-0" style={{backgroundImage:"linear-gradient(0deg, rgba(0,0,0,.88), rgba(0,0,0,.1) 75%), url("+JSON.stringify(photo)+")",backgroundSize:"cover",backgroundPosition:"center"}}/>}
    <motion.div initial={reduce ? false : {opacity:0,y:18}} animate={{opacity:1,y:0}} transition={{duration:.55}}
      className="absolute inset-x-0 bottom-0 mx-auto max-w-3xl px-7 pb-16 pt-10 sm:px-12 sm:pb-20">
      <p className="text-xs font-bold uppercase tracking-[.25em]" style={{color:theme.accent}}>{String(index+1).padStart(2,"0")} / {scene.label}</p>
      <h2 className="mt-3 font-display text-4xl font-black leading-tight sm:text-6xl">{scene.title}</h2>
      <p className="mt-4 max-w-xl text-base leading-relaxed sm:text-xl">{scene.text}</p>
    </motion.div>
  </div>
}
