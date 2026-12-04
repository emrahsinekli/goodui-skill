import localFont from "next/font/local"

const display = localFont({ src: "./fonts/Fraunces.woff2", variable: "--font-display" })

export function Good({ onOpen }: { onOpen: () => void }) {
  return (
    <section className={`min-h-dvh ${display.variable}`}>
      <h1 className="font-display text-5xl text-balance">High water at Falmouth</h1>
      <img src="/tide.png" alt="Tide curve for Monday" className="rounded-md" />
      <button onClick={onOpen} className="outline-none focus-visible:ring-2 focus-visible:ring-teal-700 transition-colors">
        See the week
      </button>
      <footer>© {new Date().getFullYear()} Falmouth Harbour Office</footer>
    </section>
  )
}
