export type StylePreviewAsset = {
  id: string;
  label: string;
  category: "hair" | "clothing" | "style";
  imageUrl?: string;
  previewMode:
    | "portrait"
    | "hair-short"
    | "hair-volume"
    | "hair-side-part"
    | "hair-texture"
    | "hair-flat"
    | "clothing-tailored"
    | "clothing-casual"
    | "clothing-monochrome"
    | "clothing-layered"
    | "clothing-oversized"
    | "clothing-loud";
  descriptionLabel: string;
};

type AssetInput = {
  category: StylePreviewAsset["category"];
  label: string;
  descriptionLabel?: string;
};

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function pickHairMode(label: string): StylePreviewAsset["previewMode"] {
  const text = label.toLowerCase();

  if (text.includes("fade") || text.includes("taper") || text.includes("part")) {
    return "hair-side-part";
  }

  if (text.includes("spiky") || text.includes("quiff")) {
    return "hair-volume";
  }

  if (text.includes("messy") || text.includes("fringe") || text.includes("textured")) {
    return "hair-texture";
  }

  if (text.includes("buzz") || text.includes("crew") || text.includes("crop") || text.includes("short")) {
    return "hair-short";
  }

  if (text.includes("part")) {
    return "hair-side-part";
  }

  if (text.includes("curl") || text.includes("wave") || text.includes("texture")) {
    return "hair-texture";
  }

  if (text.includes("volume") || text.includes("lift") || text.includes("width")) {
    return "hair-volume";
  }

  if (text.includes("short") || text.includes("crop") || text.includes("bob")) {
    return "hair-short";
  }

  if (
    text.includes("flat") ||
    text.includes("low volume") ||
    text.includes("dragging") ||
    text.includes("block") ||
    text.includes("blunt")
  ) {
    return "hair-flat";
  }

  return "portrait";
}

function pickClothingMode(label: string): StylePreviewAsset["previewMode"] {
  const text = label.toLowerCase();

  if (text.includes("tailor") || text.includes("shoulder") || text.includes("skim")) {
    return "clothing-tailored";
  }

  if (text.includes("tonal") || text.includes("layer") || text.includes("length")) {
    return "clothing-layered";
  }

  if (text.includes("earth") || text.includes("minimal") || text.includes("cool neutrals")) {
    return "clothing-monochrome";
  }

  if (text.includes("oversize") || text.includes("boxy")) {
    return "clothing-oversized";
  }

  if (text.includes("mixed") || text.includes("neon") || text.includes("clashing") || text.includes("shrunken")) {
    return "clothing-loud";
  }

  return "clothing-casual";
}

export function getStylePreviewAsset({ category, label, descriptionLabel }: AssetInput): StylePreviewAsset {
  const previewMode =
    category === "hair"
      ? pickHairMode(label)
      : category === "clothing"
        ? pickClothingMode(label)
        : "portrait";

  return {
    id: `${category}-${slugify(label)}`,
    label,
    category,
    previewMode,
    descriptionLabel: descriptionLabel ?? label
  };
}
