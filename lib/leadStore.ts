export type LeadEntry = {
  resultId: string;
  email: string;
  createdAt: string;
};

const STORAGE_PREFIX = "style-lead:";
const LEAD_INDEX_KEY = "style-lead:index";

export function saveLead(entry: LeadEntry) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(`${STORAGE_PREFIX}${entry.resultId}`, JSON.stringify(entry));
  const current = loadLeadIndex();
  const next = Array.from(new Set([...current, entry.resultId]));
  window.localStorage.setItem(LEAD_INDEX_KEY, JSON.stringify(next));
}

export function loadLead(resultId: string) {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${resultId}`);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as LeadEntry;
  } catch {
    return null;
  }
}

export function loadLeadIndex() {
  if (typeof window === "undefined") {
    return [] as string[];
  }

  const raw = window.localStorage.getItem(LEAD_INDEX_KEY);
  if (!raw) {
    return [] as string[];
  }

  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [] as string[];
  }
}

export function loadAllLeads() {
  return loadLeadIndex()
    .map((id) => loadLead(id))
    .filter((entry): entry is LeadEntry => Boolean(entry));
}
