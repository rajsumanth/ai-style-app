import sharp from "sharp";

export type ExtractedImageSignals = {
  averageSkinRgb: {
    r: number;
    g: number;
    b: number;
  };
  skinTone: "light" | "medium" | "tan" | "deep";
  undertone: "warm" | "cool" | "neutral";
  contrast: "low" | "medium" | "high";
  hairVolume: "flat" | "medium" | "full";
  hairLength: "short" | "medium" | "long";
  hairTexture: "straight" | "wavy" | "curly";
  faceShape: "oval" | "round" | "square" | "rectangle";
  sourceWidth: number;
  sourceHeight: number;
};

type RawImage = {
  data: Buffer;
  width: number;
  height: number;
  channels: number;
};

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

async function toRawImage(buffer: Buffer, width: number, height: number): Promise<RawImage> {
  const { data, info } = await sharp(buffer)
    .rotate()
    .removeAlpha()
    .resize(width, height, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    data,
    width: info.width,
    height: info.height,
    channels: info.channels
  };
}

function getPixel(image: RawImage, x: number, y: number) {
  const index = (y * image.width + x) * image.channels;
  return {
    r: image.data[index],
    g: image.data[index + 1],
    b: image.data[index + 2]
  };
}

function sampleRegion(
  image: RawImage,
  bounds: {
    left: number;
    top: number;
    width: number;
    height: number;
  }
) {
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;

  const startX = clamp(Math.floor(bounds.left), 0, image.width - 1);
  const endX = clamp(Math.ceil(bounds.left + bounds.width), 1, image.width);
  const startY = clamp(Math.floor(bounds.top), 0, image.height - 1);
  const endY = clamp(Math.ceil(bounds.top + bounds.height), 1, image.height);

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const pixel = getPixel(image, x, y);
      r += pixel.r;
      g += pixel.g;
      b += pixel.b;
      total += 1;
    }
  }

  return {
    r: Math.round(r / total),
    g: Math.round(g / total),
    b: Math.round(b / total)
  };
}

function mapSkinTone(brightness: number): ExtractedImageSignals["skinTone"] {
  if (brightness > 200) {
    return "light";
  }

  if (brightness > 150) {
    return "medium";
  }

  if (brightness > 100) {
    return "tan";
  }

  return "deep";
}

function mapUndertone(rgb: { r: number; g: number; b: number }): ExtractedImageSignals["undertone"] {
  const warmBias = rgb.r - rgb.b;
  const oliveBias = rgb.g - (rgb.r + rgb.b) / 2;

  if (warmBias > 14 && oliveBias < 22) {
    return "warm";
  }

  if (warmBias < -10) {
    return "cool";
  }

  return "neutral";
}

function mapContrast(image: RawImage) {
  const luminances: number[] = [];

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const pixel = getPixel(image, x, y);
      luminances.push(luminance(pixel.r, pixel.g, pixel.b));
    }
  }

  luminances.sort((a, b) => a - b);
  const low = luminances[Math.floor(luminances.length * 0.1)];
  const high = luminances[Math.floor(luminances.length * 0.9)];
  const range = high - low;

  if (range > 120) {
    return "high" as const;
  }

  if (range > 70) {
    return "medium" as const;
  }

  return "low" as const;
}

function buildDarkMask(image: RawImage, skinBrightness: number) {
  const threshold = Math.max(30, skinBrightness - 24);
  const mask: boolean[][] = [];

  for (let y = 0; y < image.height; y += 1) {
    const row: boolean[] = [];
    for (let x = 0; x < image.width; x += 1) {
      const pixel = getPixel(image, x, y);
      row.push(luminance(pixel.r, pixel.g, pixel.b) < threshold);
    }
    mask.push(row);
  }

  return mask;
}

function mapHairVolume(mask: boolean[][]) {
  const height = mask.length;
  const width = mask[0]?.length ?? 0;
  const sampleRows = Math.floor(height * 0.42);
  let maxSpread = 0;

  for (let y = 0; y < sampleRows; y += 1) {
    let left = width;
    let right = -1;
    for (let x = 0; x < width; x += 1) {
      if (mask[y][x]) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }

    if (right >= left) {
      maxSpread = Math.max(maxSpread, (right - left + 1) / width);
    }
  }

  if (maxSpread > 0.72) {
    return "full" as const;
  }

  if (maxSpread > 0.52) {
    return "medium" as const;
  }

  return "flat" as const;
}

function mapHairLength(mask: boolean[][]) {
  const height = mask.length;
  const width = mask[0]?.length ?? 0;
  const left = Math.floor(width * 0.18);
  const right = Math.ceil(width * 0.82);
  let lowestDarkPixel = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = left; x < right; x += 1) {
      if (mask[y][x]) {
        lowestDarkPixel = Math.max(lowestDarkPixel, y);
      }
    }
  }

  const reach = lowestDarkPixel / height;

  if (reach > 0.8) {
    return "long" as const;
  }

  if (reach > 0.58) {
    return "medium" as const;
  }

  return "short" as const;
}

function mapHairTexture(mask: boolean[][]) {
  const height = mask.length;
  const width = mask[0]?.length ?? 0;
  const rows = Math.floor(height * 0.4);
  let transitions = 0;
  let samples = 0;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 1; x < width; x += 1) {
      if (mask[y][x] !== mask[y][x - 1]) {
        transitions += 1;
      }
      samples += 1;
    }
  }

  const density = transitions / Math.max(samples, 1);

  if (density > 0.22) {
    return "curly" as const;
  }

  if (density > 0.12) {
    return "wavy" as const;
  }

  return "straight" as const;
}

function isSkinLike(pixel: { r: number; g: number; b: number }, skinRgb: { r: number; g: number; b: number }) {
  const distance =
    Math.abs(pixel.r - skinRgb.r) + Math.abs(pixel.g - skinRgb.g) + Math.abs(pixel.b - skinRgb.b);
  return distance < 75;
}

function mapFaceShape(image: RawImage, skinRgb: { r: number; g: number; b: number }) {
  const top = Math.floor(image.height * 0.18);
  const bottom = Math.floor(image.height * 0.72);
  const width = image.width;
  const sampleRows = [
    Math.floor(top + (bottom - top) * 0.18),
    Math.floor(top + (bottom - top) * 0.45),
    Math.floor(top + (bottom - top) * 0.72)
  ];

  const widths = sampleRows.map((row) => {
    let left = width;
    let right = -1;
    for (let x = 0; x < width; x += 1) {
      if (isSkinLike(getPixel(image, x, row), skinRgb)) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }

    if (right < left) {
      return width * 0.45;
    }

    return right - left + 1;
  });

  const faceHeight = bottom - top;
  const faceWidth = Math.max(...widths);
  const aspect = faceHeight / Math.max(faceWidth, 1);
  const upper = widths[0];
  const middle = widths[1];
  const lower = widths[2];

  if (aspect > 1.45) {
    return "rectangle" as const;
  }

  if (Math.abs(upper - lower) < width * 0.05 && Math.abs(middle - upper) < width * 0.08) {
    return "square" as const;
  }

  if (middle > upper * 1.08 && middle > lower * 1.08) {
    return "round" as const;
  }

  return "oval" as const;
}

export async function extractImageSignals(imageBuffer: Buffer): Promise<ExtractedImageSignals> {
  const metadata = await sharp(imageBuffer).rotate().metadata();
  const sourceWidth = metadata.width ?? 0;
  const sourceHeight = metadata.height ?? 0;

  if (!sourceWidth || !sourceHeight) {
    throw new Error("Could not determine image dimensions.");
  }

  const image = await toRawImage(imageBuffer, 96, 128);
  const skinRegion = sampleRegion(image, {
    left: image.width * 0.3,
    top: image.height * 0.24,
    width: image.width * 0.4,
    height: image.height * 0.4
  });

  const brightness = luminance(skinRegion.r, skinRegion.g, skinRegion.b);
  const darkMask = buildDarkMask(image, brightness);

  return {
    averageSkinRgb: skinRegion,
    skinTone: mapSkinTone(brightness),
    undertone: mapUndertone(skinRegion),
    contrast: mapContrast(image),
    hairVolume: mapHairVolume(darkMask),
    hairLength: mapHairLength(darkMask),
    hairTexture: mapHairTexture(darkMask),
    faceShape: mapFaceShape(image, skinRegion),
    sourceWidth,
    sourceHeight
  };
}
