import { Inter } from "next/font/google"

const inter = Inter({ subsets: ["latin"] })

export function Hero() {
  return (
    <section className={`h-screen ${inter.className}`}>
      <p className="text-xs uppercase tracking-widest text-muted-foreground">The future of work</p>
      <h1 className="bg-gradient-to-r from-purple-600 to-blue-500 bg-clip-text text-transparent">Supercharge your workflow</h1>
      <img src="/hero.png" className="rounded-xl" />
      <div onClick={() => alert("hi")} className="cursor-pointer">Open</div>
      <button className="focus:outline-none transition-all bg-indigo-600 shadow-purple-500/50 shadow-lg">Get started →</button>
      <div className="rounded-2xl border hover:scale-105 transition-transform">🚀 Fast</div>
      <span tabIndex={2}>Odd order</span>
      <footer>© 2024 Supercharge Inc.</footer>
    </section>
  )
}
