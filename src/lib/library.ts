import type { SingleProspectOutput } from "@/types/outreach";

export interface LibraryEntry {
  id: string;
  savedAt: string;
  enrollment_status: "pending" | "enrolled" | "failed";
  enrollment_attempted_at?: string;
  enrollment_completed_at?: string;
  result: SingleProspectOutput;
}

const LIBRARY_KEY = "crest_prospect_library";
export const WARN_STORAGE_THRESHOLD = 0.8;
export const LIBRARY_UPDATE_EVENT = "crave-library-updated";

function notifyLibraryUpdate() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LIBRARY_UPDATE_EVENT));
  }
}

export function getLibrary(): LibraryEntry[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const entries = JSON.parse(raw) as LibraryEntry[];
    return entries.map((e) => ({
      ...e,
      enrollment_status: e.enrollment_status ?? "pending",
    }));
  } catch {
    return [];
  }
}

// Email lives in prospect.email OR flat_excel_export.Prospect_Email
export function getProspectEmail(entry: LibraryEntry): string | null {
  return (
    entry.result.prospect.email?.trim() ||
    entry.result.flat_excel_export?.Prospect_Email?.trim() ||
    null
  ) || null;
}

export function saveToLibrary(
  result: SingleProspectOutput
): { status: "ok" | "quota_exceeded"; id: string } {
  const id = crypto.randomUUID();
  try {
    const lib = getLibrary();
    const entry: LibraryEntry = {
      id,
      savedAt: new Date().toISOString(),
      enrollment_status: "pending",
      result,
    };
    lib.unshift(entry);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
    notifyLibraryUpdate();
    return { status: "ok", id };
  } catch {
    return { status: "quota_exceeded", id };
  }
}

export function overwriteInLibrary(
  id: string,
  result: SingleProspectOutput
): "ok" | "quota_exceeded" {
  try {
    const lib = getLibrary();
    const idx = lib.findIndex((e) => e.id === id);
    if (idx >= 0) {
      lib[idx] = {
        ...lib[idx],
        savedAt: new Date().toISOString(),
        result,
      };
    }
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
    notifyLibraryUpdate();
    return "ok";
  } catch {
    return "quota_exceeded";
  }
}

export function removeFromLibrary(id: string): void {
  try {
    const lib = getLibrary().filter((e) => e.id !== id);
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
    notifyLibraryUpdate();
  } catch {
    // ignore
  }
}

export function bulkRemoveFromLibrary(ids: string[]): void {
  try {
    const set = new Set(ids);
    const lib = getLibrary().filter((e) => !set.has(e.id));
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
    notifyLibraryUpdate();
  } catch {
    // ignore
  }
}

export function getFromLibrary(id: string): LibraryEntry | null {
  return getLibrary().find((e) => e.id === id) ?? null;
}

// Match priority: LinkedIn URL > email > name+company
// excludeId: skip this entry (avoids matching the just-saved entry against itself)
export function findDuplicate(
  result: SingleProspectOutput,
  excludeId?: string
): LibraryEntry | null {
  const lib = getLibrary();
  const linkedinUrl = result.prospect.linkedin_url?.trim().toLowerCase();
  const email = (
    result.prospect.email?.trim() ||
    result.flat_excel_export?.Prospect_Email?.trim() ||
    ""
  ).toLowerCase();
  const name = result.prospect.name?.trim().toLowerCase();
  const company = result.prospect.company?.trim().toLowerCase();

  for (const entry of lib) {
    if (excludeId && entry.id === excludeId) continue;
    const ep = entry.result.prospect;
    const entryLinkedin = ep.linkedin_url?.trim().toLowerCase();
    const entryEmail = getProspectEmail(entry)?.toLowerCase() ?? "";
    const entryName = ep.name?.trim().toLowerCase();
    const entryCompany = ep.company?.trim().toLowerCase();

    if (linkedinUrl && entryLinkedin && linkedinUrl === entryLinkedin) return entry;
    if (email && entryEmail && email === entryEmail) return entry;
    if (
      name && company && entryName && entryCompany &&
      name === entryName && company === entryCompany
    ) return entry;
  }
  return null;
}

// Find a library entry by LinkedIn URL or email (for post-dispatch status updates)
export function findEntryByIdentifiers(
  linkedinUrl?: string | null,
  email?: string | null
): LibraryEntry | null {
  const lib = getLibrary();
  const normLinkedin = linkedinUrl?.trim().toLowerCase();
  const normEmail = email?.trim().toLowerCase();
  for (const entry of lib) {
    const ep = entry.result.prospect;
    const entryLinkedin = ep.linkedin_url?.trim().toLowerCase();
    const entryEmail = getProspectEmail(entry)?.toLowerCase() ?? "";
    if (normLinkedin && entryLinkedin && normLinkedin === entryLinkedin) return entry;
    if (normEmail && entryEmail && normEmail === entryEmail) return entry;
  }
  return null;
}

export function updateEnrollmentStatus(
  id: string,
  status: "enrolled" | "failed",
  timestamps: { attempted_at?: string; completed_at?: string }
): void {
  try {
    const lib = getLibrary();
    const idx = lib.findIndex((e) => e.id === id);
    if (idx < 0) return;
    lib[idx] = {
      ...lib[idx],
      enrollment_status: status,
      enrollment_attempted_at: timestamps.attempted_at,
      enrollment_completed_at: timestamps.completed_at,
    };
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib));
    notifyLibraryUpdate();
  } catch {
    // ignore
  }
}

export function getStoragePercent(): number {
  try {
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        totalBytes +=
          (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2;
      }
    }
    return totalBytes / (5 * 1024 * 1024);
  } catch {
    return 0;
  }
}
