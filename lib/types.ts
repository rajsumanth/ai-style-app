import { StylePreviewAsset } from "@/lib/stylePreviewAssets";

export type StyleAnalysis = {
  id: string;
  structure: {
    faceShape: "oval" | "round" | "square" | "rectangle" | "diamond" | "heart" | "unknown";
    faceStructure: "soft" | "balanced" | "angular" | "long" | "compact" | "unknown";
    proportions: "balanced" | "longer" | "wider" | "compact" | "unknown";
  };
  coloring: {
    skinTone: "fair" | "light" | "medium" | "tan" | "deep" | "unknown";
    undertone: "warm" | "cool" | "neutral" | "olive" | "unknown";
    contrast: "low" | "medium" | "high" | "unknown";
    bestColors: string[];
    goodColors: string[];
    avoidColors: string[];
  };
  hair: {
    visibleHairLength: "short" | "medium" | "medium-long" | "long" | "unknown";
    texture: "straight" | "wavy" | "curly" | "coily" | "unknown";
    volume: "flat" | "medium" | "full" | "unknown";
    silhouette: "neat" | "textured" | "voluminous" | "messy" | "unknown";
    bestStyles: string[];
    avoidStyles: string[];
    lengthGuide: {
      best: string[];
      okay: string[];
      avoid: string[];
    };
    partitions: {
      best: string[];
      worst: string[];
    };
    bangs: {
      works: string[];
      avoid: string[];
    };
    bestHairColors: string[];
    avoidHairColors: string[];
  };
  clothing: {
    currentColorHarmony: "works" | "neutral" | "too bright" | "too dull" | "unknown";
    bestStyles: string[];
    avoidStyles: string[];
    bestFits: string[];
    avoidFits: string[];
  };
  overallStyle: {
    works: string[];
    doesntWork: string[];
  };
  styleDirections: string[];
  labels: {
    skinToneLabel: string;
    undertoneLabel: string;
    contrastLabel: string;
    faceShapeLabel: string;
    structureLabel: string;
    hairVolumeLabel: string;
    hairTextureLabel: string;
  };
};

export type AnalyzeSuccess = {
  analysis: StyleAnalysis;
};

export type AnalyzeError = {
  error: string;
};

export type UploadValidationStatus =
  | "valid"
  | "too small"
  | "too large"
  | "unsupported format"
  | "likely not portrait"
  | "missing visible subject";

export type UploadValidationResult = {
  valid: boolean;
  status: UploadValidationStatus;
  error?: string;
  warning?: string;
  requiresConfirmation?: boolean;
  width?: number;
  height?: number;
};

export type PosterVerdict = "best" | "good" | "works" | "avoid" | "skip" | "detected";

export type PosterCardItem = {
  label: string;
  verdict: PosterVerdict;
  swatch?: string;
  image?: string;
  previewAsset?: StylePreviewAsset;
};

export type PosterSection = {
  key: string;
  title: string;
  groups: {
    title: string;
    items: PosterCardItem[];
  }[];
};

export type GeneratedPreviewMap = Record<string, string>;

export type StylePreviewGenerationResponse = {
  previews: GeneratedPreviewMap;
  status: "ok" | "skipped" | "partial" | "timeout";
  error?: string;
  requestedAssetIds?: string[];
  failedAssetIds?: string[];
};

export type SingleStylePreviewResponse = {
  imageUrl: string;
  generated: boolean;
};

export type StoredPaymentState = {
  unlocked: boolean;
  unlockToken?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  verifiedAt?: string;
};

export type RazorpayOrderResponse = {
  orderId: string;
  keyId: string;
  amount: number;
  currency: string;
  productLabel: string;
};

export type RazorpayVerifyResponse = {
  unlocked: boolean;
  unlockToken: string;
  verifiedAt: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
};
