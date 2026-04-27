export type FeedbackRating = "very_useful" | "good" | "okay" | "bad";

export type FeedbackEntry = {
  resultId: string;
  rating: FeedbackRating;
  improvement: string;
  createdAt: string;
};

const STORAGE_PREFIX = "style-feedback:";

export function saveFeedback(entry: FeedbackEntry) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(`${STORAGE_PREFIX}${entry.resultId}`, JSON.stringify(entry));
}

export function loadFeedback(resultId: string): FeedbackEntry | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${resultId}`);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as FeedbackEntry;
  } catch {
    return null;
  }
}
