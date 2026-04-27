import type { Metadata } from "next";
import { PosthogInit } from "@/components/posthog-init";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "StyleScope AI",
  description: "Upload a portrait and unlock a visual-first AI style report with safe, narrow style analysis.",
  openGraph: {
    title: "StyleScope AI",
    description: "Visual style reports from a single portrait upload.",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "StyleScope AI",
    description: "Visual style reports from a single portrait upload."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-sand text-ink">
        <PosthogInit />
        {children}
      </body>
    </html>
  );
}
