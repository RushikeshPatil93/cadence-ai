"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAppStore } from "@/store/useAppStore";
import { buildBatchMessage } from "@/lib/prompt-builder";
import { downloadProspectTemplate } from "@/lib/excel";
import { GeneratingPanel } from "@/components/GeneratingPanel";
import type { OutreachOutput } from "@/types/outreach";
import { FileSpreadsheet, Sparkles, Lightbulb, Upload } from "lucide-react";
import { APPROACHES, DEFAULT_APPROACH, type ApproachValue } from "@/lib/approaches";

const MAX_ROWS = 5;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const BATCH_MESSAGES = [
  "Analyzing prospects...",
  "Working through prospects...",
  "Writing emails for each prospect...",
  "Building LinkedIn touches...",
  "Generating call scripts...",
  "Compiling batch output...",
  "Finalizing output...",
];

export default function ImportPage() {
  const router = useRouter();
  const { isGenerating, setGenerating, setResult, setError, error } = useAppStore();
  const [approach, setApproach] = useState<ApproachValue>(DEFAULT_APPROACH);
  const [productChoice, setProductChoice] = useState<"" | "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC">("AccessHub");
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [processingIdx, setProcessingIdx] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (useAppStore.getState().isGenerating) {
      useAppStore.setState({ isGenerating: false });
    }
  }, []);

  function handleCancel() {
    abortController?.abort();
  }

  function parseFile(file: File) {
    setParseError(null);
    setRows(null);

    if (file.size > MAX_FILE_BYTES) {
      setParseError(
        `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is 2 MB.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const parsed = XLSX.utils.sheet_to_json(ws, { defval: "" }) as Record<string, string>[];

        if (parsed.length === 0) {
          setParseError(
            "No prospect data found. Make sure rows are filled in below the header."
          );
          return;
        }

        if (parsed.length > MAX_ROWS) {
          setParseError(
            `This file has ${parsed.length} prospects. Maximum is ${MAX_ROWS} per batch. ` +
            `Please trim the file to ${MAX_ROWS} rows and re-upload, or split into multiple batches.`
          );
          return;
        }

        setRows(parsed);
      } catch {
        setParseError(
          "Could not parse the file. Please use the Excel template format (.xlsx, .xls, or .csv)."
        );
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) parseFile(file);
  }

  async function handleGenerate() {
    if (!rows || isGenerating) return;
    const startTime = Date.now();
    setGenerating(true);
    setProcessingIdx(0);
    setError(null);
    setErrorDismissed(false);
    const controller = new AbortController();
    setAbortController(controller);
    let aborted = false;
    const totalRows = rows.length;
    const progressTimer = setInterval(() => {
      setProcessingIdx((prev) => Math.min(prev + 1, totalRows - 1));
    }, 45000);

    try {
      const message = buildBatchMessage(rows, {
        senderName: "",
        phone: "",
        calendarLink: "",
        defaultProof: "",
        productChoice: productChoice || undefined,
      });

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "batch",
          user_message_text: message,
          is_voice_input: false,
          prospect_emails: rows.map((r) =>
            r["Email"] ?? r["email"] ?? r["E-mail"] ?? r["Email Address"] ?? ""
          ),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`${response.status}: ${errorBody}`);
      }
      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const result = data.result as OutreachOutput;
      setResult(result, "current");
      router.push("/results/current");
    } catch (err: unknown) {
      const e = err as { name?: string; message?: string };
      if (e.name === "AbortError") { aborted = true; return; }
      setError(e.message ?? "Unexpected error. Check the browser console.");
    } finally {
      clearInterval(progressTimer);
      setProcessingIdx(0);
      if (!aborted) {
        const elapsed = Date.now() - startTime;
        if (elapsed < 2000) {
          await new Promise<void>((resolve) => setTimeout(resolve, 2000 - elapsed));
        }
      }
      setGenerating(false);
      setAbortController(null);
    }
  }

  return (
    <>
    <div className={`max-w-3xl mx-auto px-4 py-8 w-full${isGenerating ? " pointer-events-none select-none opacity-50" : ""}`}>

      {/* Page header */}
      <div className="mb-8 flex items-center gap-4">
        <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center shadow-sm">
          <FileSpreadsheet size={28} className="text-orange-600" />
        </div>
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[#1A1A1A]">
            Run the agent across a{' '}
            <span className="font-serif italic text-orange-500">list</span>.
          </h1>
          <p className="text-sm text-[#8A8A8A] mt-1">
            Upload an Excel file with up to 5 prospects. Generates a complete outreach package for each.
          </p>
        </div>
      </div>

      {error && !errorDismissed && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded p-4 flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-700">Generation failed</p>
            <p className="text-sm text-red-600 mt-0.5">{error}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              className="text-xs text-red-600 underline"
              onClick={() => navigator.clipboard.writeText(error ?? "")}
            >
              Copy
            </button>
            <button
              className="text-red-400 hover:text-red-600 text-lg leading-none"
              onClick={() => setErrorDismissed(true)}
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Batch size guidance */}
      <Card className="mb-6 border-amber-200 bg-amber-50">
        <CardHeader>
          <CardTitle className="text-base text-amber-900">
            Important — Upload max 5 prospects per batch
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="text-sm text-amber-800 space-y-1.5 list-disc list-inside">
            <li>
              We cap each batch at 5 prospects to keep generation quality high. The AI does better,
              more thoughtful work on smaller batches.
            </li>
            <li>
              Larger batches share token budget across prospects, which dilutes personalization on
              every email.
            </li>
            <li>If you need to process more than 5, run multiple batches.</li>
            <li>
              Each row in the Excel becomes one full outreach package (4 emails, LinkedIn touches,
              call script, etc).
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Template download */}
      <Card className="mb-6">
        <CardContent className="pt-6 space-y-3">
          <p className="text-sm text-zinc-600">
            Don&apos;t have a template? Download this Excel structure with sample data and column
            headers.
          </p>
          <Button variant="outline" size="sm" onClick={downloadProspectTemplate}>
            Download Excel Template
          </Button>
        </CardContent>
      </Card>

      {/* Approach selection */}
      <Card className="mb-6">
        <CardContent className="pt-6 space-y-2">
          <label htmlFor="approach" className="text-sm font-medium text-zinc-900">
            Approach <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-zinc-400">How this batch should be reached. Applies to all prospects in the upload.</p>
          <select
            id="approach"
            value={approach}
            onChange={(e) => setApproach(e.target.value as ApproachValue)}
            className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400"
          >
            {APPROACHES.map((a) => (
              <option key={a.value} value={a.value} disabled={!a.enabled}>
                {a.label}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Product selection */}
      <Card className="mb-6">
        <CardContent className="pt-6 space-y-2">
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0 space-y-2">
              <label htmlFor="productChoice" className="text-sm font-medium text-zinc-900">
                Product to pitch <span className="text-red-500">*</span>
              </label>
              <select
                id="productChoice"
                value={productChoice}
                onChange={(e) => setProductChoice(e.target.value as "" | "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC")}
                className="w-full rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400"
              >
                <option value="">— Select product —</option>
                <option value="AccessHub">NexusAccess</option>
                <option value="SAP_GTS">TradeLane Pro</option>
                <option value="CoreAssess">CodePulse</option>
                <option value="BDC">DataFlow Suite</option>
              </select>
              <p className="text-xs text-zinc-400">Applied to all prospects in this batch.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upload area */}
      <Card className="mb-6 border-orange-100/60 shadow-sm bg-white">
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-orange-100 flex items-center justify-center flex-shrink-0">
              <Upload size={14} className="text-orange-600" />
            </div>
            <CardTitle className="text-base">Upload Prospects File</CardTitle>
          </div>
          <CardDescription>Accepts .xlsx, .xls, or .csv — max 2 MB.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-orange-400 bg-orange-50"
                : "border-orange-200 hover:border-orange-300 hover:bg-orange-50/30"
            }`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <p className="text-sm text-zinc-500 mb-2">
              Drag and drop your file here, or click to browse
            </p>
            <p className="text-xs text-zinc-400">.xlsx · .xls · .csv · max 2 MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleFileInput}
            />
          </div>

          {parseError && (
            <Alert variant="destructive">
              <AlertDescription>{parseError}</AlertDescription>
            </Alert>
          )}

          {rows && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-green-700">
                ✓ {rows.length} prospect{rows.length !== 1 ? "s" : ""} ready to generate
              </p>
              <div className="rounded-md border border-zinc-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 border-b border-zinc-200">
                    <tr>
                      <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider w-8">
                        #
                      </th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Email
                      </th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Title
                      </th>
                      <th className="text-left px-3 py-2 text-xs font-medium text-zinc-500 uppercase tracking-wider">
                        Company
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i} className="border-b border-zinc-100 last:border-0">
                        <td className="px-3 py-2 text-zinc-400">{i + 1}</td>
                        <td className="px-3 py-2 text-zinc-900">{row["Name"] ?? ""}</td>
                        <td className="px-3 py-2 text-zinc-500 text-xs">
                          {row["Email"] ?? row["email"] ?? row["E-mail"] ?? row["Email Address"] ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-zinc-600">
                          {row["Job Designation"] ?? row["Title"] ?? ""}
                        </td>
                        <td className="px-3 py-2 text-zinc-600">
                          {row["Current Company"] ?? row["Company"] ?? ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Generate */}
      <Card className="mb-6 border-orange-200 bg-[#FFF4ED] shadow-sm">
        <CardContent className="pt-6 space-y-4">
          {(!rows || !productChoice) && (
            <p className="text-sm text-[#8A8A8A]">
              {!productChoice ? "Select a product and upload a file to enable generation." : "Upload a valid file to enable generation."}
            </p>
          )}
          <Button
            size="lg"
            className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold shadow-md hover:shadow-lg transition-all duration-150 py-3"
            disabled={!rows || !productChoice || isGenerating}
            onClick={handleGenerate}
          >
            <Sparkles size={16} className="mr-2" />
            Generate Outreach for All
          </Button>
        </CardContent>
      </Card>

      {/* Tips */}
      <div className="rounded-xl border border-orange-100 bg-orange-50 p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <Lightbulb size={16} className="text-orange-600 flex-shrink-0" />
          <p className="text-sm font-bold text-orange-900 uppercase tracking-wider">Tips</p>
        </div>
        <ul className="text-sm text-orange-800 space-y-1.5 list-disc list-inside">
          <li>5 prospects max keeps personalization quality high</li>
          <li>Empty cells are fine — the agent works with what&apos;s there</li>
          <li>Match the template column order for cleanest results</li>
        </ul>
      </div>
    </div>
    {isGenerating && (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
        <GeneratingPanel
          messages={BATCH_MESSAGES}
          onCancel={handleCancel}
          title={`Crafting Outreach for ${rows?.length ?? 0} Prospect${(rows?.length ?? 0) !== 1 ? "s" : ""}`}
          prospectName={rows?.[processingIdx]?.["Name"] ?? rows?.[processingIdx]?.["name"] ?? null}
          prospectIndex={processingIdx + 1}
          totalProspects={rows?.length ?? null}
        />
      </div>
    )}
    </>
  );
}
