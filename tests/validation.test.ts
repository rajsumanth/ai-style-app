import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  detectLikelyNonPortraitName,
  assessPortraitHeuristics,
  validateImageFile
} from "@/lib/validation";

function createFile(name: string, type: string, size = 1000) {
  return new File([new Uint8Array(size)], name, { type });
}

describe("validation heuristics", () => {
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;
  const OriginalImage = global.Image;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    global.Image = OriginalImage;
  });

  it("flags obvious illustration names", () => {
    expect(detectLikelyNonPortraitName("anime-avatar.png")).toBe(true);
    expect(detectLikelyNonPortraitName("portrait-photo.jpg")).toBe(false);
  });

  it("marks wide images as likely not portrait", () => {
    const result = assessPortraitHeuristics({
      fileName: "portrait.jpg",
      width: 1800,
      height: 900
    });

    expect(result.portraitLikeAspect).toBe(false);
    expect(result.centeredSubjectFriendly).toBe(false);
  });

  it("rejects unsupported formats", async () => {
    const result = await validateImageFile(createFile("portrait.gif", "image/gif"));
    expect(result.status).toBe("unsupported format");
    expect(result.valid).toBe(false);
  });

  it("rejects obvious non-photo names when dimensions are valid", async () => {
    global.Image = class {
      naturalWidth = 1200;
      naturalHeight = 1600;
      onload: null | (() => void) = null;
      onerror: null | (() => void) = null;
      set src(_value: string) {
        this.onload?.();
      }
    } as unknown as typeof Image;

    const result = await validateImageFile(createFile("comic-portrait.png", "image/png"));
    expect(result.status).toBe("likely not portrait");
    expect(result.valid).toBe(false);
  });
});
