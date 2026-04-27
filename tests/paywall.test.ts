import { describe, expect, it } from "vitest";
import { createStyleAnalysisFromSignals } from "@/lib/analysis";
import {
  FREE_PREVIEW_COUNT,
  STYLE_REPORT_PRICE,
  getAllowedPreviewAssetIds,
  getFreePreviewAssetIds
} from "@/lib/paywall";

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

describe("paywall rules", () => {
  it("keeps the free preview limited to two assets", () => {
    expect(getFreePreviewAssetIds(analysis)).toHaveLength(FREE_PREVIEW_COUNT);
  });

  it("exposes more assets after unlock", () => {
    const freeIds = getAllowedPreviewAssetIds(analysis, false);
    const paidIds = getAllowedPreviewAssetIds(analysis, true);

    expect(freeIds).toHaveLength(FREE_PREVIEW_COUNT);
    expect(paidIds.length).toBeGreaterThan(freeIds.length);
  });

  it("uses the expected INR price", () => {
    expect(STYLE_REPORT_PRICE.inr).toBe(29900);
  });
});
