"use client";

import Link from "next/link";
import { useMemo } from "react";
import { loadAllLeads } from "@/lib/leadStore";
import { STYLE_REPORT_PRICE } from "@/lib/paywall";
import { loadAllResults } from "@/lib/result-store";

export function AdminInsightsClient() {
  const metrics = useMemo(() => {
    const results = loadAllResults();
    const leads = loadAllLeads();
    const paidResults = results.filter((result) => result.payment?.unlocked);
    const totalUsers = results.length;
    const conversionRate = totalUsers === 0 ? 0 : (paidResults.length / totalUsers) * 100;
    const revenue = (paidResults.length * STYLE_REPORT_PRICE.inr) / 100;

    return {
      totalUsers,
      paidUsers: paidResults.length,
      conversionRate,
      revenue,
      leads: leads.length
    };
  }, []);

  return (
    <main className="min-h-screen px-4 py-10 md:px-8">
      <div className="mx-auto grid max-w-6xl gap-6">
        <header className="rounded-[2.5rem] border border-ink/10 bg-white/80 p-8 shadow-poster">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rust">Admin Insights</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">Launch Snapshot</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-ink/70">
            Client-side metrics based on stored local usage data. This is meant for rapid validation before a full backend dashboard exists.
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-4">
          {[
            { label: "Total Users", value: metrics.totalUsers },
            { label: "Conversion Rate", value: `${metrics.conversionRate.toFixed(1)}%` },
            { label: "Revenue", value: `INR ${metrics.revenue.toFixed(0)}` },
            { label: "Saved Emails", value: metrics.leads }
          ].map((card) => (
            <div key={card.label} className="rounded-[2rem] border border-ink/10 bg-white/80 p-5 shadow-poster">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rust">{card.label}</p>
              <p className="mt-3 text-4xl font-semibold tracking-tight text-ink">{card.value}</p>
            </div>
          ))}
        </section>

        <div>
          <Link
            href="/"
            className="inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand"
          >
            Back Home
          </Link>
        </div>
      </div>
    </main>
  );
}
