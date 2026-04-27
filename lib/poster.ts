import { PosterSection, StyleAnalysis } from "@/lib/types";
import { getStylePreviewAsset } from "@/lib/stylePreviewAssets";

export const POSTER_SECTION_TITLES = [
  "PERSONAL COLOR ANALYSIS",
  "SHAPE + STRUCTURE",
  "HAIRSTYLE ANALYSIS",
  "CLOTHING STYLE ANALYSIS",
  "STYLE DIRECTION",
  "SKIN + HAIR LABELS"
] as const;

export const COLOR_SWATCHES: Record<string, string> = {
  Camel: "#B68654",
  Terracotta: "#B65C47",
  Olive: "#7D8248",
  Tomato: "#D04E32",
  Slate: "#6B7A8F",
  Berry: "#8B365E",
  Charcoal: "#3E4349",
  "Icy Pink": "#E8CADB",
  "Soft Navy": "#445A7A",
  Sage: "#9BA88C",
  "Dusty Rose": "#C99B9E",
  Taupe: "#9A8171",
  Petrol: "#2C626C",
  "Warm Cream": "#E9D8B4",
  Aubergine: "#5F3B56",
  Forest: "#335B3D",
  Stone: "#B5AB9C",
  Pine: "#2F5B4E",
  "Muted Coral": "#CE7C6E",
  Mushroom: "#A68D78",
  "Smoky Teal": "#5E8480",
  "Muted Peach": "#D7A98D",
  Denim: "#587393",
  "Soft Cinnamon": "#B1785F",
  Eucalyptus: "#7DA08E",
  "Black Cherry": "#462838",
  "Ink Navy": "#23354F",
  "Clean Ivory": "#F3EFDF",
  "Neon Lime": "#C8FF31",
  "Optic White": "#FFFFFF",
  "Harsh Black": "#111111",
  "Fluoro Yellow": "#F4FF3B",
  "Ash Beige": "#C9BAA6",
  "Acid Green": "#90C43E",
  "Dusty Beige": "#B5A18C",
  "Washed Apricot": "#E4B09A",
  "Muddy Khaki": "#8E8362"
};

export function getPreviewableAssets(analysis: StyleAnalysis) {
  return [
    ...analysis.hair.bestStyles.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.avoidStyles.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.lengthGuide.best.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.lengthGuide.okay.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.lengthGuide.avoid.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.partitions.best.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.hair.partitions.worst.map((label) => getStylePreviewAsset({ category: "hair", label })),
    ...analysis.clothing.bestStyles.map((label) => getStylePreviewAsset({ category: "clothing", label })),
    ...analysis.clothing.avoidStyles.map((label) => getStylePreviewAsset({ category: "clothing", label })),
    ...analysis.clothing.bestFits.map((label) => getStylePreviewAsset({ category: "clothing", label })),
    ...analysis.clothing.avoidFits.map((label) => getStylePreviewAsset({ category: "clothing", label }))
  ].filter((asset, index, list) => list.findIndex((entry) => entry.id === asset.id) === index);
}

export function getPosterSections(analysis: StyleAnalysis): PosterSection[] {
  return [
    {
      key: "color",
      title: "PERSONAL COLOR ANALYSIS",
      groups: [
        {
          title: "Best Colors",
          items: analysis.coloring.bestColors.map((label) => ({
            label,
            verdict: "best",
            swatch: COLOR_SWATCHES[label]
          }))
        },
        {
          title: "Good Colors",
          items: analysis.coloring.goodColors.map((label) => ({
            label,
            verdict: "good",
            swatch: COLOR_SWATCHES[label]
          }))
        },
        {
          title: "Avoid Colors",
          items: analysis.coloring.avoidColors.map((label) => ({
            label,
            verdict: "avoid",
            swatch: COLOR_SWATCHES[label]
          }))
        }
      ]
    },
    {
      key: "shape",
      title: "SHAPE + STRUCTURE",
      groups: [
        {
          title: "Detected",
          items: [
            { label: analysis.labels.faceShapeLabel, verdict: "detected" },
            { label: analysis.labels.structureLabel, verdict: "detected" },
            { label: analysis.structure.proportions, verdict: "detected" }
          ]
        }
      ]
    },
    {
      key: "hair",
      title: "HAIRSTYLE ANALYSIS",
      groups: [
        {
          title: "Works",
          items: analysis.hair.bestStyles.map((label) => ({
            label,
            verdict: "works",
            previewAsset: getStylePreviewAsset({ category: "hair", label })
          }))
        },
        {
          title: "Skip",
          items: analysis.hair.avoidStyles.map((label) => ({
            label,
            verdict: "skip",
            previewAsset: getStylePreviewAsset({ category: "hair", label })
          }))
        },
        {
          title: "Length Guide",
          items: [
            ...analysis.hair.lengthGuide.best.map((label) => ({
              label,
              verdict: "best" as const,
              previewAsset: getStylePreviewAsset({ category: "hair", label })
            })),
            ...analysis.hair.lengthGuide.okay.map((label) => ({
              label,
              verdict: "good" as const,
              previewAsset: getStylePreviewAsset({ category: "hair", label })
            })),
            ...analysis.hair.lengthGuide.avoid.map((label) => ({
              label,
              verdict: "skip" as const,
              previewAsset: getStylePreviewAsset({ category: "hair", label })
            }))
          ]
        },
        {
          title: "Parting Guide",
          items: [
            ...analysis.hair.partitions.best.map((label) => ({
              label,
              verdict: "best" as const,
              previewAsset: getStylePreviewAsset({ category: "hair", label })
            })),
            ...analysis.hair.partitions.worst.map((label) => ({
              label,
              verdict: "skip" as const,
              previewAsset: getStylePreviewAsset({ category: "hair", label })
            }))
          ]
        },
        {
          title: "Texture + Volume",
          items: [
            { label: analysis.labels.hairTextureLabel, verdict: "detected" },
            { label: analysis.labels.hairVolumeLabel, verdict: "detected" },
            { label: analysis.hair.silhouette, verdict: "detected" }
          ]
        },
        {
          title: "Hair Color Guide",
          items: [
            ...analysis.hair.bestHairColors.map((label) => ({
              label,
              verdict: "best" as const,
              swatch: COLOR_SWATCHES[label]
            })),
            ...analysis.hair.avoidHairColors.map((label) => ({
              label,
              verdict: "skip" as const,
              swatch: COLOR_SWATCHES[label]
            }))
          ]
        }
      ]
    },
    {
      key: "clothing",
      title: "CLOTHING STYLE ANALYSIS",
      groups: [
        {
          title: "Works",
          items: analysis.clothing.bestStyles.map((label) => ({
            label,
            verdict: "works",
            previewAsset: getStylePreviewAsset({ category: "clothing", label })
          }))
        },
        {
          title: "Avoid",
          items: analysis.clothing.avoidStyles.map((label) => ({
            label,
            verdict: "avoid",
            previewAsset: getStylePreviewAsset({ category: "clothing", label })
          }))
        },
        {
          title: "Best Fits",
          items: analysis.clothing.bestFits.map((label) => ({
            label,
            verdict: "best",
            previewAsset: getStylePreviewAsset({ category: "clothing", label })
          }))
        },
        {
          title: "Avoid Fits",
          items: analysis.clothing.avoidFits.map((label) => ({
            label,
            verdict: "avoid",
            previewAsset: getStylePreviewAsset({ category: "clothing", label })
          }))
        }
      ]
    },
    {
      key: "style",
      title: "STYLE DIRECTION",
      groups: [
        {
          title: "Works",
          items: [
            ...analysis.overallStyle.works.map((label) => ({ label, verdict: "works" as const })),
            ...analysis.styleDirections.map((label) => ({ label, verdict: "good" as const }))
          ]
        },
        {
          title: "Doesn't Work",
          items: analysis.overallStyle.doesntWork.map((label) => ({ label, verdict: "avoid" }))
        }
      ]
    },
    {
      key: "labels",
      title: "SKIN + HAIR LABELS",
      groups: [
        {
          title: "Detected",
          items: [
            { label: analysis.labels.skinToneLabel, verdict: "detected" },
            { label: analysis.labels.undertoneLabel, verdict: "detected" },
            { label: analysis.labels.contrastLabel, verdict: "detected" },
            { label: analysis.labels.hairVolumeLabel, verdict: "detected" },
            { label: analysis.labels.hairTextureLabel, verdict: "detected" }
          ]
        }
      ]
    }
  ];
}
