"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useAppStore } from "@/store/useAppStore";
import { buildManualMessage, buildScreenshotMessage } from "@/lib/prompt-builder";
import { GeneratingPanel } from "@/components/GeneratingPanel";
import type { OutreachOutput } from "@/types/outreach";
import {
  ClipboardEdit, User, UploadCloud, Clipboard, Sparkles, Lightbulb,
  Briefcase, Building2, Link, Mail, Rocket, Send,
} from "lucide-react";
import CrestHero from "@/components/CrestHero";
import { APPROACHES, DEFAULT_APPROACH, type ApproachValue } from "@/lib/approaches";

interface FormFields {
  name: string;
  email: string;
  jobDesignation: string;
  company: string;
  tenure: string;
  about: string;
  latestPost: string;
  secondLatestPost: string;
  thirdLatestPost: string;
  linkedinUrl: string;
  status: string;
  scrapedAt: string;
}

const EMPTY_FORM: FormFields = {
  name: "",
  email: "",
  jobDesignation: "",
  company: "",
  tenure: "",
  about: "",
  latestPost: "",
  secondLatestPost: "",
  thirdLatestPost: "",
  linkedinUrl: "",
  status: "success",
  scrapedAt: new Date().toISOString().split("T")[0],
};

const FORM_MESSAGES = [
  "Analyzing prospect data...",
  "Selecting personalization hook...",
  "Writing Email 1...",
  "Writing remaining emails...",
  "Building LinkedIn touches...",
  "Generating call script...",
  "Finalizing output...",
];

async function compressImage(
  file: File,
  maxWidth = 1920,
  quality = 0.85
): Promise<{ media_type: string; data_base64: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas context unavailable")); return; }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) { reject(new Error("Compression failed")); return; }
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve({ media_type: "image/jpeg", data_base64: result.split(",")[1] });
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}

const SCREENSHOT_MESSAGES = [
  "Reading LinkedIn profile screenshot...",
  "Extracting prospect details...",
  "Selecting personalization hook...",
  "Writing emails...",
  "Building LinkedIn touches...",
  "Generating call script...",
  "Finalizing output...",
];

export default function ManualEntryPage() {
  const router = useRouter();
  const { isGenerating, setGenerating, setResult, setError, error } = useAppStore();
  const [form, setForm] = useState<FormFields>(EMPTY_FORM);
  const [quickPaste, setQuickPaste] = useState("");
  const [screenshot, setScreenshot] = useState<{
    previewUrl: string;
    mediaType: string;
    data_base64: string;
    fileName: string;
  } | null>(null);
  const [screenshotDragging, setScreenshotDragging] = useState(false);
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const [approach, setApproach] = useState<ApproachValue>(DEFAULT_APPROACH);
  const [productChoice, setProductChoice] = useState<"" | "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC">("AccessHub");
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [generatingSource, setGeneratingSource] = useState<"form" | "screenshot" | null>(null);
  const [errorDismissed, setErrorDismissed] = useState(false);

  useEffect(() => {
    if (useAppStore.getState().isGenerating) {
      useAppStore.setState({ isGenerating: false });
    }
  }, []);

  function handleField(key: keyof FormFields, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleQuickPaste(text: string) {
    setQuickPaste(text);
    const patch: Partial<FormFields> = {};
    const lines = text.split("\n").map((l) => l.trim());
    for (const line of lines) {
      if (/^name[:\-]/i.test(line)) patch.name = line.split(/[:\-]/)[1]?.trim() ?? "";
      if (/^(job.?designation|title|position)[:\-]/i.test(line))
        patch.jobDesignation = line.split(/[:\-]/)[1]?.trim() ?? "";
      if (/^(company|current.?company)[:\-]/i.test(line))
        patch.company = line.split(/[:\-]/)[1]?.trim() ?? "";
      if (/^tenure[:\-]/i.test(line)) patch.tenure = line.split(/[:\-]/)[1]?.trim() ?? "";
      if (/^linkedin.?url[:\-]/i.test(line))
        patch.linkedinUrl = line.split(/[:\-]/)[1]?.trim() ?? "";
    }
    if (Object.keys(patch).length > 0) setForm((f) => ({ ...f, ...patch }));
  }

  async function loadScreenshotFile(file: File) {
    const validTypes = ["image/png", "image/jpeg"];
    if (!validTypes.includes(file.type)) {
      setError("Only PNG and JPG/JPEG images are accepted.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10 MB.");
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    try {
      const { media_type, data_base64 } = await compressImage(file);
      setScreenshot({ previewUrl, mediaType: media_type, data_base64, fileName: file.name });
    } catch {
      URL.revokeObjectURL(previewUrl);
      setError("Failed to process image. Try a different file.");
    }
  }

  function handleScreenshotInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) loadScreenshotFile(file);
  }

  function handleScreenshotDrop(e: React.DragEvent) {
    e.preventDefault();
    setScreenshotDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) loadScreenshotFile(file);
  }

  function handleCancel() {
    abortController?.abort();
    setGeneratingSource(null);
  }

  const isReady =
    productChoice !== "" &&
    form.name.trim().length > 0 &&
    form.jobDesignation.trim().length > 0 &&
    form.company.trim().length > 0;

  async function handleGenerate() {
    if (!isReady || isGenerating) return;
    const startTime = Date.now();
    setGenerating(true);
    setError(null);
    setErrorDismissed(false);
    const controller = new AbortController();
    setAbortController(controller);
    setGeneratingSource("form");
    let aborted = false;
    try {
      const message = buildManualMessage(
        {
          name: form.name,
          email: form.email || undefined,
          jobDesignation: form.jobDesignation,
          company: form.company,
          tenure: form.tenure,
          about: form.about,
          latestPost: form.latestPost,
          secondLatestPost: form.secondLatestPost,
          thirdLatestPost: form.thirdLatestPost,
          linkedinUrl: form.linkedinUrl,
          status: form.status,
          scrapedAt: form.scrapedAt,
        },
        { senderName: "", phone: "", calendarLink: "", defaultProof: "", productChoice: productChoice || undefined }
      );
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "manual", user_message_text: message, is_voice_input: false, prospect_email: form.email || undefined }),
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
      if (!aborted) {
        const elapsed = Date.now() - startTime;
        if (elapsed < 2000) {
          await new Promise<void>((resolve) => setTimeout(resolve, 2000 - elapsed));
        }
      }
      setGenerating(false);
      setAbortController(null);
      setGeneratingSource(null);
    }
  }

  async function handleGenerateFromScreenshot() {
    if (!screenshot || isGenerating) return;
    const startTime = Date.now();
    setGenerating(true);
    setError(null);
    setErrorDismissed(false);
    const controller = new AbortController();
    setAbortController(controller);
    setGeneratingSource("screenshot");
    let aborted = false;
    try {
      const message = buildScreenshotMessage({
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
          mode: "screenshot",
          user_message_text: message,
          images: [{ media_type: screenshot.mediaType, data_base64: screenshot.data_base64 }],
          is_voice_input: false,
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
      if (!aborted) {
        const elapsed = Date.now() - startTime;
        if (elapsed < 2000) {
          await new Promise<void>((resolve) => setTimeout(resolve, 2000 - elapsed));
        }
      }
      setGenerating(false);
      setAbortController(null);
      setGeneratingSource(null);
    }
  }

  return (
    <>
    <div className={`relative overflow-hidden max-w-7xl mx-auto px-4 py-8 w-full${isGenerating ? " pointer-events-none select-none opacity-50" : ""}`}>

      {/* Decorative elements */}
      <div className="absolute top-16 right-2 pointer-events-none select-none opacity-[0.06] z-0" aria-hidden="true">
        <Send size={160} className="text-orange-500 rotate-12" />
      </div>
      <div className="absolute bottom-12 left-2 pointer-events-none select-none opacity-[0.05] z-0" aria-hidden="true">
        <Rocket size={130} className="text-orange-500 -rotate-12" />
      </div>

      {/* Page header */}
      <div className="relative z-10 mb-8 flex items-start justify-between gap-8">
        <div className="flex-1 flex items-center gap-4">
          <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-orange-100 flex items-center justify-center shadow-sm">
            <ClipboardEdit size={28} className="text-orange-600" />
          </div>
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-[#1A1A1A]">
              Brief the agent on{' '}
              <span className="font-serif italic text-orange-500">one prospect</span>.
            </h1>
            <p className="text-sm text-[#8A8A8A] mt-1">
              Enter one prospect&apos;s details to generate a complete outreach package.
            </p>
          </div>
        </div>
        <CrestHero />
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left — structured form */}
        <div className="relative z-10 space-y-6">
          <Card className="border-orange-100/60 shadow-sm bg-white">
            <CardHeader>
              <div className="flex items-start gap-2.5">
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <div className="w-7 h-7 rounded-md bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <User size={14} className="text-orange-600" />
                  </div>
                  <div>
                    <CardTitle className="text-base">Prospect Details</CardTitle>
                    <CardDescription className="mt-0.5">
                      Fields marked <span className="text-red-500">*</span> are required.
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="approach">
                  Approach <span className="text-red-500">*</span>
                </Label>
                <p className="text-xs text-zinc-400">How this prospect should be reached.</p>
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
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="productChoice">
                  Product to pitch <span className="text-red-500">*</span>
                </Label>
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
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="name" className="flex items-center gap-1.5">
                  <User size={12} className="text-zinc-400" />
                  Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  autoComplete="off"
                  value={form.name}
                  onChange={(e) => handleField("name", e.target.value)}
                  placeholder="e.g. Jane Doe"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="flex items-center gap-1.5">
                  <Mail size={12} className="text-zinc-400" />
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="off"
                  value={form.email}
                  onChange={(e) => handleField("email", e.target.value)}
                  placeholder="e.g. jane.doe@example.com"
                />
                <p className="text-xs text-zinc-400">Optional. Required only for auto-send via HubSpot.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="jobDesignation" className="flex items-center gap-1.5">
                  <Briefcase size={12} className="text-zinc-400" />
                  Job Designation <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="jobDesignation"
                  autoComplete="off"
                  value={form.jobDesignation}
                  onChange={(e) => handleField("jobDesignation", e.target.value)}
                  placeholder="e.g. Director of Security"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company" className="flex items-center gap-1.5">
                  <Building2 size={12} className="text-zinc-400" />
                  Current Company <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="company"
                  autoComplete="off"
                  value={form.company}
                  onChange={(e) => handleField("company", e.target.value)}
                  placeholder="e.g. Acme Corp"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tenure">Tenure</Label>
                <Input
                  id="tenure"
                  autoComplete="off"
                  value={form.tenure}
                  onChange={(e) => handleField("tenure", e.target.value)}
                  placeholder="e.g. 5 yrs 2 mos"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="about">About</Label>
                <Textarea
                  id="about"
                  autoComplete="off"
                  value={form.about}
                  onChange={(e) => handleField("about", e.target.value)}
                  placeholder="LinkedIn About section text…"
                  rows={4}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="latestPost">Latest Post</Label>
                <Textarea
                  id="latestPost"
                  autoComplete="off"
                  value={form.latestPost}
                  onChange={(e) => handleField("latestPost", e.target.value)}
                  placeholder="[ORIGINAL - 3w] Post text…"
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="secondLatestPost">2nd Latest Post</Label>
                <Textarea
                  id="secondLatestPost"
                  autoComplete="off"
                  value={form.secondLatestPost}
                  onChange={(e) => handleField("secondLatestPost", e.target.value)}
                  placeholder="[ORIGINAL - 2m] Post text…"
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="thirdLatestPost">3rd Latest Post</Label>
                <Textarea
                  id="thirdLatestPost"
                  autoComplete="off"
                  value={form.thirdLatestPost}
                  onChange={(e) => handleField("thirdLatestPost", e.target.value)}
                  placeholder="[ORIGINAL - 4m] Post text…"
                  rows={2}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="linkedinUrl" className="flex items-center gap-1.5">
                  <Link size={12} className="text-zinc-400" />
                  LinkedIn URL
                </Label>
                <Input
                  id="linkedinUrl"
                  autoComplete="off"
                  value={form.linkedinUrl}
                  onChange={(e) => handleField("linkedinUrl", e.target.value)}
                  placeholder="e.g. https://www.linkedin.com/in/jane-doe/"
                />
              </div>
              {/* Status and Scraped At kept in form state with defaults — not shown */}
            </CardContent>
          </Card>
        </div>

        {/* Right — Screenshot Upload + Quick Paste + Generate */}
        <div className="relative z-10 space-y-6">
          {/* Screenshot Upload */}
          <Card className="border-orange-100/60 shadow-sm bg-white">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-orange-100 flex items-center justify-center flex-shrink-0">
                  <UploadCloud size={14} className="text-orange-600" />
                </div>
                <CardTitle className="text-base">Screenshot Upload</CardTitle>
              </div>
              <CardDescription>
                Upload a LinkedIn profile screenshot. Claude reads the image, extracts the
                prospect&apos;s details, and generates outreach in one step. Use this when you
                don&apos;t have time to fill the form manually.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  screenshotDragging
                    ? "border-zinc-400 bg-zinc-50"
                    : "border-orange-200 hover:border-orange-300 hover:bg-orange-50/30"
                }`}
                onDragOver={(e) => { e.preventDefault(); setScreenshotDragging(true); }}
                onDragLeave={() => setScreenshotDragging(false)}
                onDrop={handleScreenshotDrop}
                onClick={() => screenshotInputRef.current?.click()}
              >
                {screenshot ? (
                  <img
                    src={screenshot.previewUrl}
                    alt="Screenshot preview"
                    className="max-h-40 mx-auto rounded object-contain"
                  />
                ) : (
                  <>
                    <p className="text-sm text-zinc-500 mb-1">
                      Drag and drop a screenshot here, or click to browse
                    </p>
                    <p className="text-xs text-zinc-400">PNG · JPG · JPEG · max 10 MB (compressed automatically)</p>
                  </>
                )}
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={handleScreenshotInput}
                />
              </div>
              {screenshot && (
                <p className="text-xs text-zinc-400 text-center">
                  {screenshot.fileName} — click the area above to replace
                </p>
              )}
              <Button
                size="sm"
                className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold shadow-md hover:shadow-lg transition-all duration-150"
                disabled={!screenshot || !productChoice || isGenerating}
                onClick={handleGenerateFromScreenshot}
              >
                <Sparkles size={14} className="mr-1.5" />
                Generate from Screenshot
              </Button>
            </CardContent>
          </Card>

          {/* Quick Paste */}
          <Card className="border-orange-100/60 shadow-sm bg-white">
            <CardHeader>
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-orange-100 flex items-center justify-center flex-shrink-0">
                  <Clipboard size={14} className="text-orange-600" />
                </div>
                <CardTitle className="text-base">Quick Paste</CardTitle>
              </div>
              <CardDescription>
                Paste raw text (e.g. from LinkedIn scraper output). The app will try to fill the
                form fields automatically. You can correct anything it gets wrong.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={quickPaste}
                onChange={(e) => handleQuickPaste(e.target.value)}
                placeholder={`Name: Jane Doe\nTitle: Director of Security\nCompany: Acme Corp\n…`}
                rows={12}
                className="font-mono text-sm"
              />
            </CardContent>
          </Card>

          {/* Generate from form */}
          <Card className="border-orange-200 bg-[#FFF4ED] shadow-sm">
            <CardContent className="pt-6 space-y-4">
              {!isReady && (
                <p className="text-sm text-[#8A8A8A]">
                  Select a product and fill in Name, Job Designation, and Company to enable generation.
                </p>
              )}
              <Button
                size="lg"
                className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold shadow-md hover:shadow-lg transition-all duration-150 py-3"
                disabled={!isReady || isGenerating}
                onClick={handleGenerate}
              >
                <Sparkles size={16} className="mr-2" />
                Generate Outreach Package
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
              <li>More post context → better personalization hooks</li>
              <li>Tenure tells the agent seniority bracket automatically</li>
              <li>LinkedIn About is the richest signal — include it when available</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
    {isGenerating && (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm">
        <GeneratingPanel
          onCancel={handleCancel}
          messages={generatingSource === 'screenshot' ? SCREENSHOT_MESSAGES : FORM_MESSAGES}
          prospectName={generatingSource === 'form' ? (form.name || null) : null}
        />
      </div>
    )}
    </>
  );
}
