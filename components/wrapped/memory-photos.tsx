"use client"

import { useRef, useState } from "react"
import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react"
import { type LocalPhoto, uploadBlobToSupabase } from "@/context/wrap-context"

export function MemoryPhotos({ photos, onChange }: { photos: LocalPhoto[]; onChange: (photos: LocalPhoto[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState("")
  const add = async (files: FileList | null) => {
    if (!files || busy) return
    setBusy(true); setError("")
    const next = [...photos]
    for (const file of Array.from(files).slice(0,14-next.length)) {
      try {
        const url = await uploadBlobToSupabase("", "wrap-assets", "", file)
        if (!url) throw new Error()
        next.push({ name: file.name, url })
      } catch { setError("A photo could not be uploaded. Use JPEG, PNG or WebP and try again.") }
    }
    onChange(next); setBusy(false)
    if (input.current) input.current.value = ""
  }
  const move = (i: number, d: number) => {
    const next = [...photos]; [next[i],next[i+d]] = [next[i+d],next[i]]; onChange(next)
  }
  return <div className="space-y-4">
    <p className="text-sm text-foreground/75">Add at least 3 photos. You can add up to 14 and rearrange them.</p>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={e=>add(e.target.files)} />
    <button type="button" disabled={busy || photos.length >= 14} onClick={()=>input.current?.click()}
      className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foreground/30 p-6 font-bold text-green disabled:opacity-50">
      <ImagePlus size={22}/>{busy ? "Uploading photos…" : "Choose photos"}
    </button>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {photos.map((photo,i)=><div key={photo.url} className="overflow-hidden rounded-xl bg-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.url} alt={"Memory " + (i+1)} className="aspect-square w-full object-cover"/>
        <div className="flex items-center justify-between p-2">
          <button type="button" aria-label="Move photo earlier" disabled={i===0} onClick={()=>move(i,-1)}><ArrowLeft size={16}/></button>
          <span className="text-xs">{i+1}</span>
          <button type="button" aria-label="Move photo later" disabled={i===photos.length-1} onClick={()=>move(i,1)}><ArrowRight size={16}/></button>
          <button type="button" aria-label="Remove photo" onClick={()=>onChange(photos.filter((_,j)=>i!==j))}><X size={16}/></button>
        </div>
      </div>)}
    </div>
    {error && <p role="alert" className="text-sm text-pink">{error}</p>}
  </div>
}
