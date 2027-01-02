"use client"
import { useState } from "react"

export function LockedWrap({ slug }: { slug: string }) {
  const [password,setPassword] = useState("")
  const [error,setError] = useState("")
  const [busy,setBusy] = useState(false)
  return <main className="min-h-screen bg-ink flex items-center justify-center px-5 text-cream">
    <form className="w-full max-w-sm rounded-2xl border border-cream/20 p-6" onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError("")
      try {
        const res = await fetch("/api/verify-password",{ method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify({slug,password}) })
        if (!res.ok) throw new Error()
        window.location.reload()
      } catch { setError("Unable to unlock. Check your password and try again."); setBusy(false) }
    }}>
      <h1 className="text-3xl font-bold">A private Wrap</h1>
      <p className="mt-2 text-cream/70">Enter the password shared by the creator.</p>
      <input className="mt-5 w-full rounded-lg bg-white/10 p-3" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={256} aria-label="Wrap password" />
      {error && <p role="alert" className="mt-3 text-pink">{error}</p>}
      <button className="mt-4 w-full rounded-full bg-green p-3 font-bold text-ink" disabled={busy}>{busy ? "Unlocking…" : "Unlock"}</button>
    </form>
  </main>
}
