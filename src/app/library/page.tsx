"use client";

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Library,
  Search,
  Trash2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  TriangleAlert,
  Check,
  X,
  Clock,
} from "lucide-react";
import {
  getLibrary,
  removeFromLibrary,
  bulkRemoveFromLibrary,
  getProspectEmail,
  getStoragePercent,
  WARN_STORAGE_THRESHOLD,
  LIBRARY_UPDATE_EVENT,
  type LibraryEntry,
} from "@/lib/library";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PAGE_SIZE = 50;
type SortKey = "date" | "name" | "company" | "tier";
type FilterState = "all" | "pending" | "enrolled" | "failed";

// ── Date helpers ─────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const d = new Date(iso);
  return [
    String(d.getDate()).padStart(2, "0"),
    String(d.getMonth() + 1).padStart(2, "0"),
    d.getFullYear(),
  ].join("-");
}

function formatRelative(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return `${Math.floor(diff / (86400 * 30))}mo ago`;
}

function formatDateTooltip(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${formatDate(iso)} at ${time} · ${formatRelative(iso)}`;
}

// ── Shared UI helpers ─────────────────────────────────────────────────────────

function TierBadge({ tier }: { tier?: string | null }) {
  if (!tier || tier === "n/a") return <span className="text-zinc-400 text-xs">—</span>;
  const colors: Record<string, string> = {
    tier_1: "bg-amber-100 text-amber-800",
    tier_2: "bg-slate-100 text-slate-700",
    tier_3: "bg-zinc-100 text-zinc-600",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${colors[tier] ?? "bg-zinc-100 text-zinc-600"}`}
    >
      {tier.replace("_", " ").toUpperCase()}
    </span>
  );
}

function EnrollmentBadge({ status }: { status: "pending" | "enrolled" | "failed" }) {
  if (status === "enrolled") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
        <Check size={10} />
        Enrolled
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
        <X size={10} />
        Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 text-zinc-600">
      <Clock size={10} />
      Pending
    </span>
  );
}

function truncate(str: string | undefined | null, max: number): string {
  if (!str) return "—";
  return str.length > max ? str.slice(0, max) + "…" : str;
}

// ── Mobile card ───────────────────────────────────────────────────────────────

function ProspectCard({
  entry,
  selected,
  onToggle,
  onDelete,
}: {
  entry: LibraryEntry;
  selected: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const p = entry.result.prospect;
  const email = getProspectEmail(entry);
  return (
    <div
      className={`rounded-lg border bg-white p-4 space-y-2 transition-colors ${selected ? "border-orange-300 bg-orange-50/30" : "border-zinc-200"}`}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="mt-0.5 accent-orange-500 shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-zinc-900 text-sm">{p.name ?? "—"}</p>
            <TierBadge tier={entry.result.channel_tier} />
          </div>
          <p className="text-xs text-zinc-500 mt-0.5">{truncate(p.title, 50)}</p>
          <p className="text-xs text-zinc-500">{p.company ?? "—"}</p>
          <p className="text-xs text-zinc-400 mt-1">{email ?? "—"}</p>
          <div className="flex items-center justify-between mt-1.5">
            <EnrollmentBadge status={entry.enrollment_status} />
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-xs text-zinc-400 cursor-default">{formatDate(entry.savedAt)}</p>
              </TooltipTrigger>
              <TooltipContent>{formatDateTooltip(entry.savedAt)}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <a
          href={`/results/${entry.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center text-xs font-semibold text-orange-600 hover:text-orange-700 transition-colors"
        >
          View Sequence →
        </a>
        <button
          onClick={onDelete}
          className="ml-auto text-zinc-300 hover:text-red-400 transition-colors"
          aria-label="Delete"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

// ── Main page content (needs useSearchParams → Suspense wrapper) ───────────────

function LibraryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [storagePercent, setStoragePercent] = useState(0);
  const [pendingBannerDismissed, setPendingBannerDismissed] = useState(false);

  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const filterParam = searchParams.get("filter") as FilterState | null;
  const activeFilter: FilterState =
    filterParam && ["all", "pending", "enrolled", "failed"].includes(filterParam)
      ? filterParam
      : "all";

  const refresh = useCallback(() => {
    setEntries(getLibrary());
    setStoragePercent(getStoragePercent());
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(LIBRARY_UPDATE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(LIBRARY_UPDATE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  function setPage(p: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (p === 1) params.delete("page");
    else params.set("page", String(p));
    router.replace(`/library${params.size > 0 ? `?${params.toString()}` : ""}`);
  }

  function setFilter(f: FilterState) {
    const params = new URLSearchParams(searchParams.toString());
    if (f === "all") params.delete("filter");
    else params.set("filter", f);
    params.delete("page");
    router.replace(`/library${params.size > 0 ? `?${params.toString()}` : ""}`);
  }

  // Reset to page 1 when search changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setPage(1); }, [search]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(true); }
  }

  const pendingCount = useMemo(
    () => entries.filter((e) => e.enrollment_status === "pending").length,
    [entries]
  );

  const filtered = useMemo(() => {
    let base = entries;
    if (activeFilter !== "all") {
      base = base.filter((e) => e.enrollment_status === activeFilter);
    }
    const q = search.toLowerCase().trim();
    if (!q) return base;
    return base.filter((e) => {
      const p = e.result.prospect;
      const email = getProspectEmail(e) ?? "";
      return (
        (p.name ?? "").toLowerCase().includes(q) ||
        (p.company ?? "").toLowerCase().includes(q) ||
        email.toLowerCase().includes(q) ||
        (p.title ?? "").toLowerCase().includes(q)
      );
    });
  }, [entries, search, activeFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = (a.result.prospect.name ?? "").localeCompare(b.result.prospect.name ?? "");
          break;
        case "company":
          cmp = (a.result.prospect.company ?? "").localeCompare(b.result.prospect.company ?? "");
          break;
        case "tier":
          cmp = (a.result.channel_tier ?? "").localeCompare(b.result.channel_tier ?? "");
          break;
        case "date":
        default:
          cmp = new Date(a.savedAt).getTime() - new Date(b.savedAt).getTime();
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [filtered, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const pageIds = paginated.map((e) => e.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someOnPageSelected = pageIds.some((id) => selectedIds.has(id));

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleDelete(id: string) {
    if (!confirm("Remove this prospect from the library?")) return;
    removeFromLibrary(id);
    setSelectedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    refresh();
    const newTotal = Math.max(1, Math.ceil((sorted.length - 1) / PAGE_SIZE));
    if (safePage > newTotal) setPage(newTotal);
  }

  function handleBulkDelete() {
    bulkRemoveFromLibrary([...selectedIds]);
    setSelectedIds(new Set());
    setShowBulkModal(false);
    refresh();
    const remaining = sorted.filter((e) => !selectedIds.has(e.id)).length;
    const newTotal = Math.max(1, Math.ceil(remaining / PAGE_SIZE));
    if (safePage > newTotal) setPage(newTotal);
  }

  const headerCell = (col: SortKey, label: string) => (
    <th
      className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider cursor-pointer hover:text-zinc-800 transition-colors select-none"
      onClick={() => toggleSort(col)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {sortKey === col && <ArrowUpDown size={10} className={sortAsc ? "rotate-180" : ""} />}
      </span>
    </th>
  );

  const FILTER_LABELS: Record<FilterState, string> = {
    all: "Show all",
    pending: "Pending only",
    enrolled: "Enrolled only",
    failed: "Failed only",
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 w-full">

      {/* Page header */}
      <div className="mb-8 flex items-center gap-4">
        <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center shadow-sm">
          <Library size={28} className="text-orange-600" />
        </div>
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[#1A1A1A]">
            Prospect{" "}
            <span className="font-serif italic text-orange-500">Library</span>
          </h1>
          <p className="text-sm text-[#8A8A8A] mt-1">
            Prospects you&apos;ve already researched. Click View Sequence to open without regenerating.
          </p>
        </div>
      </div>

      {/* Storage warning */}
      {storagePercent >= WARN_STORAGE_THRESHOLD && (
        <div className="mb-5 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3 text-sm">
          <TriangleAlert size={16} className="text-amber-500 shrink-0" />
          <span className="text-amber-800">
            Library is approaching storage limit ({Math.round(storagePercent * 100)}% used).
            Consider deleting older entries or exporting to Excel.
          </span>
        </div>
      )}

      {/* Pending enrollment banner */}
      {!pendingBannerDismissed && pendingCount > 0 && (
        <div className="mb-5 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3 text-sm">
          <TriangleAlert size={16} className="text-amber-500 shrink-0" />
          <span className="text-amber-800">
            {pendingCount} prospect{pendingCount !== 1 ? "s" : ""} pending HubSpot enrollment.
            Review and enroll when ready.
          </span>
          <button
            onClick={() => setPendingBannerDismissed(true)}
            className="ml-auto text-amber-500 hover:text-amber-700 transition-colors"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <p className="text-sm text-zinc-500">
          {entries.length} prospect{entries.length !== 1 ? "s" : ""} in library
          {(search || activeFilter !== "all") && ` · ${sorted.length} matching`}
        </p>
        <div className="relative w-64">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
          />
          <Input
            placeholder="Search name, company, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 text-sm h-9"
          />
        </div>
      </div>

      {/* Filter toggles */}
      <div className="flex items-center gap-2 mb-4">
        {(["all", "pending", "enrolled", "failed"] as FilterState[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              activeFilter === f
                ? "bg-orange-500 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
            }`}
          >
            {FILTER_LABELS[f]}
          </button>
        ))}
      </div>

      {/* Bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="mb-3 flex items-center gap-3 rounded-lg bg-zinc-900 text-white px-4 py-2.5 text-sm">
          <span className="font-medium">{selectedIds.size} selected</span>
          <button
            onClick={() => setShowBulkModal(true)}
            className="text-red-400 hover:text-red-300 font-medium transition-colors"
          >
            Delete selected
          </button>
          <button
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-zinc-400 hover:text-white transition-colors text-xs"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Empty state */}
      {entries.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-16 text-center">
          <Library size={36} className="text-zinc-200 mx-auto mb-3" />
          <p className="text-base font-medium text-zinc-400">No saved prospects yet</p>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm mx-auto">
            Prospects are saved automatically each time you generate an outreach package.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link href="/manual">
              <Button variant="outline" size="sm">Manual Entry</Button>
            </Link>
            <Link href="/import">
              <Button variant="outline" size="sm">Import Prospects</Button>
            </Link>
          </div>
        </div>
      )}

      {/* Search/filter empty state */}
      {entries.length > 0 && sorted.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-200 bg-white p-12 text-center">
          <p className="text-sm text-zinc-400">
            {search
              ? `No prospects match "${search}"${activeFilter !== "all" ? ` with filter "${activeFilter}"` : ""}`
              : `No ${activeFilter} prospects`}
          </p>
        </div>
      )}

      {/* Desktop table */}
      {paginated.length > 0 && (
        <div className="hidden sm:block rounded-md border border-zinc-200 overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="w-10 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = !allOnPageSelected && someOnPageSelected;
                      }}
                      onChange={toggleSelectAll}
                      className="accent-orange-500"
                      aria-label="Select all on page"
                    />
                  </th>
                  {headerCell("name", "Name")}
                  <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Job Title
                  </th>
                  {headerCell("company", "Company")}
                  {headerCell("tier", "Tier")}
                  <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Outreach Status
                  </th>
                  {headerCell("date", "Saved")}
                  <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                    Outreach
                  </th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {paginated.map((entry) => {
                  const p = entry.result.prospect;
                  const email = getProspectEmail(entry);
                  const isSelected = selectedIds.has(entry.id);
                  return (
                    <tr
                      key={entry.id}
                      className={`transition-colors ${isSelected ? "bg-orange-50/50" : "hover:bg-orange-50/20"}`}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(entry.id)}
                          className="accent-orange-500"
                        />
                      </td>
                      <td className="px-3 py-3 font-medium text-zinc-900 whitespace-nowrap">
                        {p.name ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-zinc-500 text-xs whitespace-nowrap">
                        {email ?? "—"}
                      </td>
                      <td className="px-3 py-3 text-zinc-600 max-w-[200px]">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block truncate cursor-default">
                              {truncate(p.title, 40)}
                            </span>
                          </TooltipTrigger>
                          {p.title && p.title.length > 40 && (
                            <TooltipContent className="max-w-xs">{p.title}</TooltipContent>
                          )}
                        </Tooltip>
                      </td>
                      <td className="px-3 py-3 text-zinc-600 max-w-[160px]">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block truncate cursor-default">
                              {truncate(p.company, 30)}
                            </span>
                          </TooltipTrigger>
                          {p.company && p.company.length > 30 && (
                            <TooltipContent>{p.company}</TooltipContent>
                          )}
                        </Tooltip>
                      </td>
                      <td className="px-3 py-3">
                        <TierBadge tier={entry.result.channel_tier} />
                      </td>
                      <td className="px-3 py-3">
                        <EnrollmentBadge status={entry.enrollment_status} />
                      </td>
                      <td className="px-3 py-3 text-zinc-700 text-xs whitespace-nowrap">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-default tabular-nums">{formatDate(entry.savedAt)}</span>
                          </TooltipTrigger>
                          <TooltipContent>{formatDateTooltip(entry.savedAt)}</TooltipContent>
                        </Tooltip>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <a
                          href={`/results/${entry.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-xs font-semibold text-orange-600 hover:text-orange-700 transition-colors"
                        >
                          View Sequence →
                        </a>
                      </td>
                      <td className="px-2 py-3">
                        <button
                          onClick={() => handleDelete(entry.id)}
                          className="text-zinc-300 hover:text-red-400 transition-colors p-1 rounded"
                          aria-label="Remove from library"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mobile cards */}
      {paginated.length > 0 && (
        <div className="sm:hidden space-y-3">
          {paginated.map((entry) => (
            <ProspectCard
              key={entry.id}
              entry={entry}
              selected={selectedIds.has(entry.id)}
              onToggle={() => toggleSelect(entry.id)}
              onDelete={() => handleDelete(entry.id)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {sorted.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between gap-4 text-sm text-zinc-500">
          <span>
            Showing {((safePage - 1) * PAGE_SIZE) + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)} of {sorted.length} prospects
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage === 1}
              onClick={() => setPage(safePage - 1)}
            >
              <ChevronLeft size={14} />
              Previous
            </Button>
            <span className="px-2 tabular-nums">
              Page {safePage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage === totalPages}
              onClick={() => setPage(safePage + 1)}
            >
              Next
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}

      {/* Bulk delete confirmation modal */}
      <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {selectedIds.size} prospect{selectedIds.size !== 1 ? "s" : ""}?</DialogTitle>
            <DialogDescription>
              This will permanently remove {selectedIds.size} prospect{selectedIds.size !== 1 ? "s" : ""} from your library. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkModal(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDelete}
            >
              Delete {selectedIds.size} prospect{selectedIds.size !== 1 ? "s" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LibraryPage() {
  return (
    <Suspense>
      <LibraryContent />
    </Suspense>
  );
}
