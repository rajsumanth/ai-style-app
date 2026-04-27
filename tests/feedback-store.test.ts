import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadFeedback, saveFeedback } from "@/lib/feedbackStore";

describe("feedback store", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
          storage.set(key, value);
        }
      }
    });
  });

  afterEach(() => {
    storage.clear();
    vi.unstubAllGlobals();
  });

  it("saves and loads feedback entries", () => {
    saveFeedback({
      resultId: "analysis_123",
      rating: "good",
      improvement: "Better hairstyle contrast",
      createdAt: "2026-04-27T00:00:00.000Z"
    });

    expect(loadFeedback("analysis_123")).toEqual({
      resultId: "analysis_123",
      rating: "good",
      improvement: "Better hairstyle contrast",
      createdAt: "2026-04-27T00:00:00.000Z"
    });
  });
});
