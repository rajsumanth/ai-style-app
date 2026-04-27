import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { extractImageSignals } from "@/lib/imageSignals";

async function createSyntheticPortrait({
  background,
  skin,
  hair,
  hairHeight,
  hairWidth,
  sideWave
}: {
  background: string;
  skin: string;
  hair: string;
  hairHeight: number;
  hairWidth: number;
  sideWave?: boolean;
}) {
  return await sharp({
    create: {
      width: 1000,
      height: 1400,
      channels: 3,
      background
    }
  })
    .composite([
      {
        input: {
          create: {
            width: 460,
            height: 600,
            channels: 3,
            background: skin
          }
        },
        left: 270,
        top: 300
      },
      {
        input: {
          create: {
            width: hairWidth,
            height: hairHeight,
            channels: 3,
            background: hair
          }
        },
        left: Math.floor((1000 - hairWidth) / 2),
        top: 100
      },
      ...(sideWave
        ? [
            {
              input: {
                create: {
                  width: 90,
                  height: 520,
                  channels: 3,
                  background: hair
                }
              },
              left: 180,
              top: 230
            },
            {
              input: {
                create: {
                  width: 90,
                  height: 520,
                  channels: 3,
                  background: hair
                }
              },
              left: 730,
              top: 250
            }
          ]
        : [])
    ])
    .png()
    .toBuffer();
}

describe("image signal extraction", () => {
  it("maps brighter central skin region to lighter tone", async () => {
    const lightPortrait = await createSyntheticPortrait({
      background: "#f0ebe2",
      skin: "#e9cfbf",
      hair: "#3b2e2a",
      hairHeight: 300,
      hairWidth: 440
    });

    const deepPortrait = await createSyntheticPortrait({
      background: "#d7d0c6",
      skin: "#7d5a48",
      hair: "#1c1816",
      hairHeight: 300,
      hairWidth: 440
    });

    const lightSignals = await extractImageSignals(lightPortrait);
    const deepSignals = await extractImageSignals(deepPortrait);

    expect(lightSignals.skinTone).not.toBe(deepSignals.skinTone);
  });

  it("changes hair length and volume from dark-region reach", async () => {
    const shortHair = await createSyntheticPortrait({
      background: "#eee5da",
      skin: "#cfa78d",
      hair: "#2a201b",
      hairHeight: 240,
      hairWidth: 360
    });

    const longHair = await createSyntheticPortrait({
      background: "#eee5da",
      skin: "#cfa78d",
      hair: "#2a201b",
      hairHeight: 820,
      hairWidth: 640,
      sideWave: true
    });

    const shortSignals = await extractImageSignals(shortHair);
    const longSignals = await extractImageSignals(longHair);

    expect(shortSignals.hairLength).not.toBe(longSignals.hairLength);
    expect(longSignals.hairVolume).not.toBe("flat");
  });

  it("keeps extracted signals inside allowed categories", async () => {
    const portrait = await createSyntheticPortrait({
      background: "#efe6dd",
      skin: "#d1ab91",
      hair: "#342720",
      hairHeight: 520,
      hairWidth: 500,
      sideWave: true
    });

    const signals = await extractImageSignals(portrait);

    expect(["light", "medium", "tan", "deep"]).toContain(signals.skinTone);
    expect(["warm", "cool", "neutral"]).toContain(signals.undertone);
    expect(["low", "medium", "high"]).toContain(signals.contrast);
    expect(["flat", "medium", "full"]).toContain(signals.hairVolume);
    expect(["short", "medium", "long"]).toContain(signals.hairLength);
    expect(["straight", "wavy", "curly"]).toContain(signals.hairTexture);
    expect(["oval", "round", "square", "rectangle"]).toContain(signals.faceShape);
  });
});
