import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-screen px-4 py-10 md:px-8">
      <div className="mx-auto max-w-4xl rounded-[2.5rem] border border-ink/10 bg-white/80 p-8 shadow-poster">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rust">Terms</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">Terms of Use</h1>
        <div className="mt-6 grid gap-6 text-sm leading-7 text-ink/75">
          <p>
            StyleScope AI provides visual style guidance for informational and personal styling purposes only.
            Results are heuristic and AI-assisted, so they should not be treated as professional medical, legal, or identity-related advice.
          </p>
          <p>
            Paid unlocks grant access to the full generated report for the associated result. Because AI generation carries real compute cost,
            refunds and payment handling should follow the policy you publish alongside your deployment.
          </p>
          <p>
            By using the app, you confirm that you have the right to upload the image and request processing for style analysis.
            You should customize these terms before public launch to match your business entity, refund policy, and jurisdiction.
          </p>
        </div>
        <Link href="/" className="mt-8 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand">
          Back Home
        </Link>
      </div>
    </main>
  );
}
