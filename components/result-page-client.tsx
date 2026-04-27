"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { track, trackEvent } from "@/lib/analytics";
import { InfographicPoster } from "@/components/infographic-poster";
import { FeedbackRating, loadFeedback, saveFeedback } from "@/lib/feedbackStore";
import { getPreviewableAssets } from "@/lib/poster";
import { FREE_PREVIEW_COUNT, STYLE_REPORT_PRICE, getAllowedPreviewAssetIds } from "@/lib/paywall";
import { loadResult, StoredResult, updateStoredResult } from "@/lib/result-store";
import { loadLead, saveLead } from "@/lib/leadStore";
import {
  RazorpayOrderResponse,
  RazorpayVerifyResponse,
  StylePreviewGenerationResponse
} from "@/lib/types";

const PREVIEW_REQUEST_CONCURRENCY = 2;

type PreviewProgress = {
  total: number;
  completed: number;
  failed: number;
};

type ShareFormat = "poster" | "square";

type RazorpayWindow = Window & {
  Razorpay?: new (options: {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    handler: (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => void;
    modal?: {
      ondismiss?: () => void;
    };
    theme?: {
      color?: string;
    };
  }) => { open: () => void };
};

function downloadFile(dataUrl: string, name: string) {
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = name;
  anchor.click();
}

export function ResultPageClient({ id }: { id: string }) {
  const [result, setResult] = useState<StoredResult | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isExporting, setIsExporting] = useState<"png" | "pdf" | null>(null);
  const [shareLoading, setShareLoading] = useState<ShareFormat | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<FeedbackRating | null>(null);
  const [feedbackImprovement, setFeedbackImprovement] = useState("");
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [email, setEmail] = useState("");
  const [emailSaved, setEmailSaved] = useState(false);
  const [progress, setProgress] = useState<PreviewProgress>({ total: 0, completed: 0, failed: 0 });
  const startedGenerationRef = useRef<Set<string>>(new Set());
  const generationRunningRef = useRef(false);
  const trackedFreePreviewRef = useRef(false);
  const trackedPaidPreviewRef = useRef(false);
  const trackedPaywallViewRef = useRef(false);
  const feedbackPromptedRef = useRef(false);
  const posterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    trackEvent("page_view", { page: "result", resultId: id });
    track("page_view", { page: "result", resultId: id });

    const stored = loadResult(id);
    const existingFeedback = loadFeedback(id);

    setResult(stored);
    setIsUnlocked(Boolean(stored?.payment?.unlocked && stored.payment.unlockToken));
    setFeedbackRating(existingFeedback?.rating ?? null);
    setFeedbackImprovement(existingFeedback?.improvement ?? "");
    setFeedbackSaved(Boolean(existingFeedback));
    const existingLead = loadLead(id);
    setEmail(existingLead?.email ?? "");
    setEmailSaved(Boolean(existingLead));
    setFeedbackOpen(false);
    setError(null);
    setProgress({ total: 0, completed: 0, failed: 0 });
    startedGenerationRef.current = new Set();
    generationRunningRef.current = false;
    trackedFreePreviewRef.current = false;
    trackedPaidPreviewRef.current = false;
    trackedPaywallViewRef.current = false;
    feedbackPromptedRef.current = Boolean(existingFeedback);
  }, [id]);

  useEffect(() => {
    setIsUnlocked(Boolean(result?.payment?.unlocked && result.payment.unlockToken));
  }, [result]);

  useEffect(() => {
    if (!result || isUnlocked || trackedPaywallViewRef.current) {
      return;
    }

    trackedPaywallViewRef.current = true;
    trackEvent("paywall_viewed", { resultId: result.analysis.id });
    track("paywall_seen", { resultId: result.analysis.id });
  }, [result, isUnlocked]);

  const mergeGeneratedPreviews = (nextPreviews: Record<string, string>) => {
    const next = updateStoredResult(id, (current) => ({
      ...current,
      generatedPreviews: {
        ...(current.generatedPreviews ?? {}),
        ...nextPreviews
      }
    }));

    if (next) {
      setResult(next);
    }
  };

  const generatePreviewIfNeeded = async (targetResult: StoredResult | null = result) => {
    if (!targetResult || generationRunningRef.current) {
      return;
    }

    const allAssets = getPreviewableAssets(targetResult.analysis);
    const allowedIds = new Set(
      getAllowedPreviewAssetIds(
        targetResult.analysis,
        Boolean(targetResult.payment?.unlocked && targetResult.payment.unlockToken)
      )
    );
    const missingAssets = allAssets.filter((asset) => {
      const alreadyGenerated = Boolean(targetResult.generatedPreviews?.[asset.id]);
      const alreadyAttempted = startedGenerationRef.current.has(asset.id);
      return allowedIds.has(asset.id) && !alreadyGenerated && !alreadyAttempted;
    });

    if (missingAssets.length === 0) {
      return;
    }

    for (const asset of missingAssets) {
      startedGenerationRef.current.add(asset.id);
    }

    generationRunningRef.current = true;
    setLoading(true);
    setError(null);
    setProgress((current) => ({
      total: Math.max(current.total, missingAssets.length),
      completed: current.completed,
      failed: current.failed
    }));

    try {
      let nextIndex = 0;

      const runSingleAsset = async (assetId: string) => {
        const response = await fetch("/api/style-previews", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            portraitImage: targetResult.portraitImage,
            analysis: targetResult.analysis,
            assetIds: [assetId],
            unlockToken: targetResult.payment?.unlockToken
          })
        });

        const payload = (await response.json()) as StylePreviewGenerationResponse | { error: string };

        if (!response.ok || "error" in payload) {
          throw new Error("error" in payload ? payload.error : `Preview generation failed for ${assetId}.`);
        }

        if (Object.keys(payload.previews).length > 0) {
          mergeGeneratedPreviews(payload.previews);
        }

        if (payload.status !== "ok" && payload.error) {
          throw new Error(payload.error);
        }
      };

      const workers = Array.from(
        { length: Math.min(PREVIEW_REQUEST_CONCURRENCY, missingAssets.length) },
        async () => {
          while (nextIndex < missingAssets.length) {
            const asset = missingAssets[nextIndex];
            nextIndex += 1;

            try {
              await runSingleAsset(asset.id);
              setProgress((current) => ({
                ...current,
                completed: current.completed + 1
              }));
            } catch (caughtError) {
              const message =
                caughtError instanceof Error
                  ? `${asset.label}: ${caughtError.message}`
                  : `${asset.label}: Preview generation failed.`;

              setProgress((current) => ({
                ...current,
                completed: current.completed + 1,
                failed: current.failed + 1
              }));
              setError((current) => (current ? `${current} | ${message}` : message));
            }
          }
        }
      );

      await Promise.all(workers);

      if (missingAssets.length > 0 && progress.completed + missingAssets.length === 0) {
        setError("Preview generation did not return any images.");
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Preview generation failed.");
    } finally {
      generationRunningRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!result) {
      return;
    }

    const allAssets = getPreviewableAssets(result.analysis);
    const allowedIds = new Set(
      getAllowedPreviewAssetIds(result.analysis, Boolean(result.payment?.unlocked && result.payment.unlockToken))
    );
    const missingAssets = allAssets.filter(
      (asset) =>
        allowedIds.has(asset.id) &&
        !result.generatedPreviews?.[asset.id] &&
        !startedGenerationRef.current.has(asset.id)
    );

    if (missingAssets.length === 0 || generationRunningRef.current) {
      return;
    }

    void generatePreviewIfNeeded();
  }, [id, result, isUnlocked, loading]);

  const exportPng = async () => {
    if (!posterRef.current) {
      return;
    }

    setIsExporting("png");
    try {
      const dataUrl = await toPng(posterRef.current, {
        cacheBust: true,
        pixelRatio: 2
      });
      downloadFile(dataUrl, `${id}.png`);
      trackEvent("download_png", { resultId: id });
      track("download_png", { resultId: id });
    } finally {
      setIsExporting(null);
    }
  };

  const exportPdf = async () => {
    if (!posterRef.current) {
      return;
    }

    setIsExporting("pdf");
    try {
      const dataUrl = await toPng(posterRef.current, {
        cacheBust: true,
        pixelRatio: 2
      });
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "px",
        format: [1600, 2200]
      });
      pdf.addImage(dataUrl, "PNG", 0, 0, 1600, 2200);
      pdf.save(`${id}.pdf`);
      trackEvent("download_pdf", { resultId: id });
      track("download_pdf", { resultId: id });
    } finally {
      setIsExporting(null);
    }
  };

  const createPosterDataUrl = async () => {
    if (!posterRef.current) {
      throw new Error("Poster preview is not ready.");
    }

    const posterDataUrl = await toPng(posterRef.current, {
      cacheBust: true,
      pixelRatio: 2
    });
    const image = new Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Unable to load poster image."));
      image.src = posterDataUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height + 120;
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas is not available.");
    }

    context.fillStyle = "#f6efe6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    context.fillStyle = "#6b5a4d";
    context.font = "600 42px sans-serif";
    context.textAlign = "center";
    context.fillText("Generated with AI Style App", canvas.width / 2, canvas.height - 44);

    return canvas.toDataURL("image/png");
  };

  const createSquareShareDataUrl = async () => {
    const posterDataUrl = await createPosterDataUrl();
    const image = new Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Unable to load poster image."));
      image.src = posterDataUrl;
    });

    const size = 1600;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Canvas is not available.");
    }

    context.fillStyle = "#f6efe6";
    context.fillRect(0, 0, size, size);

    const scale = Math.min(size / image.width, size / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    const offsetX = (size - drawWidth) / 2;
    const offsetY = (size - drawHeight) / 2;
    context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);

    context.fillStyle = "#6b5a4d";
    context.font = "600 34px sans-serif";
    context.textAlign = "center";
    context.fillText("Generated with AI Style App", size / 2, size - 40);

    return canvas.toDataURL("image/png");
  };

  const sharePoster = async () => {
    setShareLoading("poster");
    try {
      const dataUrl = await createPosterDataUrl();
      downloadFile(dataUrl, `${id}-share.png`);
      trackEvent("share_result", { resultId: id, format: "poster" });
    } finally {
      setShareLoading(null);
    }
  };

  const downloadSquareShare = async () => {
    setShareLoading("square");
    try {
      const dataUrl = await createSquareShareDataUrl();
      downloadFile(dataUrl, `${id}-instagram-square.png`);
      trackEvent("share_result", { resultId: id, format: "square" });
    } finally {
      setShareLoading(null);
    }
  };

  const copyShareLink = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    await navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    trackEvent("share_link_copied", { resultId: id });
    window.setTimeout(() => setShareCopied(false), 2000);
  };

  const shareOnWhatsApp = () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const text = encodeURIComponent(`Check out my AI style report: ${shareUrl}`);
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
    trackEvent("share_whatsapp", { resultId: id });
  };

    const generatedCount = Object.keys(result?.generatedPreviews ?? {}).length;
  const totalAssets = result ? getPreviewableAssets(result.analysis).length : 0;
  const unlocked = isUnlocked;
  const freeUnlockedCount = Math.min(FREE_PREVIEW_COUNT, totalAssets);
  const lockedCount = Math.max(totalAssets - freeUnlockedCount, 0);
  const completedCount = Math.max(generatedCount + progress.failed, progress.completed);

  useEffect(() => {
    if (!result) {
      return;
    }

    if (!trackedFreePreviewRef.current && generatedCount > 0) {
      trackedFreePreviewRef.current = true;
      trackEvent("free_preview_generated", {
        resultId: result.analysis.id,
        generatedCount: Math.min(generatedCount, FREE_PREVIEW_COUNT)
      });
      track("analysis_complete", {
        resultId: result.analysis.id,
        generatedCount: Math.min(generatedCount, FREE_PREVIEW_COUNT)
      });
    }

    if (isUnlocked && !trackedPaidPreviewRef.current && generatedCount > FREE_PREVIEW_COUNT) {
      trackedPaidPreviewRef.current = true;
      trackEvent("paid_previews_generated", {
        resultId: result.analysis.id,
        generatedCount
      });
    }
  }, [result, generatedCount, isUnlocked]);

  useEffect(() => {
    if (!result || feedbackPromptedRef.current || generatedCount === 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setFeedbackOpen(true);
      feedbackPromptedRef.current = true;
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [result, generatedCount]);

  const startUnlock = async () => {
    if (!result) {
      return;
    }

    setPaymentLoading(true);
    setError(null);
    trackEvent("checkout_started", {
      resultId: result.analysis.id,
      amountInPaise: STYLE_REPORT_PRICE.inr
    });
    track("checkout_started", {
      resultId: result.analysis.id,
      amountInPaise: STYLE_REPORT_PRICE.inr
    });

    try {
      const orderResponse = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ resultId: result.analysis.id })
      });

      const orderPayload = (await orderResponse.json()) as RazorpayOrderResponse | { error: string };
      if (!orderResponse.ok || "error" in orderPayload) {
        throw new Error("error" in orderPayload ? orderPayload.error : "Unable to create payment order.");
      }

      const RazorpayCtor = (window as RazorpayWindow).Razorpay;
      if (!RazorpayCtor) {
        throw new Error("Razorpay checkout did not load.");
      }

      const checkout = new RazorpayCtor({
        key: orderPayload.keyId,
        amount: orderPayload.amount,
        currency: orderPayload.currency,
        name: "AI Style Analysis",
        description: orderPayload.productLabel,
        order_id: orderPayload.orderId,
        handler: (paymentResponse) => {
          void (async () => {
            try {
              const verifyResponse = await fetch("/api/payments/razorpay/verify", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  resultId: result.analysis.id,
                  ...paymentResponse
                })
              });

              const verifyPayload = (await verifyResponse.json()) as RazorpayVerifyResponse | { error: string };
              if (!verifyResponse.ok || "error" in verifyPayload) {
                throw new Error("error" in verifyPayload ? verifyPayload.error : "Payment verification failed.");
              }

              const next = updateStoredResult(id, (current) => ({
                ...current,
                payment: {
                  unlocked: verifyPayload.unlocked,
                  unlockToken: verifyPayload.unlockToken,
                  razorpayOrderId: verifyPayload.razorpayOrderId,
                  razorpayPaymentId: verifyPayload.razorpayPaymentId,
                  verifiedAt: verifyPayload.verifiedAt
                }
              }));

              if (next) {
                trackEvent("payment_success", {
                  resultId: result.analysis.id,
                  orderId: verifyPayload.razorpayOrderId,
                  paymentId: verifyPayload.razorpayPaymentId
                });
                track("payment_success", {
                  resultId: result.analysis.id,
                  orderId: verifyPayload.razorpayOrderId
                });
                setIsUnlocked(true);
                setResult(next);
                setError(null);
                void generatePreviewIfNeeded(next);
              }
            } catch (caughtError) {
              setError(
                caughtError instanceof Error ? caughtError.message : "Payment verification failed."
              );
              trackEvent("payment_failed", {
                resultId: result.analysis.id,
                stage: "verification",
                error: caughtError instanceof Error ? caughtError.message : "unknown"
              });
              track("payment_failed", {
                resultId: result.analysis.id,
                stage: "verification"
              });
            } finally {
              setPaymentLoading(false);
            }
          })();
        },
        modal: {
          ondismiss: () => {
            setPaymentLoading(false);
            trackEvent("payment_failed", {
              resultId: result.analysis.id,
              stage: "checkout_dismissed"
            });
            track("payment_failed", {
              resultId: result.analysis.id,
              stage: "checkout_dismissed"
            });
          }
        },
        theme: {
          color: "#9f4f3f"
        }
      });

      checkout.open();
    } catch (caughtError) {
      setPaymentLoading(false);
      trackEvent("payment_failed", {
        resultId: result.analysis.id,
        stage: "checkout_started",
        error: caughtError instanceof Error ? caughtError.message : "unknown"
      });
      track("payment_failed", {
        resultId: result.analysis.id,
        stage: "checkout_started"
      });
      setError(caughtError instanceof Error ? caughtError.message : "Unable to start payment.");
    }
  };

  const submitFeedback = () => {
    if (!result || !feedbackRating) {
      return;
    }

    saveFeedback({
      resultId: result.analysis.id,
      rating: feedbackRating,
      improvement: feedbackImprovement.trim(),
      createdAt: new Date().toISOString()
    });
    setFeedbackSaved(true);
    setFeedbackOpen(false);
    trackEvent("feedback_submitted", {
      resultId: result.analysis.id,
      rating: feedbackRating
    });
  };

  const saveEmailLead = () => {
    if (!result || !email.trim()) {
      return;
    }

    saveLead({
      resultId: result.analysis.id,
      email: email.trim(),
      createdAt: new Date().toISOString()
    });
    setEmailSaved(true);
    trackEvent("lead_captured", {
      resultId: result.analysis.id
    });
  };

  if (!result) {
    return (
      <main className="min-h-screen px-4 py-10 md:px-8">
        <div className="mx-auto max-w-4xl rounded-[32px] border border-ink/10 bg-white/80 p-8 shadow-poster">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Result not found</h1>
          <p className="mt-4 text-sm text-ink/70">Return to upload and generate a new poster.</p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand"
          >
            Back to upload
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-8 md:px-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="mx-auto grid max-w-[1680px] gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[32px] border border-ink/10 bg-white/80 p-5 shadow-poster">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-ink">Poster preview</h1>
            <p className="text-sm text-ink/65">{id}</p>
            {loading ? (
              <p className="mt-2 text-sm text-ink/70">
                Generating your best styles... {completedCount}/{totalAssets} complete
                {progress.failed > 0 ? `, ${progress.failed} failed` : ""}
              </p>
            ) : null}
            {!loading && generatedCount > 0 ? (
              <p className="mt-2 text-sm text-emerald-700">
                AI style previews ready: {generatedCount}/{totalAssets}
                {progress.failed > 0 ? `, ${progress.failed} failed` : ""}
              </p>
            ) : null}
            {!loading && generatedCount === 0 && error ? (
              <p className="mt-2 text-sm text-red-700">{error}</p>
            ) : null}
            {!loading && generatedCount > 0 && error ? (
              <p className="mt-2 text-sm text-amber-700">{error}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void sharePoster()}
              disabled={shareLoading !== null}
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink disabled:text-ink/40"
            >
              {shareLoading === "poster" ? "Preparing Share..." : "Share My Style"}
            </button>
            <button
              type="button"
              onClick={() => void copyShareLink()}
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink"
            >
              {shareCopied ? "Link Copied" : "Copy Link"}
            </button>
            <button
              type="button"
              onClick={() => shareOnWhatsApp()}
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink"
            >
              WhatsApp Share
            </button>
            <button
              type="button"
              onClick={() => void downloadSquareShare()}
              disabled={shareLoading !== null}
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink disabled:text-ink/40"
            >
              {shareLoading === "square" ? "Preparing Square..." : "Instagram Square"}
            </button>
            <button
              type="button"
              onClick={() => void exportPng()}
              disabled={isExporting !== null || !unlocked}
              className="rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand disabled:bg-ink/30"
            >
              {isExporting === "png" ? "Exporting PNG..." : unlocked ? "Download PNG" : "Unlock For PNG"}
            </button>
            <button
              type="button"
              onClick={() => void exportPdf()}
              disabled={isExporting !== null || !unlocked}
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink disabled:text-ink/40"
            >
              {isExporting === "pdf" ? "Exporting PDF..." : unlocked ? "Download PDF" : "Unlock For PDF"}
            </button>
            <Link
              href="/"
              className="rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink"
            >
              Back to upload
            </Link>
          </div>
        </div>

        {!unlocked ? (
          <section className="grid gap-4 rounded-[36px] border border-rust/15 bg-[linear-gradient(180deg,rgba(255,249,244,0.96),rgba(247,238,230,0.98))] p-6 shadow-poster lg:grid-cols-[1.2fr_0.8fr]">
            <div className="grid gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-rust">Your best styles are ready</p>
              <h2 className="text-3xl font-semibold tracking-tight text-ink">
                Unlock 25+ AI previews tailored to you
              </h2>
              <div className="grid gap-2 text-sm text-ink/70">
                <p>✔ Hairstyle recommendations</p>
                <p>✔ Outfit combinations</p>
                <p>✔ Color matching</p>
              </div>
            </div>
            <div className="grid content-start gap-4 rounded-[28px] border border-ink/10 bg-white/85 p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rust">Full Report</p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">INR 299</p>
                </div>
                <span className="rounded-full border border-ink/10 bg-sand px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/65">
                  Razorpay
                </span>
              </div>
              <button
                type="button"
                onClick={() => void startUnlock()}
                disabled={paymentLoading}
                className="rounded-full bg-rust px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand disabled:bg-rust/40"
              >
                {paymentLoading ? "Opening Checkout..." : `Unlock Full Report - INR ${STYLE_REPORT_PRICE.inr / 100}`}
              </button>
              <p className="text-xs leading-6 text-ink/60">One-time price. Instant results.</p>
            </div>
          </section>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-[32px] border border-emerald-200 bg-emerald-50 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-emerald-800">Full Report Unlocked</p>
              <p className="mt-1 text-sm text-emerald-900">
                All AI-generated previews are now available for this result.
              </p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-800">
              Payment Verified
            </span>
          </section>
        )}

        <div className="overflow-auto rounded-[36px] border border-ink/10 bg-white/40 p-4 shadow-poster">
          <div ref={posterRef} className="mx-auto w-full max-w-[1600px]">
            <InfographicPoster analysis={result.analysis} generatedPreviews={result.generatedPreviews} />
          </div>
        </div>

        <section className="grid gap-4 rounded-[32px] border border-ink/10 bg-white/75 p-5 shadow-poster lg:grid-cols-[1fr_auto]">
          <div className="grid gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rust">Get your full report later</p>
            <h3 className="text-2xl font-semibold tracking-tight text-ink">Save your result with your email</h3>
            <p className="text-sm text-ink/70">We will use this to follow up on your style report later.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-[280px_auto]">
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="rounded-full border border-ink/10 bg-sand/45 px-4 py-3 text-sm text-ink outline-none"
            />
            <button
              type="button"
              onClick={saveEmailLead}
              className="rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand"
            >
              {emailSaved ? "Saved" : "Save Email"}
            </button>
          </div>
        </section>

        {!unlocked ? (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-[32px] border border-ink/10 bg-sand/55 px-5 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rust">Still thinking?</p>
              <p className="mt-1 text-sm text-ink/72">Try another photo and compare your free preview.</p>
            </div>
            <Link
              href="/"
              className="rounded-full bg-white px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink"
            >
              Try Another Photo
            </Link>
          </section>
        ) : null}
      </div>

      {feedbackOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-[32px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rust">Feedback</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">How accurate was this?</h2>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-full border border-ink/10 px-3 py-2 text-sm font-semibold text-ink"
              >
                Close
              </button>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                { value: "very_useful", label: "Very useful" },
                { value: "good", label: "Good" },
                { value: "okay", label: "Okay" },
                { value: "bad", label: "Bad" }
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFeedbackRating(option.value as FeedbackRating)}
                  className={`rounded-[24px] border px-4 py-4 text-left text-sm font-semibold ${
                    feedbackRating === option.value
                      ? "border-rust bg-rust/8 text-ink"
                      : "border-ink/10 bg-sand/40 text-ink/75"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <label className="mt-6 block">
              <span className="text-sm font-semibold text-ink">What would you improve?</span>
              <textarea
                value={feedbackImprovement}
                onChange={(event) => setFeedbackImprovement(event.target.value)}
                rows={4}
                className="mt-3 w-full rounded-[24px] border border-ink/10 bg-sand/35 px-4 py-3 text-sm text-ink outline-none"
                placeholder="Tell us what felt off, missing, or surprisingly helpful."
              />
            </label>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-ink/55">
                {feedbackSaved ? "Feedback saved for this result." : "Your feedback helps improve conversion and accuracy."}
              </span>
              <button
                type="button"
                onClick={submitFeedback}
                disabled={!feedbackRating}
                className="rounded-full bg-ink px-5 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand disabled:bg-ink/30"
              >
                Save Feedback
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
