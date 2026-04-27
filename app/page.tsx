import Link from "next/link";
import { UploadForm } from "@/components/upload-form";

const trustSignals = ["Your photo is private", "No signup required", "Instant AI results"];

const sampleResults = [
  {
    name: "Before",
    tone: "Soft neutral portrait",
    accent: "bg-[linear-gradient(180deg,#ddd4c8,#bca996)]"
  },
  {
    name: "After",
    tone: "Sharper crop + styled fit",
    accent: "bg-[linear-gradient(180deg,#d9e0e5,#8c9fb0)]"
  },
  {
    name: "After",
    tone: "Warmer palette + cleaner silhouette",
    accent: "bg-[linear-gradient(180deg,#ead7c8,#b97d62)]"
  }
];

export default function HomePage() {
  return (
    <main className="min-h-screen px-4 py-8 md:px-8 md:py-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 rounded-[2.75rem] border border-ink/10 bg-[linear-gradient(135deg,#fffaf3,#efe1d1)] p-6 shadow-poster md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-rust">AI Style App</p>
              <h1 className="mt-3 max-w-4xl text-4xl font-semibold tracking-tight md:text-6xl">
                Find your best hairstyle and outfit in seconds using AI
              </h1>
              <p className="mt-4 max-w-2xl text-lg leading-8 text-ink/72">
                Upload your photo - see your best look instantly.
              </p>
            </div>
            <nav className="flex flex-wrap gap-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink/70">
              <Link href="#upload">Try Free</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/admin">Admin</Link>
            </nav>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="grid gap-4">
              <div className="flex flex-wrap gap-3">
                {trustSignals.map((signal) => (
                  <span
                    key={signal}
                    className="rounded-full border border-ink/10 bg-white/75 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-ink/70"
                  >
                    {signal}
                  </span>
                ))}
              </div>

              <div className="mt-2">
                <a
                  href="#upload"
                  className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand"
                >
                  Try Free
                </a>
              </div>
            </div>

            <div className="grid gap-3 rounded-[2rem] border border-ink/10 bg-ink p-5 text-sand">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sand/60">Why It Converts</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  "Upload",
                  "See Free Previews",
                  "Unlock Full Report"
                ].map((step, index) => (
                  <div key={step} className="rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sand/60">
                      Step {index + 1}
                    </p>
                    <p className="mt-2 text-lg font-semibold tracking-tight">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        <section className="mb-8 rounded-[2.5rem] border border-ink/10 bg-white/75 p-6 shadow-poster">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rust">Real AI-generated results</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Before and after style transformations</h2>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {sampleResults.map((sample, index) => (
              <div key={`${sample.name}-${index}`} className="rounded-[2rem] border border-ink/10 bg-sand/45 p-4">
                <div className={`aspect-[4/5] rounded-[1.5rem] ${sample.accent} p-4`}>
                  <div className="flex h-full items-end rounded-[1.25rem] border border-white/25 bg-[radial-gradient(circle_at_50%_20%,rgba(255,255,255,0.22),transparent_28%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(0,0,0,0.08))] p-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/85">{sample.name}</p>
                      <p className="mt-2 text-lg font-semibold tracking-tight text-white">{sample.tone}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="upload" className="mb-8">
          <UploadForm />
        </section>
      </div>
    </main>
  );
}
