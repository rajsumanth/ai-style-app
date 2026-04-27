import { StyleAnalysis } from "@/lib/types";
import { getPreviewableAssets } from "@/lib/poster";

export const FREE_PREVIEW_COUNT = 2;

export const STYLE_REPORT_PRICE = {
  inr: 29900
} as const;

export function getAllPreviewAssetIds(analysis: StyleAnalysis) {
  return getPreviewableAssets(analysis).map((asset) => asset.id);
}

export function getFreePreviewAssetIds(analysis: StyleAnalysis) {
  return getAllPreviewAssetIds(analysis).slice(0, FREE_PREVIEW_COUNT);
}

export function getAllowedPreviewAssetIds(analysis: StyleAnalysis, unlocked: boolean) {
  return unlocked ? getAllPreviewAssetIds(analysis) : getFreePreviewAssetIds(analysis);
}
