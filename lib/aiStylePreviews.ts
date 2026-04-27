import "server-only";

import { createHash } from "crypto";
import { access, mkdir, writeFile } from "fs/promises";
import path from "path";
import OpenAI from "openai";
import { SingleStylePreviewResponse } from "@/lib/types";

const GENERATED_DIR = path.join(process.cwd(), "public", "generated");
const inflightPreviewRequests = new Map<string, Promise<SingleStylePreviewResponse>>();

function getOpenAIApiKey() {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured on the server.");
  }

  return apiKey;
}

function buildTailoredSmartCasualPrompt() {
  return [
    "Edit the uploaded portrait into a realistic premium fashion preview.",
    'Category: clothing. Label: "Tailored Smart Casual". Verdict: "works".',
    "Keep the same person, pose, and overall head and face structure.",
    "Apply a tailored smart casual outfit with clean layering, refined neutral color harmony, relaxed tailoring, and a polished but wearable silhouette.",
    "Do not analyze or emphasize eyes, nose, lips, eyebrows, jawline, attractiveness, ethnicity, age, identity, or medical or skin conditions.",
    "Focus only on clothing silhouette, overall harmony, and realistic editorial styling.",
    "Return one realistic edited portrait image."
  ].join(" ");
}

function createPreviewCacheKey(portraitImage: string) {
  return createHash("sha1")
    .update(`tailored-smart-casual:${portraitImage}`)
    .digest("hex")
    .slice(0, 16);
}

async function fileExists(targetPath: string) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function runPreviewGeneration({
  portraitImage,
  fileName
}: {
  portraitImage: string;
  fileName: string;
}): Promise<SingleStylePreviewResponse> {
  const outputPath = path.join(GENERATED_DIR, fileName);

  if (await fileExists(outputPath)) {
    return {
      imageUrl: `/generated/${fileName}`,
      generated: true
    };
  }

  const client = new OpenAI({
    apiKey: getOpenAIApiKey()
  });

  const response = await client.responses.create({
    model: "gpt-5",
    input: [
      {
        role: "user",
        content: [
          {
            type: "input_text",
            text: buildTailoredSmartCasualPrompt()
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
    throw new Error("The OpenAI response did not include a generated image.");
  }

  await mkdir(GENERATED_DIR, { recursive: true });
  await writeFile(outputPath, Buffer.from(imageBase64.result, "base64"));

  return {
    imageUrl: `/generated/${fileName}`,
    generated: true
  };
}

export async function generateExampleStylePreview({
  portraitImage
}: {
  portraitImage: string;
}): Promise<SingleStylePreviewResponse> {
  const cacheKey = createPreviewCacheKey(portraitImage);
  const fileName = `${cacheKey}.png`;

  const existingRequest = inflightPreviewRequests.get(cacheKey);
  if (existingRequest) {
    return existingRequest;
  }

  const requestPromise = runPreviewGeneration({
    portraitImage,
    fileName
  }).finally(() => {
    inflightPreviewRequests.delete(cacheKey);
  });

  inflightPreviewRequests.set(cacheKey, requestPromise);
  return await requestPromise;
}

export function assertOpenAIKeyLoaded() {
  getOpenAIApiKey();
  return true;
}
