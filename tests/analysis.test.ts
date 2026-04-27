import { describe, expect, it } from "vitest";
import { createStyleAnalysisFromSignals } from "@/lib/analysis";
import { getPosterSections, POSTER_SECTION_TITLES } from "@/lib/poster";

const analysis = createStyleAnalysisFromSignals({
  fileName: "portrait-photo.jpg",
  fileSize: 1_500_000,
  signals: {
    averageSkinRgb: { r: 184, g: 152, b: 130 },
    skinTone: "medium",
    undertone: "warm",
    contrast: "high",
    hairVolume: "full",
    hairLength: "long",
    hairTexture: "wavy",
    faceShape: "oval",
    sourceWidth: 1200,
    sourceHeight: 1600
  }
});

function walkStrings(value: unknown): string[] {
  if (typeof value === "string") {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(walkStrings);
  }

  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, nested]) => [key, ...walkStrings(nested)]);
  }

  return [];
}

describe("analysis safety", () => {
  it("does not expose forbidden feature keys", () => {
    const text = JSON.stringify(analysis).toLowerCase();

    for (const forbidden of [
      "eyes",
      "nose",
      "lips",
      "eyebrows",
      "jawline",
      "attractiveness",
      "ethnicity",
      "age",
      "identity",
      "medical",
      "skin condition"
    ]) {
      expect(text).not.toContain(forbidden);
    }
  });

  it("returns short labels", () => {
    const values = walkStrings(analysis);
    for (const value of values) {
      expect(value.length).toBeLessThanOrEqual(24);
      expect(value).not.toMatch(/[.!?]/);
    }
  });

  it("builds all required poster sections", () => {
    const sections = getPosterSections(analysis);
    expect(sections.map((section) => section.title)).toEqual([...POSTER_SECTION_TITLES]);
  });

  it("poster data stays short-label only", () => {
    const sections = getPosterSections(analysis);
    const labels = sections.flatMap((section) =>
      section.groups.flatMap((group) => group.items.map((item) => item.label))
    );

    for (const label of labels) {
      expect(label.length).toBeLessThanOrEqual(24);
      expect(label.split(" ").length).toBeLessThanOrEqual(4);
    }
  });

  it("uses explicit haircut labels instead of vague hairstyle names", () => {
    const hairLabels = [
      ...analysis.hair.bestStyles,
      ...analysis.hair.avoidStyles,
      ...analysis.hair.lengthGuide.best,
      ...analysis.hair.lengthGuide.okay,
      ...analysis.hair.lengthGuide.avoid,
      ...analysis.hair.partitions.best,
      ...analysis.hair.partitions.worst
    ].join(" | ");

    for (const vagueLabel of ["Soft Layers", "Clean Frame", "Gentle Frame", "Soft Finish", "Portrait"]) {
      expect(hairLabels).not.toContain(vagueLabel);
    }
  });
});
