import { GeneratedPreviewMap, StoredPaymentState, StyleAnalysis } from "@/lib/types";

const STORAGE_PREFIX = "style-analysis-result:";
const RESULT_INDEX_KEY = "style-analysis-result:index";

export type StoredResult = {
  analysis: StyleAnalysis;
  portraitImage: string;
  createdAt: string;
  generatedPreviews?: GeneratedPreviewMap;
  aiTestPreviewUrl?: string;
  payment?: StoredPaymentState;
};

export function saveResult(result: StoredResult) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(`${STORAGE_PREFIX}${result.analysis.id}`, JSON.stringify(result));
  const index = new Set(loadResultIndex());
  index.add(result.analysis.id);
  window.localStorage.setItem(RESULT_INDEX_KEY, JSON.stringify([...index]));
}

export function loadResult(id: string): StoredResult | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${id}`);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as StoredResult;
  } catch {
    return null;
  }
}

export function updateStoredResult(id: string, updater: (result: StoredResult) => StoredResult) {
  const current = loadResult(id);
  if (!current || typeof window === "undefined") {
    return null;
  }

  const next = updater(current);
  window.localStorage.setItem(`${STORAGE_PREFIX}${id}`, JSON.stringify(next));
  return next;
}

export function loadResultIndex() {
  if (typeof window === "undefined") {
    return [] as string[];
  }

  const raw = window.localStorage.getItem(RESULT_INDEX_KEY);
  if (!raw) {
    return [] as string[];
  }

  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [] as string[];
  }
}

export function loadAllResults() {
  return loadResultIndex()
    .map((id) => loadResult(id))
    .filter((result): result is StoredResult => Boolean(result));
}
