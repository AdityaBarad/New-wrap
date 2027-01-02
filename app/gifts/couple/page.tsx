import type { Metadata } from "next"
export const metadata: Metadata = {
  title: "Personalized Couple Story Gifts | Wrapsy",
  description: "Create a cinematic love story with your photos and memories for an anniversary, birthday or surprise."
}
export default function CoupleGiftPage() {
  return <main className="min-h-screen bg-ink text-cream px-5 py-10 sm:px-10">
    <div className="mx-auto max-w-5xl">
      <a href="/" className="font-display font-black tracking-widest text-green">WRAPSY</a>
      <section className="py-16 md:py-24">
        <p className="text-sm font-bold uppercase tracking-widest text-pink">Personalized couple gifts</p>
        <h1 className="mt-5 max-w-3xl font-display text-5xl font-black uppercase leading-[0.9] tracking-tighter md:text-8xl">Your love story, wrapped.</h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/75">Turn your photos, first date and inside jokes into a cinematic story your partner can open on their phone.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a className="rounded-full bg-green px-6 py-4 font-bold text-ink" href="/create?purpose=couple">Create a couple gift</a>
          <a className="rounded-full border border-cream/30 px-6 py-4 font-bold" href="/#popular-wraps">Explore example Wraps</a>
        </div>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["01","Choose your moments","Add at least three photos and the memories you want to celebrate."],
          ["02","Tell your story","Share a few details, from your first meeting to your favorite rituals."],
          ["03","Share the surprise","Choose a plan at checkout and share the finished story link with your partner."]
        ].map(([n,title,body])=><article key={n} className="rounded-2xl border border-cream/20 bg-white/5 p-6">
          <span className="font-display text-3xl font-black text-pink">{n}</span>
          <h2 className="mt-3 text-xl font-bold">{title}</h2><p className="mt-2 text-cream/70">{body}</p>
        </article>)}
      </section>
      <p className="mt-8 text-sm text-cream/60">For anniversaries, birthdays and thoughtful surprises. Delivery time depends on your plan.</p>
    </div>
  </main>
}
