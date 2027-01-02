"use client"

import { Pop } from "./motion"

const occasions = [
  ["Anniversary","Celebrate the first date, the little rituals and everything since."],
  ["Birthday","Make a personal tribute from favorite photos and memories."],
  ["Long distance","Share a story link across the miles when you cannot be together."]
]
export function Testimonials() {
  return <section id="testimonials" className="w-full bg-ink px-4 py-20 md:px-8">
    <div className="mx-auto max-w-6xl">
      <Pop from="up"><p className="font-display text-sm font-bold uppercase tracking-widest text-green">Gift inspiration</p>
        <h2 className="mt-3 font-display text-5xl font-black uppercase tracking-tighter text-cream md:text-7xl">Moments to celebrate</h2>
      </Pop>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {occasions.map(([title,description])=><article key={title} className="rounded-2xl border border-cream/20 p-6 text-cream">
          <h3 className="text-2xl font-bold text-pink">{title}</h3><p className="mt-3 text-cream/70">{description}</p>
        </article>)}
      </div>
    </div>
  </section>
}
