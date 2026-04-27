import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InfographicPoster } from "@/components/infographic-poster";
import { createStyleAnalysisFromSignals } from "@/lib/analysis";
import { getPosterSections } from "@/lib/poster";

describe("poster component", () => {
  it("renders the required visual sections", () => {
    const analysis = createStyleAnalysisFromSignals({
      fileName: "portrait.jpg",
      fileSize: 1200000,
      signals: {
        averageSkinRgb: { r: 176, g: 150, b: 140 },
        skinTone: "medium",
        undertone: "neutral",
        contrast: "medium",
        hairVolume: "medium",
        hairLength: "medium",
        hairTexture: "straight",
        faceShape: "square",
        sourceWidth: 1200,
        sourceHeight: 1600
      }
    });

    render(<InfographicPoster analysis={analysis} generatedPreviews={{ "hair-side-part-taper": "/generated/previews/test.png" }} />);

    for (const title of [
      "PERSONAL COLOR ANALYSIS",
      "SHAPE + STRUCTURE",
      "HAIRSTYLE ANALYSIS",
      "CLOTHING STYLE ANALYSIS",
      "STYLE DIRECTION",
      "SKIN + HAIR LABELS"
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it("assigns distinct preview modes to hair and clothing cards", () => {
    const analysis = createStyleAnalysisFromSignals({
      fileName: "portrait.jpg",
      fileSize: 1200000,
      signals: {
        averageSkinRgb: { r: 176, g: 150, b: 140 },
        skinTone: "medium",
        undertone: "neutral",
        contrast: "medium",
        hairVolume: "medium",
        hairLength: "medium",
        hairTexture: "straight",
        faceShape: "square",
        sourceWidth: 1200,
        sourceHeight: 1600
      }
    });

    const sections = getPosterSections(analysis);
    const previewModes = sections
      .filter((section) => section.key === "hair" || section.key === "clothing")
      .flatMap((section) => section.groups.flatMap((group) => group.items.map((item) => item.previewAsset?.previewMode)))
      .filter(Boolean);

    expect(new Set(previewModes).size).toBeGreaterThan(3);
  });

  it("opens a modal when a preview card is clicked", () => {
    const analysis = createStyleAnalysisFromSignals({
      fileName: "portrait.jpg",
      fileSize: 1200000,
      signals: {
        averageSkinRgb: { r: 176, g: 150, b: 140 },
        skinTone: "medium",
        undertone: "neutral",
        contrast: "medium",
        hairVolume: "medium",
        hairLength: "medium",
        hairTexture: "straight",
        faceShape: "square",
        sourceWidth: 1200,
        sourceHeight: 1600
      }
    });

    const hairPreviewAssets =
      getPosterSections(analysis)
        .find((section) => section.key === "hair")
        ?.groups.flatMap((group) => group.items)
        .flatMap((item) => (item.previewAsset ? [item.previewAsset] : [])) ?? [];
    const firstHairPreviewAsset = hairPreviewAssets[0];

    expect(firstHairPreviewAsset).toBeDefined();

    const generatedPreviews = Object.fromEntries(
      hairPreviewAssets.map((asset) => [asset.id, "/generated/previews/test.png"])
    );

    render(<InfographicPoster analysis={analysis} generatedPreviews={generatedPreviews} />);

    const previewCard = screen.getAllByTestId(`preview-card-${firstHairPreviewAsset!.id}`)[0];
    fireEvent.click(within(previewCard).getByRole("button", { name: "Open" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Style Preview")).toBeInTheDocument();
    expect(screen.getByLabelText("Close preview")).toBeInTheDocument();
    expect(previewCard).toBeInTheDocument();
  });
});
