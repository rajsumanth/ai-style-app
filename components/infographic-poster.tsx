"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { getPosterSections } from "@/lib/poster";
import { StylePreviewAsset } from "@/lib/stylePreviewAssets";
import { GeneratedPreviewMap, PosterCardItem, PosterSection, PosterVerdict, StyleAnalysis } from "@/lib/types";

type Props = {
  analysis: StyleAnalysis | null;
  generatedPreviews?: GeneratedPreviewMap;
};

type ActivePreview = {
  item: PosterCardItem;
  asset: StylePreviewAsset;
};

const verdictStyles: Record<PosterVerdict, string> = {
  best: "bg-emerald-100 text-emerald-900 border-emerald-200",
  good: "bg-emerald-50 text-emerald-800 border-emerald-200",
  works: "bg-emerald-100 text-emerald-900 border-emerald-200",
  avoid: "bg-rose-100 text-rose-900 border-rose-200",
  skip: "bg-rose-100 text-rose-900 border-rose-200",
  detected: "bg-stone-100 text-stone-800 border-stone-200"
};

const visualModes = new Set<StylePreviewAsset["previewMode"]>([
  "portrait",
  "hair-short",
  "hair-volume",
  "hair-side-part",
  "hair-texture",
  "hair-flat",
  "clothing-tailored",
  "clothing-casual",
  "clothing-monochrome",
  "clothing-layered",
  "clothing-oversized",
  "clothing-loud"
]);

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
      <path d="M3.5 8.25 6.5 11l6-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
      <path d="m4 4 8 8M12 4 4 12" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function DotIcon() {
  return <span className="size-2 rounded-full bg-current" aria-hidden="true" />;
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[14px] font-semibold tracking-[0.24em] text-ink">{title}</h2>
      <div className="h-px flex-1 bg-ink/10" />
    </div>
  );
}

function VerdictBadge({ verdict }: { verdict: PosterVerdict }) {
  const icon =
    verdict === "avoid" || verdict === "skip" ? (
      <CloseIcon />
    ) : verdict === "detected" ? (
      <DotIcon />
    ) : (
      <CheckIcon />
    );

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
        verdictStyles[verdict]
      )}
    >
      {icon}
      <span>{verdict}</span>
    </span>
  );
}

function getPreviewConfig(asset: StylePreviewAsset, large: boolean) {
  const base = {
    sceneBackground: "linear-gradient(180deg, #ece6df 0%, #dad8d4 100%)",
    imagePosition: "center top",
    scale: large ? 0.98 : 0.95,
    filter: "none",
    borderClass: "border border-white/40 shadow-[0_12px_24px_rgba(44,44,44,0.08)]",
    insetClass: large ? "inset-[3%]" : "inset-[5%]",
    accentClass: "",
    imageClass: "",
    labelTone: "bg-white/92 text-ink",
    tagTone: "bg-white/88 text-ink/70 border-black/10"
  };

  switch (asset.previewMode) {
    case "hair-short":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #ebe2d8 0%, #d7d8d3 100%)",
        imagePosition: "center top",
        scale: large ? 0.94 : 0.92,
        filter: "contrast(1.03) brightness(1.01)",
        accentClass: "after:absolute after:inset-x-[18%] after:top-[12%] after:h-[10%] after:rounded-b-[42px] after:bg-black/10"
      };
    case "hair-volume":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #e8ddd2 0%, #d2d7d8 100%)",
        imagePosition: "center top",
        scale: large ? 0.96 : 0.94,
        filter: "contrast(1.12) saturate(1.03) brightness(1.02)",
        borderClass: "border border-white/50 shadow-[0_16px_30px_rgba(34,34,34,0.12)]",
        accentClass:
          "after:absolute after:left-[24%] after:top-[6%] after:h-[14%] after:w-[52%] after:rounded-full after:bg-white/18 after:blur-xl"
      };
    case "hair-side-part":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #e8ddd4 0%, #d6d7dc 100%)",
        imagePosition: "center top",
        scale: large ? 0.96 : 0.93,
        filter: "contrast(1.04) brightness(1.01)",
        accentClass:
          "after:absolute after:left-[48%] after:top-[10%] after:h-[24%] after:w-px after:-translate-x-1/2 after:rotate-[10deg] after:bg-white/34"
      };
    case "hair-texture":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #ead9ce 0%, #d8d3cc 100%)",
        imagePosition: "center top",
        scale: large ? 0.95 : 0.93,
        filter: "contrast(1.14) saturate(1.05) brightness(0.99)",
        imageClass: "before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_24%_22%,rgba(255,255,255,0.14),transparent_10%),radial-gradient(circle_at_70%_16%,rgba(255,255,255,0.14),transparent_9%)]"
      };
    case "hair-flat":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #e4ddd8 0%, #d2d2d5 100%)",
        imagePosition: "center top",
        scale: large ? 0.93 : 0.91,
        filter: "contrast(0.88) brightness(0.9) saturate(0.88) blur(1.2px)",
        accentClass:
          "after:absolute after:inset-x-[20%] after:top-[8%] after:h-[12%] after:rounded-full after:bg-black/8 after:blur-lg"
      };
    case "clothing-tailored":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #dde4e6 0%, #ccd3d8 100%)",
        imagePosition: "center top",
        scale: large ? 0.96 : 0.94,
        filter: "contrast(1.04)",
        borderClass: "border border-[#33444b]/20 shadow-[0_18px_30px_rgba(36,47,56,0.14)]"
      };
    case "clothing-casual":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #efe5da 0%, #ddd0c3 100%)",
        imagePosition: "center top",
        scale: large ? 0.95 : 0.93,
        borderClass: "border border-[#baa793]/20 shadow-[0_14px_24px_rgba(115,95,76,0.08)]"
      };
    case "clothing-monochrome":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #e4e3e2 0%, #d2d2d1 100%)",
        imagePosition: "center top",
        scale: large ? 0.95 : 0.93,
        filter: "saturate(0.72) contrast(1.02)",
        borderClass: "border border-black/12 shadow-[0_14px_24px_rgba(60,60,60,0.1)]"
      };
    case "clothing-layered":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #e8dfd5 0%, #d8cdc1 100%)",
        imagePosition: "center top",
        scale: large ? 0.95 : 0.93,
        filter: "contrast(0.95) saturate(0.92) brightness(1.01)",
        borderClass: "border border-[#b69e8b]/18 shadow-[0_16px_28px_rgba(98,84,70,0.12)]",
        accentClass: "after:absolute after:inset-x-[18%] after:bottom-[18%] after:h-px after:bg-white/35"
      };
    case "clothing-oversized":
      return {
        ...base,
        sceneBackground: "linear-gradient(180deg, #ece9e4 0%, #ddd8d2 100%)",
        imagePosition: "center top",
        scale: large ? 0.9 : 0.88,
        insetClass: large ? "inset-[5%]" : "inset-[8%]",
        borderClass: "shadow-[0_10px_22px_rgba(84,84,84,0.08)]"
      };
    case "clothing-loud":
      return {
        ...base,
        sceneBackground: "linear-gradient(135deg, #f3e2c8 0%, #ead8df 45%, #d3dceb 100%)",
        imagePosition: "center top",
        scale: large ? 0.95 : 0.93,
        filter: "saturate(1.14) contrast(1.05)",
        borderClass: "border border-white/24 shadow-[0_16px_28px_rgba(143,99,113,0.12)]",
        accentClass:
          "after:absolute after:inset-0 after:bg-[linear-gradient(135deg,rgba(255,255,255,0.08),transparent_36%),radial-gradient(circle_at_80%_18%,rgba(255,255,255,0.18),transparent_14%)]"
      };
    default:
      return base;
  }
}

function PreviewScene({
  previewImage,
  asset,
  large = false
}: {
  previewImage?: string;
  asset: StylePreviewAsset;
  large?: boolean;
}) {
  const config = getPreviewConfig(asset, large);
  const frameClass = large ? "rounded-[30px]" : "rounded-[24px]";
  const heightClass = large ? "h-[620px]" : "h-44";
  const labelScale = large ? "text-sm" : "text-[11px]";

  return (
    <div
      className={clsx("relative overflow-hidden", frameClass, heightClass, config.accentClass)}
      style={{ background: config.sceneBackground }}
    >
      {previewImage ? (
        <div
          className={clsx(
            "absolute overflow-hidden",
            frameClass,
            config.insetClass,
            config.borderClass,
            config.imageClass
          )}
        >
          <img
            src={previewImage}
            alt={asset.label}
            className="h-full w-full object-contain object-top"
            style={{
              objectPosition: config.imagePosition,
              transform: `scale(${config.scale})`,
              filter: config.filter
            }}
          />
        </div>
      ) : (
        <div className={clsx("absolute grid place-items-center bg-white/55", frameClass, config.insetClass, "border border-dashed border-ink/10")}>
          <div className="grid gap-3">
            <div className="mx-auto h-4 w-24 animate-pulse rounded-full bg-ink/10" />
            <div className={clsx("animate-pulse rounded-[20px] bg-ink/5", large ? "h-72 w-56" : "h-20 w-28")} />
            <div className="mx-auto h-3 w-16 animate-pulse rounded-full bg-ink/10" />
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.14),transparent_28%,rgba(255,255,255,0.04)_100%)]" />
      <div
        className={clsx(
          "absolute left-4 top-4 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] shadow-sm",
          config.tagTone
        )}
      >
        {asset.previewMode.replace("clothing-", "").replace("hair-", "").replace("-", " ")}
      </div>
      <div
        className={clsx(
          "absolute bottom-4 left-4 rounded-full px-3 py-1.5 font-semibold uppercase tracking-[0.18em] shadow-sm",
          config.labelTone,
          labelScale
        )}
      >
        {asset.descriptionLabel}
      </div>
    </div>
  );
}

function ColorSwatchCard({ item }: { item: PosterCardItem }) {
  return (
    <div className="rounded-[28px] border border-ink/10 bg-white p-4">
      <div
        className="h-28 rounded-[22px] border border-ink/10"
        style={{ backgroundColor: item.swatch ?? "#ddd5ca" }}
      />
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="text-base font-semibold uppercase tracking-[0.04em] text-ink">{item.label}</div>
        <VerdictBadge verdict={item.verdict} />
      </div>
    </div>
  );
}

function MiniLabelCard({ item }: { item: PosterCardItem }) {
  return (
    <div className="flex min-h-24 flex-col justify-between rounded-[24px] border border-ink/10 bg-white px-4 py-4">
      <VerdictBadge verdict={item.verdict} />
      <div className="mt-4 text-lg font-semibold uppercase tracking-[0.03em] text-ink">{item.label}</div>
    </div>
  );
}

function PreviewModal({
  active,
  previewImage,
  onClose
}: {
  active: ActivePreview | null;
  previewImage?: string;
  onClose: () => void;
}) {
  if (!active || !previewImage) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-5xl rounded-[32px] bg-white p-4 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 inline-flex items-center justify-center rounded-full border border-ink/10 bg-white p-3 text-ink"
          aria-label="Close preview"
        >
          <CloseIcon />
        </button>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="grid gap-3">
            <PreviewScene previewImage={previewImage} asset={active.asset} large />
            <div className="flex flex-wrap items-center gap-3 px-1">
              <span className="rounded-full border border-ink/10 bg-sand px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-ink/60">
                {active.asset.category}
              </span>
              <VerdictBadge verdict={active.item.verdict} />
              <h3 className="text-2xl font-semibold uppercase tracking-[0.04em] text-ink">{active.item.label}</h3>
            </div>
          </div>
          <div className="grid content-start gap-3 rounded-[28px] bg-sand/55 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-rust">Style Preview</p>
            <div className="rounded-[24px] border border-ink/10 bg-white px-4 py-4">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink/50">Mode</p>
              <p className="mt-2 text-lg font-semibold uppercase tracking-[0.04em] text-ink">
                {active.asset.previewMode.replace(/-/g, " ")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ComparisonCard({
  item,
  previewImage,
  onOpenPreview
}: {
  item: PosterCardItem;
  previewImage?: string;
  onOpenPreview: (preview: ActivePreview) => void;
}) {
  if (item.swatch) {
    return <ColorSwatchCard item={item} />;
  }

  if (item.previewAsset && visualModes.has(item.previewAsset.previewMode)) {
    const isReady = Boolean(previewImage);
    return (
      <div
        className={clsx(
          "group relative overflow-hidden rounded-[28px] border border-ink/10 bg-white text-left transition",
          isReady ? "hover:-translate-y-0.5 hover:shadow-lg" : "opacity-90"
        )}
        data-testid={`preview-card-${item.previewAsset.id}`}
      >
        <div className="relative p-3">
          <PreviewScene previewImage={previewImage} asset={item.previewAsset} />
          <div className="absolute right-6 top-6">
            <VerdictBadge verdict={item.verdict} />
          </div>
        </div>
        <div className="px-4 pb-4 pt-1">
          <div className="flex items-center justify-between gap-3">
            <div className="text-base font-semibold uppercase tracking-[0.04em] text-ink">{item.label}</div>
            {isReady ? (
              <button
                type="button"
                onClick={() => onOpenPreview({ item, asset: item.previewAsset! })}
                className="rounded-full border border-ink/10 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink"
              >
                Open
              </button>
            ) : (
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/45">Waiting</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <MiniLabelCard item={item} />;
}

function ComparisonGrid({
  section,
  generatedPreviews,
  onOpenPreview
}: {
  section: PosterSection;
  generatedPreviews?: GeneratedPreviewMap;
  onOpenPreview: (preview: ActivePreview) => void;
}) {
  return (
    <div className="grid gap-4">
      {section.groups.map((group) => (
        <div key={`${section.key}-${group.title}`} className="rounded-[32px] border border-ink/10 bg-sand/50 p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-rust">{group.title}</h3>
            <div className="h-px flex-1 bg-ink/10" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((item) => (
              <ComparisonCard
                key={`${group.title}-${item.label}-${item.verdict}`}
                item={item}
                previewImage={item.previewAsset ? generatedPreviews?.[item.previewAsset.id] : undefined}
                onOpenPreview={onOpenPreview}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function GeneratedHeaderMosaic({ generatedPreviews }: { generatedPreviews?: GeneratedPreviewMap }) {
  const images = Object.values(generatedPreviews ?? {}).slice(0, 3);

  if (images.length === 0) {
    return (
      <div className="grid w-full max-w-[420px] gap-3 md:grid-cols-2">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className={clsx(
              "animate-pulse rounded-[24px] border border-white/10 bg-white/10",
              index === 0 ? "h-[240px] md:row-span-2" : "h-[114px]"
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid w-full max-w-[420px] gap-3 md:grid-cols-2">
      {images.map((image, index) => (
        <div
          key={`${image}-${index}`}
          className={clsx("overflow-hidden rounded-[24px] border border-white/10 bg-white/10", index === 0 ? "h-[240px] md:row-span-2" : "h-[114px]")}
        >
          <div className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url(${image})` }} />
        </div>
      ))}
    </div>
  );
}

export function InfographicPoster({ analysis, generatedPreviews }: Props) {
  const [activePreview, setActivePreview] = useState<ActivePreview | null>(null);

  const sections = useMemo(() => {
    if (!analysis) {
      return [];
    }

    return getPosterSections(analysis);
  }, [analysis]);

  if (!analysis) {
    return (
      <div className="flex min-h-[900px] items-center justify-center rounded-[40px] border border-ink/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.88),rgba(245,239,229,0.92))] p-10 shadow-poster">
        <div className="grid place-items-center gap-4 text-center">
          <div className="grid size-24 place-items-center rounded-full border border-dashed border-ink/20 bg-white/80 text-4xl text-rust">
            +
          </div>
          <p className="text-sm font-semibold uppercase tracking-[0.28em] text-rust">Poster Preview</p>
          <h2 className="text-4xl font-semibold tracking-tight text-ink">Visual style board</h2>
        </div>
      </div>
    );
  }

  return (
    <>
      <article
        data-testid="infographic-poster"
        className="mx-auto grid w-full max-w-[1600px] grid-cols-1 gap-6 rounded-[40px] border border-ink/10 bg-[linear-gradient(180deg,#fbf7f1,#f3ede4)] p-6 shadow-poster lg:p-8"
        style={{ minHeight: "2200px" }}
      >
        <header className="grid gap-6 rounded-[36px] bg-ink p-6 text-sand lg:grid-cols-[1.05fr_0.95fr]">
          <div className="grid gap-4">
            <span className="text-xs font-semibold uppercase tracking-[0.34em] text-sand/70">AI STYLE ANALYSIS</span>
            <h1 className="text-5xl font-semibold tracking-tight">INFOGRAPHIC POSTER</h1>
            <GeneratedHeaderMosaic generatedPreviews={generatedPreviews} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              analysis.labels.skinToneLabel,
              analysis.labels.undertoneLabel,
              analysis.labels.contrastLabel,
              analysis.labels.faceShapeLabel,
              analysis.labels.structureLabel,
              analysis.labels.hairTextureLabel,
              analysis.labels.hairVolumeLabel,
              analysis.hair.visibleHairLength
            ].map((label) => (
              <div key={label} className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
                <div className="mb-4">
                  <VerdictBadge verdict="detected" />
                </div>
                <div className="text-lg font-semibold uppercase tracking-[0.04em] text-sand">{label}</div>
              </div>
            ))}
          </div>
        </header>

        {sections.map((section) => (
          <section key={section.key} className="grid gap-4">
            <SectionHeader title={section.title} />
            <ComparisonGrid section={section} generatedPreviews={generatedPreviews} onOpenPreview={setActivePreview} />
          </section>
        ))}
      </article>

      <PreviewModal
        active={activePreview}
        previewImage={activePreview?.asset ? generatedPreviews?.[activePreview.asset.id] : undefined}
        onClose={() => setActivePreview(null)}
      />
    </>
  );
}
