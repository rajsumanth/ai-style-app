import { NextRequest, NextResponse } from "next/server";
import { estimatePreviewCostUsd, trackServerEvent } from "@/lib/analytics";
import { getAllowedPreviewAssetIds } from "@/lib/paywall";
import { verifyUnlockToken } from "@/lib/razorpay";
import { getStylePreviewGenerator } from "@/lib/stylePreviewGenerator";
import { StyleAnalysis } from "@/lib/types";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    portraitImage?: string;
    analysis?: StyleAnalysis;
    assetIds?: string[];
    unlockToken?: string;
  };

  if (!body.portraitImage || !body.analysis) {
    return NextResponse.json({ error: "Portrait image and analysis are required." }, { status: 400 });
  }

  const unlocked = body.unlockToken
    ? verifyUnlockToken(body.unlockToken, body.analysis.id)
    : false;
  const allowedAssetIds = new Set(getAllowedPreviewAssetIds(body.analysis, unlocked));
  const requestedAssetIds = body.assetIds?.length
    ? body.assetIds.filter((assetId) => allowedAssetIds.has(assetId))
    : Array.from(allowedAssetIds);
  const deniedAssetIds = (body.assetIds ?? []).filter((assetId) => !allowedAssetIds.has(assetId));

  if (requestedAssetIds.length === 0) {
    return NextResponse.json(
      {
        previews: {},
        status: "skipped",
        error: deniedAssetIds.length > 0 ? "Unlock the full report to generate more previews." : "No previews requested.",
        requestedAssetIds: [],
        failedAssetIds: deniedAssetIds
      },
      { status: deniedAssetIds.length > 0 ? 402 : 200 }
    );
  }

  console.info(
    `[style-previews] request started for ${requestedAssetIds.length} asset(s), unlocked=${unlocked}`
  );
  trackServerEvent("preview_generation_started", {
    resultId: body.analysis.id,
    requestedCount: requestedAssetIds.length,
    unlocked
  });

  const generator = getStylePreviewGenerator();
  try {
    const result = await generator.generatePreviews({
      portraitImage: body.portraitImage,
      analysis: body.analysis,
      assetIds: requestedAssetIds
    });

    console.info(
      `[style-previews] request finished with ${Object.keys(result.previews).length} preview(s), status=${result.status}`
    );
    const generatedCount = Object.keys(result.previews).length;
    trackServerEvent(unlocked ? "paid_previews_generated" : "free_preview_generated", {
      resultId: body.analysis.id,
      generatedCount,
      estimatedCostUsd: estimatePreviewCostUsd(generatedCount),
      status: result.status
    });
    if (deniedAssetIds.length > 0) {
      result.status = Object.keys(result.previews).length > 0 ? "partial" : "skipped";
      result.error = "Unlock the full report to generate more previews.";
      result.failedAssetIds = [...(result.failedAssetIds ?? []), ...deniedAssetIds];
    }
    return NextResponse.json(result);
  } catch (caughtError) {
    const message =
      caughtError instanceof Error ? caughtError.message : "Preview generation failed unexpectedly.";
    console.error(`[style-previews] request crashed: ${message}`);
    trackServerEvent("preview_generation_failed", {
      resultId: body.analysis.id,
      error: message,
      unlocked
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
