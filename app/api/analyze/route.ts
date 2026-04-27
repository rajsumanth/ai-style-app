import { NextRequest, NextResponse } from "next/server";
import { estimateAnalysisCostUsd, trackServerEvent } from "@/lib/analytics";
import { createStyleAnalysisFromSignals } from "@/lib/analysis";
import { extractImageSignals } from "@/lib/imageSignals";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  MIN_IMAGE_DIMENSION
} from "@/lib/validation";

export async function POST(request: NextRequest) {
  trackServerEvent("analysis_started", {
    route: "/api/analyze"
  });

  const formData = await request.formData();
  const image = formData.get("image");
  const width = Number(formData.get("width"));
  const height = Number(formData.get("height"));
  const subjectConfirmed = formData.get("subjectConfirmed") === "true";

  if (!(image instanceof File)) {
    return NextResponse.json({ error: "Image upload is required." }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.includes(image.type)) {
    return NextResponse.json({ error: "Unsupported image format." }, { status: 400 });
  }

  if (image.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json({ error: "Image exceeds the 10MB size limit." }, { status: 400 });
  }

  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return NextResponse.json({ error: "Missing image dimensions." }, { status: 400 });
  }

  if (width < MIN_IMAGE_DIMENSION || height < MIN_IMAGE_DIMENSION) {
    return NextResponse.json(
      { error: "Image must be at least 768px on both sides." },
      { status: 400 }
    );
  }

  if (!subjectConfirmed) {
    return NextResponse.json(
      { error: "Please confirm that one subject is clearly visible." },
      { status: 400 }
    );
  }

  const imageBuffer = Buffer.from(await image.arrayBuffer());
  const signals = await extractImageSignals(imageBuffer);
  const analysis = createStyleAnalysisFromSignals({
    fileName: image.name,
    fileSize: image.size,
    signals
  });

  trackServerEvent("analysis_completed", {
    analysisId: analysis.id,
    estimatedCostUsd: estimateAnalysisCostUsd(),
    imageBytes: image.size
  });

  return NextResponse.json({ analysis });
}
