import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-4 py-10 md:px-8">
      <div className="mx-auto max-w-4xl rounded-[2.5rem] border border-ink/10 bg-white/80 p-8 shadow-poster">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rust">Privacy</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">Privacy Policy</h1>
        <div className="mt-6 grid gap-6 text-sm leading-7 text-ink/75">
          <p>
            StyleScope AI processes uploaded portrait images to create a limited style analysis report and AI-generated style previews.
            We keep the analysis scope narrow and do not intentionally analyze identity, age, ethnicity, attractiveness, or medical conditions.
          </p>
          <p>
            Uploaded images are used as input for analysis and preview generation. Local browser storage may retain report data on the device for repeat access.
            Payment handling is performed through Razorpay, and payment credentials are not stored directly in this app.
          </p>
          <p>
            Basic analytics events and estimated AI generation cost logs are recorded to help understand funnel performance, reliability, and monetization.
            If you deploy this product publicly, you should update this policy with your real storage, retention, and support practices.
          </p>
        </div>
        <Link href="/" className="mt-8 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand">
          Back Home
        </Link>
      </div>
    </main>
  );
}
