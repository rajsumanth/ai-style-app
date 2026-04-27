import { createHash } from "crypto";
import { ExtractedImageSignals } from "@/lib/imageSignals";
import { StyleAnalysis } from "@/lib/types";

const bestColorMap: Record<StyleAnalysis["coloring"]["undertone"], string[]> = {
  warm: ["Camel", "Terracotta", "Olive", "Tomato"],
  cool: ["Slate", "Berry", "Charcoal", "Icy Pink"],
  neutral: ["Soft Navy", "Sage", "Dusty Rose", "Taupe"],
  olive: ["Petrol", "Warm Cream", "Aubergine", "Forest"],
  unknown: ["Soft Navy", "Stone", "Pine", "Muted Coral"]
};

const goodColorMap: Record<StyleAnalysis["coloring"]["contrast"], string[]> = {
  low: ["Mushroom", "Smoky Teal", "Muted Peach"],
  medium: ["Denim", "Soft Cinnamon", "Eucalyptus"],
  high: ["Black Cherry", "Ink Navy", "Clean Ivory"],
  unknown: ["Denim", "Soft Cinnamon", "Eucalyptus"]
};

const avoidColorMap: Record<StyleAnalysis["coloring"]["contrast"], string[]> = {
  low: ["Neon Lime", "Optic White", "Harsh Black"],
  medium: ["Fluoro Yellow", "Ash Beige", "Acid Green"],
  high: ["Dusty Beige", "Washed Apricot", "Muddy Khaki"],
  unknown: ["Fluoro Yellow", "Acid Green", "Muddy Khaki"]
};

function buildId(fileName: string, fileSize: number, signals: ExtractedImageSignals) {
  const digest = createHash("sha1")
    .update(
      JSON.stringify({
        fileName,
        fileSize,
        signals
      })
    )
    .digest("hex")
    .slice(0, 12);

  return `analysis_${digest}`;
}

function mapFaceStructure(faceShape: ExtractedImageSignals["faceShape"], hairVolume: ExtractedImageSignals["hairVolume"]) {
  if (faceShape === "rectangle") {
    return "long" as const;
  }

  if (faceShape === "square") {
    return "angular" as const;
  }

  if (faceShape === "round") {
    return "soft" as const;
  }

  return hairVolume === "full" ? ("balanced" as const) : ("compact" as const);
}

function mapProportions(width: number, height: number) {
  const aspect = width / height;

  if (aspect < 0.68) {
    return "longer" as const;
  }

  if (aspect > 0.88) {
    return "wider" as const;
  }

  return "balanced" as const;
}

function mapHairDisplayLength(length: ExtractedImageSignals["hairLength"]): StyleAnalysis["hair"]["visibleHairLength"] {
  if (length === "long") {
    return "long";
  }

  if (length === "medium") {
    return "medium";
  }

  return "short";
}

function mapHairSilhouette(
  volume: ExtractedImageSignals["hairVolume"],
  texture: ExtractedImageSignals["hairTexture"]
): StyleAnalysis["hair"]["silhouette"] {
  if (volume === "full") {
    return "voluminous";
  }

  if (texture !== "straight") {
    return "textured";
  }

  return "neat";
}

function mapCurrentColorHarmony(contrast: ExtractedImageSignals["contrast"]): StyleAnalysis["clothing"]["currentColorHarmony"] {
  if (contrast === "high") {
    return "works";
  }

  if (contrast === "low") {
    return "too dull";
  }

  return "neutral";
}

function buildBestHairStyles(signals: ExtractedImageSignals) {
  const styles: string[] = [];

  if (signals.hairLength === "short") {
    styles.push("Short Textured Crop", signals.hairTexture === "straight" ? "Crew Cut" : "Messy Short Fringe");
  } else if (signals.hairLength === "medium") {
    styles.push(signals.hairTexture === "straight" ? "Side Part Taper" : "Short Quiff", "Low Fade Crop");
  } else {
    styles.push("Slick Back Short", "Side Part Taper");
  }

  if (signals.hairVolume === "flat") {
    styles.unshift("Flat Low Volume Crop");
  } else if (signals.hairVolume === "full") {
    styles.unshift("Spiky Top Fade");
  }

  if (signals.faceShape === "square" || signals.faceShape === "rectangle") {
    styles.push("Side Part Taper");
  }

  return styles.filter((style, index, list) => list.indexOf(style) === index).slice(0, 3);
}

function buildAvoidHairStyles(signals: ExtractedImageSignals) {
  const styles: string[] = [];

  if (signals.hairVolume === "flat") {
    styles.push("Slick Back Short", "Spiky Top Fade");
  } else {
    styles.push("Flat Low Volume Crop");
  }

  if (signals.hairLength === "long") {
    styles.push("Buzz Cut");
  } else {
    styles.push("Long Slick Back");
  }

  if (signals.hairTexture === "straight") {
    styles.push("Messy Long Waves");
  } else {
    styles.push("Buzz Cut");
  }

  return styles.filter((style, index, list) => list.indexOf(style) === index).slice(0, 3);
}

function buildHairLengthGuide(signals: ExtractedImageSignals) {
  const best =
    signals.hairLength === "short"
      ? ["Crew Cut", "Short Textured Crop"]
      : signals.hairLength === "medium"
        ? ["Side Part Taper", "Short Quiff"]
        : ["Slick Back Short", "Side Part Taper"];

  const okay = ["Low Fade Crop", "Messy Short Fringe"];
  const avoid = signals.hairLength === "long" ? ["Buzz Cut", "Flat Low Volume Crop"] : ["Long Slick Back", "Messy Long Waves"];

  return { best, okay, avoid };
}

function buildHairPartitions(signals: ExtractedImageSignals) {
  if (signals.faceShape === "round") {
    return {
      best: ["Side Part Taper", "Short Quiff"],
      worst: ["Flat Center Part", "Slick Back Short"]
    };
  }

  return {
    best: ["Side Part Taper", "Slick Back Short"],
    worst: ["Flat Center Part", "Messy Long Waves"]
  };
}

export function createStyleAnalysisFromSignals(input: {
  fileName: string;
  fileSize: number;
  signals: ExtractedImageSignals;
}): StyleAnalysis {
  const { signals } = input;
  const faceStructure = mapFaceStructure(signals.faceShape, signals.hairVolume);
  const proportions = mapProportions(signals.sourceWidth, signals.sourceHeight);
  const visibleHairLength = mapHairDisplayLength(signals.hairLength);
  const silhouette = mapHairSilhouette(signals.hairVolume, signals.hairTexture);
  const bestColors = bestColorMap[signals.undertone];
  const goodColors = goodColorMap[signals.contrast];
  const avoidColors = avoidColorMap[signals.contrast];

  return {
    id: buildId(input.fileName, input.fileSize, signals),
    structure: {
      faceShape: signals.faceShape,
      faceStructure,
      proportions
    },
    coloring: {
      skinTone: signals.skinTone,
      undertone: signals.undertone,
      contrast: signals.contrast,
      bestColors,
      goodColors,
      avoidColors
    },
    hair: {
      visibleHairLength,
      texture: signals.hairTexture,
      volume: signals.hairVolume,
      silhouette,
      bestStyles: buildBestHairStyles(signals),
      avoidStyles: buildAvoidHairStyles(signals),
      lengthGuide: buildHairLengthGuide(signals),
      partitions: buildHairPartitions(signals),
      bangs: {
        works: signals.faceShape === "square" ? ["Curtain Fringe", "Broken Fringe"] : ["Curtain Fringe", "Soft Fringe"],
        avoid: ["Micro Fringe", "Heavy Blunt"]
      },
      bestHairColors: bestColors.slice(0, 3),
      avoidHairColors: avoidColors.slice(0, 3)
    },
    clothing: {
      currentColorHarmony: mapCurrentColorHarmony(signals.contrast),
      bestStyles: [
        signals.contrast === "high" ? "Graphic Blocks" : "Tonal Layers",
        faceStructure === "angular" ? "Soft Structure" : "Relaxed Tailoring",
        signals.undertone === "warm" ? "Earth Neutrals" : "Cool Neutrals"
      ],
      avoidStyles: ["Mixed Temps", "Flat Styling", "Clashing Shape"],
      bestFits: ["Defined Shoulder", "Clean Skim", "Balanced Length"],
      avoidFits: ["Boxy Oversize", "Shrunken Fit", "Cut-Off Hem"]
    },
    overallStyle: {
      works: [
        signals.contrast === "high" ? "Clear Contrast" : "Soft Palette",
        faceStructure === "angular" ? "Soft Structure" : "Clean Silhouette",
        silhouette === "textured" ? "Natural Texture" : "Shape Control"
      ],
      doesntWork: ["Neon Push", "Rigid Finish", "Texture Clash"]
    },
    styleDirections: [
      signals.hairTexture === "curly" ? "Defined Texture" : "Soft Tailored",
      signals.undertone === "warm" ? "Warm Minimal" : "Cool Minimal",
      signals.contrast === "high" ? "Editorial Polish" : "Tonal Minimal"
    ],
    labels: {
      skinToneLabel: `${signals.skinTone} tone`,
      undertoneLabel: `${signals.undertone} undertone`,
      contrastLabel: `${signals.contrast} contrast`,
      faceShapeLabel: `${signals.faceShape} shape`,
      structureLabel: `${faceStructure} structure`,
      hairVolumeLabel: `${signals.hairVolume} volume`,
      hairTextureLabel: `${signals.hairTexture} texture`
    }
  };
}
