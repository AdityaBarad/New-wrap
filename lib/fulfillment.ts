import { NextRequest } from "next/server"
import { serverDb } from "@/lib/server-db"
import { POST as generateText } from "@/app/api/generate-wrap/route"
import { POST as generateImage } from "@/app/api/generate-image/route"
import { POST as uploadAsset } from "@/app/api/upload-asset/route"
import { POST as saveWrap } from "@/app/api/save-wrap/route"

function internalRequest(body: unknown) {
  const user = process.env.ADMIN_USERNAME, password = process.env.ADMIN_PASSWORD
  if (!user || !password) throw new Error("Server credentials not configured")
  return new NextRequest("http://localhost/api/admin/worker", {
    method: "POST", headers: { "Content-Type": "application/json",
      Authorization: "Basic " + Buffer.from(user + ":" + password).toString("base64") },
    body: JSON.stringify(body)
  })
}
export async function runFulfillment(requestedSlug?: string) {
  const db = serverDb()
  const { data: slug, error } = await db.rpc("claim_wrap_job", { p_slug: requestedSlug || null })
  if (error) throw error
  if (!slug) return null
  try {
    const { data: w, error: readError } = await db.from("wraps").select("*, plan:plans(name)").eq("slug",slug).single()
    if (readError || !w) throw new Error("Wrap missing")
    if (w.status !== "generated") {
      const payload = { slug, purpose:w.purpose, userNames:w.user_names, anniversaryDate:w.anniversary_date,
        destinationCity:w.destination_city, travelHours:w.travel_hours, whereDidYouMeet:w.where_did_you_meet,
        locationVisited:w.location_visited, tripStartDate:w.trip_start_date, numberOfPeople:w.number_of_people,
        delusionalHabit:w.delusional_habit, birthYear:w.birth_year, storyParagraph:w.story_paragraph,
        photoCount:(w.photo_urls || []).filter(Boolean).length }
      const text = await generateText(internalRequest(payload))
      if (!text.ok) throw new Error("Text generation failed")
      const { content } = await text.json()
      let imageUrl: string | null = null
      if (content.personalityCard?.imagePrompt) {
        const image = await generateImage(internalRequest({ slug, prompt:content.personalityCard.imagePrompt }))
        if (!image.ok) throw new Error("Image generation failed")
        const form = new FormData()
        form.append("file", await image.blob(), "personality.png")
        const upload = await uploadAsset(new NextRequest("http://localhost/api/admin/upload-asset", {
          method:"POST", headers: { Authorization: internalRequest({}).headers.get("authorization")! }, body:form
        }))
        if (!upload.ok) throw new Error("Image upload failed")
        imageUrl = (await upload.json()).url
      }
      const saved = await saveWrap(internalRequest({ wrapData:{slug}, aiContent:content,
        personalityImageUrl:imageUrl, photoUrls:(w.photo_urls || []).filter(Boolean) }))
      if (!saved.ok) throw new Error("Saving wrap failed")
    }
    const plan = Array.isArray(w.plan) ? w.plan[0]?.name : w.plan?.name
    if (plan === "elite") {
      const { error: activationError } = await db.from("wraps").update({ is_active:true }).eq("slug",slug)
      if (activationError) throw activationError
    }
    const { error: finishError } = await db.from("wrap_fulfillment_jobs").update({ state:"done", lease_until:null, updated_at:new Date().toISOString() }).eq("slug",slug)
    if (finishError) throw finishError
    return slug as string
  } catch (err) {
    await db.from("wrap_fulfillment_jobs").update({ state:"pending", lease_until:null,
      next_attempt:new Date(Date.now()+15*60000).toISOString(), updated_at:new Date().toISOString() }).eq("slug",slug)
    throw err
  }
}
