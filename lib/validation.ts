import { UploadValidationResult } from "@/lib/types";

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
export const MIN_IMAGE_DIMENSION = 768;
export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const ILLUSTRATION_KEYWORDS = [
  "illustration",
  "illustrated",
  "anime",
  "comic",
  "cartoon",
  "drawing",
  "sketch",
  "avatar",
  "icon",
  "poster",
  "render",
  "mockup",
  "screenshot",
  "screen-shot",
  "document",
  "scan",
  "pdf",
  "slide",
  "receipt"
];

const MISSING_SUBJECT_KEYWORDS = [
  "group",
  "family",
  "team",
  "crowd",
  "collage",
  "landscape",
  "room",
  "product",
  "invoice",
  "spreadsheet",
  "diagram",
  "whiteboard"
];

const normalizeName = (name: string) => name.trim().toLowerCase();

export function detectLikelyNonPortraitName(fileName: string) {
  const normalized = normalizeName(fileName);
  return ILLUSTRATION_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export function detectMissingVisibleSubjectName(fileName: string) {
  const normalized = normalizeName(fileName);
  return MISSING_SUBJECT_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export function assessPortraitHeuristics({
  fileName,
  width,
  height
}: {
  fileName: string;
  width: number;
  height: number;
}) {
  const aspect = width / height;
  const portraitLikeAspect = aspect >= 0.62 && aspect <= 0.92;
  const centeredSubjectFriendly = aspect >= 0.55 && aspect <= 1.05 && height >= width;
  const likelyIllustration = detectLikelyNonPortraitName(fileName);
  const missingVisibleSubject = detectMissingVisibleSubjectName(fileName);
  const lowConfidence = !portraitLikeAspect && centeredSubjectFriendly;

  return {
    aspect,
    portraitLikeAspect,
    centeredSubjectFriendly,
    likelyIllustration,
    missingVisibleSubject,
    lowConfidence
  };
}

async function readImageDimensions(file: File) {
  const objectUrl = URL.createObjectURL(file);

  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        resolve({
          width: image.naturalWidth,
          height: image.naturalHeight
        });
      };
      image.onerror = () => reject(new Error("Could not read image dimensions."));
      image.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function fileToDataUrl(file: File) {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

export async function validateImageFile(file: File): Promise<UploadValidationResult> {
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      status: "unsupported format",
      error: "Please upload a JPG, PNG, or WebP image."
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      status: "too large",
      error: "Image must be 10MB or smaller."
    };
  }

  const dimensions = await readImageDimensions(file);

  if (dimensions.width < MIN_IMAGE_DIMENSION || dimensions.height < MIN_IMAGE_DIMENSION) {
    return {
      valid: false,
      status: "too small",
      error: "Image must be at least 768px on both sides.",
      ...dimensions
    };
  }

  const heuristics = assessPortraitHeuristics({
    fileName: file.name,
    width: dimensions.width,
    height: dimensions.height
  });

  if (heuristics.missingVisibleSubject) {
    return {
      valid: false,
      status: "missing visible subject",
      error: "Please upload a clear portrait with one visible subject.",
      ...dimensions
    };
  }

  if (heuristics.likelyIllustration) {
    return {
      valid: false,
      status: "likely not portrait",
      error: "Please upload a clear real portrait photo instead of an illustration or screenshot.",
      warning:
        "Please upload a clear real portrait photo. Illustrations, comics, screenshots, and documents may produce inaccurate results.",
      ...dimensions
    };
  }

  if (!heuristics.portraitLikeAspect && !heuristics.centeredSubjectFriendly) {
    return {
      valid: false,
      status: "likely not portrait",
      error: "Image does not look like a portrait crop.",
      warning:
        "Please upload a clear real portrait photo. Illustrations, comics, screenshots, and documents may produce inaccurate results.",
      ...dimensions
    };
  }

  if (heuristics.lowConfidence) {
    return {
      valid: true,
      status: "valid",
      warning:
        "Low-confidence portrait crop. Please confirm this is a clear real portrait photo with one visible subject.",
      requiresConfirmation: true,
      ...dimensions
    };
  }

  return {
    valid: true,
    status: "valid",
    ...dimensions
  };
}
