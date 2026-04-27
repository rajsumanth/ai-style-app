"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { track, trackEvent } from "@/lib/analytics";
import { AnalyzeError, AnalyzeSuccess, StyleAnalysis, UploadValidationResult } from "@/lib/types";
import { InfographicPoster } from "@/components/infographic-poster";
import { saveResult } from "@/lib/result-store";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  MIN_IMAGE_DIMENSION,
  fileToDataUrl,
  validateImageFile
} from "@/lib/validation";

type PreviewState = {
  url: string;
  dataUrl: string;
  name: string;
  sizeLabel: string;
  width: number;
  height: number;
};

const formatBytes = (value: number) => `${(value / (1024 * 1024)).toFixed(1)} MB`;

export function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [error, setError] = useState<string>("");
  const [warning, setWarning] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState<StyleAnalysis | null>(null);
  const [subjectConfirmed, setSubjectConfirmed] = useState(false);
  const [portraitConfirmed, setPortraitConfirmed] = useState(false);
  const [validation, setValidation] = useState<UploadValidationResult | null>(null);
  const [hasTrackedUploadStart, setHasTrackedUploadStart] = useState(false);
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);

  const loadingSteps = [
    "Analyzing your face shape...",
    "Matching your skin tone...",
    "Generating your best styles..."
  ];

  useEffect(() => {
    trackEvent("page_view", { page: "home" });
    track("page_view", { page: "home" });
  }, []);

  useEffect(() => {
    return () => {
      if (preview?.url) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview]);

  useEffect(() => {
    if (!isSubmitting) {
      setLoadingStepIndex(0);
      return;
    }

    const interval = window.setInterval(() => {
      setLoadingStepIndex((current) => (current + 1) % loadingSteps.length);
    }, 1400);

    return () => window.clearInterval(interval);
  }, [isSubmitting]);

  const helperText = useMemo(
    () =>
      `Accepted: ${ALLOWED_MIME_TYPES.map((type) => type.replace("image/", ".")).join(", ")}. Max ${formatBytes(
        MAX_FILE_SIZE_BYTES
      )}. Minimum ${MIN_IMAGE_DIMENSION}px on both sides.`,
    []
  );

  const resetPreview = () => {
    if (preview?.url) {
      URL.revokeObjectURL(preview.url);
    }

    setFile(null);
    setPreview(null);
    setValidation(null);
  };

  const handleFileChange = async (nextFile: File | null) => {
    setAnalysis(null);
    setError("");
    setWarning("");
    setPortraitConfirmed(false);

    if (!nextFile) {
      resetPreview();
      return;
    }

    if (!hasTrackedUploadStart) {
      trackEvent("upload_started", {
        fileName: nextFile.name,
        fileSize: nextFile.size,
        mimeType: nextFile.type
      });
      track("upload", {
        fileName: nextFile.name,
        fileSize: nextFile.size
      });
      setHasTrackedUploadStart(true);
    }

    const result = await validateImageFile(nextFile);
    setValidation(result);

    if (!result.valid || !result.width || !result.height) {
      resetPreview();
      setError(result.error ?? "Image validation failed.");
      setWarning(result.warning ?? "");
      return;
    }

    const previewUrl = URL.createObjectURL(nextFile);
    const dataUrl = await fileToDataUrl(nextFile);

    setWarning(result.warning ?? "");
    setFile(nextFile);
    setPreview({
      url: previewUrl,
      dataUrl,
      name: nextFile.name,
      sizeLabel: formatBytes(nextFile.size),
      width: result.width,
      height: result.height
    });
    trackEvent("upload_completed", {
      fileName: nextFile.name,
      width: result.width,
      height: result.height,
      status: result.status
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!file || !preview) {
      setError("Please choose an image before analyzing.");
      return;
    }

    if (!subjectConfirmed) {
      setError("Please confirm the photo contains one clearly visible subject.");
      return;
    }

    if (validation?.requiresConfirmation && !portraitConfirmed) {
      setError("Please confirm this is a clear real portrait photo before continuing.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    trackEvent("analysis_started", {
      fileName: file.name,
      width: preview.width,
      height: preview.height
    });

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("width", String(preview.width));
      formData.append("height", String(preview.height));
      formData.append("subjectConfirmed", String(subjectConfirmed));

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData
      });

      const payload = (await response.json()) as AnalyzeSuccess | AnalyzeError;

      if (!response.ok) {
        throw new Error("error" in payload ? payload.error : "Unable to analyze image.");
      }

      if ("error" in payload) {
        throw new Error(payload.error);
      }

      setAnalysis(payload.analysis);
      trackEvent("analysis_completed", {
        analysisId: payload.analysis.id
      });
      track("analysis_complete", {
        analysisId: payload.analysis.id
      });
      saveResult({
        analysis: payload.analysis,
        portraitImage: preview.dataUrl,
        createdAt: new Date().toISOString()
      });
      router.push(`/result/${payload.analysis.id}`);
    } catch (caughtError) {
      setAnalysis(null);
      trackEvent("analysis_failed", {
        error: caughtError instanceof Error ? caughtError.message : "unknown"
      });
      setError(
        caughtError instanceof Error ? caughtError.message : "Something went wrong during analysis."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[420px_minmax(0,1fr)]">
      <form
        onSubmit={handleSubmit}
        className="rounded-[2rem] border border-ink/10 bg-white/80 p-6 shadow-poster backdrop-blur"
      >
        <div className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-[0.22em] text-rust">Upload Portrait</p>
          <h2 className="text-3xl font-semibold tracking-tight">Style analysis input</h2>
          <p className="text-sm leading-6 text-ink/70">
            Please upload a clear real portrait photo. Illustrations, comics, screenshots, and documents may
            produce inaccurate results.
          </p>
        </div>

        <label
          className={clsx(
            "mt-6 flex cursor-pointer flex-col items-center justify-center rounded-[1.75rem] border border-dashed px-5 py-10 text-center transition",
            preview
              ? "border-teal/50 bg-teal/5"
              : "border-ink/15 bg-sand/70 hover:border-rust/40 hover:bg-rust/5"
          )}
        >
          <input
            type="file"
            accept={ALLOWED_MIME_TYPES.join(",")}
            className="sr-only"
            onChange={(event) => {
              const nextFile = event.target.files?.[0] ?? null;
              void handleFileChange(nextFile);
            }}
          />
          <span className="rounded-full bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-sand">
            Choose image
          </span>
          <span className="mt-4 text-base font-medium text-ink">Drop in a portrait or click to browse</span>
          <span className="mt-2 text-sm text-ink/60">{helperText}</span>
        </label>

        {preview ? (
          <div className="mt-6 overflow-hidden rounded-[1.75rem] border border-ink/10 bg-sand/60">
            <img
              src={preview.url}
              alt="Selected portrait preview"
              className="aspect-[4/5] w-full object-cover"
            />
            <div className="grid gap-2 p-4 text-sm text-ink/75">
              <div className="flex items-center justify-between gap-4">
                <span className="font-medium text-ink">{preview.name}</span>
                <span>{preview.sizeLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>Dimensions</span>
                <span>
                  {preview.width} x {preview.height}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>Status</span>
                <span className="capitalize">{validation?.status ?? "valid"}</span>
              </div>
            </div>
          </div>
        ) : null}

        <label className="mt-6 flex items-start gap-3 rounded-2xl border border-ink/10 bg-sand/50 p-4 text-sm">
          <input
            type="checkbox"
            checked={subjectConfirmed}
            onChange={(event) => setSubjectConfirmed(event.target.checked)}
            className="mt-1 size-4 rounded border-ink/20 text-rust focus:ring-rust"
          />
          <span className="leading-6 text-ink/75">One visible subject is clearly shown.</span>
        </label>

        {validation?.requiresConfirmation ? (
          <label className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <input
              type="checkbox"
              checked={portraitConfirmed}
              onChange={(event) => setPortraitConfirmed(event.target.checked)}
              className="mt-1 size-4 rounded border-amber-300 text-rust focus:ring-rust"
            />
            <span className="leading-6 text-amber-900">This is a clear real portrait photo.</span>
          </label>
        ) : null}

        {warning ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {warning}
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={!file || isSubmitting}
          className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold uppercase tracking-[0.18em] text-sand transition hover:bg-rust disabled:cursor-not-allowed disabled:bg-ink/30"
        >
          {isSubmitting ? loadingSteps[loadingStepIndex] : "Analyze portrait"}
        </button>
      </form>

      <InfographicPoster analysis={analysis} />
    </div>
  );
}
