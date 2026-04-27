import "server-only";

import { createHash } from "crypto";
import { access, mkdir, writeFile } from "fs/promises";
import path from "path";
import OpenAI from "openai";
import { estimatePreviewCostUsd, trackServerEvent } from "@/lib/analytics";
import { getPreviewableAssets } from "@/lib/poster";
import { StylePreviewAsset } from "@/lib/stylePreviewAssets";
import { GeneratedPreviewMap, StyleAnalysis, StylePreviewGenerationResponse } from "@/lib/types";

type StylePreviewGenerator = {
  generatePreviews(input: {
    portraitImage: string;
    analysis: StyleAnalysis;
    assetIds?: string[];
  }): Promise<StylePreviewGenerationResponse>;
};

const GENERATED_DIR = path.join(process.cwd(), "public", "generated", "previews");
const inflightPreviewRequests = new Map<string, Promise<string>>();
const PREVIEW_TIMEOUT_MS = 90_000;
const MAX_GENERATION_ATTEMPTS = 2;

function buildHairPrompt(styleLabel: string, analysis: StyleAnalysis) {
  return `
Ultra realistic photo of the SAME person from uploaded image.

STRICT REQUIREMENTS:
- Keep SAME face identity
- Male subject
- Clean background
- High realism, studio lighting

HAIRSTYLE (MANDATORY):
${styleLabel}

ENFORCE STYLE:
- If short -> MUST be short (not medium, not long)
- If spiked -> visible spikes
- If fade -> visible fade on sides
- If flat -> low volume, close to scalp
- If messy -> textured, uneven
- If buzz -> very short, near shaved
- If long -> only then allow long hair

SAFE STYLE CONTEXT:
- Skin tone: ${analysis.labels.skinToneLabel}
- Undertone: ${analysis.labels.undertoneLabel}
- Contrast: ${analysis.labels.contrastLabel}
- Face shape: ${analysis.labels.faceShapeLabel}
- Structure: ${analysis.labels.structureLabel}
- Hair texture: ${analysis.labels.hairTextureLabel}
- Hair volume: ${analysis.labels.hairVolumeLabel}
- Hair length: ${analysis.hair.visibleHairLength}

PROHIBITED:
- Do NOT default to long hair
- Do NOT reuse previous hairstyle
- Do NOT smooth everything into generic style
- Do NOT describe or emphasize eyes, nose, lips, eyebrows, jawline, attractiveness, ethnicity, age, identity traits, or medical or skin conditions

VARIATION RULE:
Every image MUST look clearly different from others.

Camera:
- full head and hair fully visible
- do not crop above the hairline
- chest-up portrait
- neutral expression
- sharp focus
`.trim();
}

function buildClothingPrompt(asset: StylePreviewAsset, analysis: StyleAnalysis) {
  const safeContext = [
    `skin tone: ${analysis.labels.skinToneLabel}`,
    `undertone: ${analysis.labels.undertoneLabel}`,
    `contrast: ${analysis.labels.contrastLabel}`,
    `face shape: ${analysis.labels.faceShapeLabel}`,
    `structure: ${analysis.labels.structureLabel}`,
    `hair texture: ${analysis.labels.hairTextureLabel}`,
    `hair volume: ${analysis.labels.hairVolumeLabel}`,
    `hair length: ${analysis.hair.visibleHairLength}`
  ].join(", ");

  return [
    "Create a clothing style preview edit that keeps the same portrait subject, preserves skin tone and overall head structure, and visibly applies the requested outfit silhouette and styling change.",
    `Style label: ${asset.label}.`,
    `Allowed reference context only: ${safeContext}.`,
    "Do not describe or emphasize eyes, nose, lips, eyebrows, jawline, attractiveness, ethnicity, age, identity, or medical or skin conditions.",
    "Keep the composition premium, realistic, and editorial. Use the uploaded portrait as the source image.",
    "Return a single realistic edited portrait image."
  ].join(" ");
}

function buildPrompt(asset: StylePreviewAsset, analysis: StyleAnalysis) {
  if (asset.category === "hair") {
    return buildHairPrompt(asset.label, analysis);
  }

  return buildClothingPrompt(asset, analysis);
}

function getOpenAIApiKey() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  return apiKey;
}

function createAssetCacheKey(portraitImage: string, asset: StylePreviewAsset) {
  return createHash("sha1")
    .update(JSON.stringify({ portraitImage, assetId: asset.id, mode: asset.previewMode, label: asset.label }))
    .digest("hex")
    .slice(0, 20);
}

async function fileExists(targetPath: string) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

class OpenAIStylePreviewGenerator implements StylePreviewGenerator {
  private client: OpenAI;

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey });
  }

  private async generateAssetPreview({
    portraitImage,
    analysis,
    asset
  }: {
    portraitImage: string;
    analysis: StyleAnalysis;
    asset: StylePreviewAsset;
  }) {
    const cacheKey = createAssetCacheKey(portraitImage, asset);
    const fileName = `${cacheKey}.png`;
    const outputPath = path.join(GENERATED_DIR, fileName);
    const publicUrl = `/generated/previews/${fileName}`;

    if (await fileExists(outputPath)) {
      return publicUrl;
    }

    const existingRequest = inflightPreviewRequests.get(cacheKey);
    if (existingRequest) {
      return await existingRequest;
    }

    const requestPromise = (async () => {
      console.info(`[style-previews] generating ${asset.id}`);
      const response = await this.client.responses.create({
        model: "gpt-5",
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: buildPrompt(asset, analysis)
              },
              {
                type: "input_image",
                image_url: portraitImage
              }
            ]
          }
        ],
        tools: [
          {
            type: "image_generation",
            action: "edit",
            input_fidelity: "high",
            size: "1024x1536",
            quality: "low",
            background: "opaque"
          }
        ],
        tool_choice: { type: "image_generation" }
      } as never);

      const imageBase64 = response.output.find(
        (entry: { type: string }) => entry.type === "image_generation_call"
      ) as { result?: string } | undefined;

      if (!imageBase64?.result) {
        throw new Error(`No preview image returned for ${asset.id}.`);
      }

      await mkdir(GENERATED_DIR, { recursive: true });
      await writeFile(outputPath, Buffer.from(imageBase64.result, "base64"));
      console.info(`[style-previews] generated ${asset.id} -> ${publicUrl}`);
      trackServerEvent("ai_generation_cost", {
        assetId: asset.id,
        category: asset.category,
        estimatedCostUsd: estimatePreviewCostUsd(1)
      });
      return publicUrl;
    })().finally(() => {
      inflightPreviewRequests.delete(cacheKey);
    });

    inflightPreviewRequests.set(cacheKey, requestPromise);
    return await requestPromise;
  }

  private async generateAssetPreviewWithRetry({
    portraitImage,
    analysis,
    asset
  }: {
    portraitImage: string;
    analysis: StyleAnalysis;
    asset: StylePreviewAsset;
  }) {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt += 1) {
      const startedAt = Date.now();

      try {
        const previewUrl = await Promise.race([
          this.generateAssetPreview({ portraitImage, analysis, asset }),
          new Promise<string>((_, reject) =>
            setTimeout(() => reject(new Error(`Timed out after ${PREVIEW_TIMEOUT_MS / 1000}s.`)), PREVIEW_TIMEOUT_MS)
          )
        ]);

        console.info(
          `[style-previews] ${asset.id} attempt ${attempt} succeeded in ${Date.now() - startedAt}ms`
        );
        return previewUrl;
      } catch (caughtError) {
        lastError =
          caughtError instanceof Error ? caughtError : new Error("Unknown preview generation error.");
        console.warn(
          `[style-previews] ${asset.id} attempt ${attempt} failed in ${Date.now() - startedAt}ms: ${lastError.message}`
        );
      }
    }

    throw lastError ?? new Error(`Preview generation failed for ${asset.id}.`);
  }

  async generatePreviews(input: {
    portraitImage: string;
    analysis: StyleAnalysis;
    assetIds?: string[];
  }): Promise<StylePreviewGenerationResponse> {
    const requestedIds = input.assetIds?.length ? new Set(input.assetIds) : null;
    const assets = getPreviewableAssets(input.analysis).filter((asset) =>
      requestedIds ? requestedIds.has(asset.id) : true
    );
    const previews: GeneratedPreviewMap = {};
    const failedAssetIds: string[] = [];

    if (assets.length === 0) {
      return {
        previews,
        status: "skipped",
        error: "No preview assets were requested.",
        requestedAssetIds: input.assetIds ?? [],
        failedAssetIds: []
      };
    }

    for (const asset of assets) {
      try {
        previews[asset.id] = await this.generateAssetPreviewWithRetry({
          portraitImage: input.portraitImage,
          analysis: input.analysis,
          asset
        });
      } catch (caughtError) {
        const message =
          caughtError instanceof Error ? caughtError.message : "Unknown preview generation error.";
        console.error(`[style-previews] ${asset.id} failed permanently: ${message}`);
        failedAssetIds.push(asset.id);
      }
    }

    if (Object.keys(previews).length === 0) {
      return {
        previews: {},
        status: failedAssetIds.length > 0 ? "timeout" : "skipped",
        error: "Preview generation did not return any images.",
        requestedAssetIds: assets.map((asset) => asset.id),
        failedAssetIds
      };
    }

    return {
      previews,
      status: failedAssetIds.length > 0 ? "partial" : "ok",
      error: failedAssetIds.length > 0 ? "Some preview images could not be generated." : undefined,
      requestedAssetIds: assets.map((asset) => asset.id),
      failedAssetIds
    };
  }
}

class DisabledStylePreviewGenerator implements StylePreviewGenerator {
  async generatePreviews(): Promise<StylePreviewGenerationResponse> {
    return {
      previews: {},
      status: "skipped",
      error: "OPENAI_API_KEY is not configured."
    };
  }
}

export function getStylePreviewGenerator(): StylePreviewGenerator {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return new DisabledStylePreviewGenerator();
  }

  return new OpenAIStylePreviewGenerator(apiKey);
}
