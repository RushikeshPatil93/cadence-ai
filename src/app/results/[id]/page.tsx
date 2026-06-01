"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { useAppStore } from "@/store/useAppStore";
import { isBatchOutput } from "@/types/outreach";
import type { SingleProspectOutput, DispatchState, BatchOutput } from "@/types/outreach";
import {
  saveToLibrary,
  overwriteInLibrary,
  removeFromLibrary,
  findDuplicate,
  findEntryByIdentifiers,
  updateEnrollmentStatus,
  getFromLibrary,
  getStoragePercent,
  WARN_STORAGE_THRESHOLD,
  type LibraryEntry,
} from "@/lib/library";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { EmailCard } from "@/components/EmailCard";
import { ExcelExportButton } from "@/components/ExcelExportButton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MessageCircle } from "lucide-react";

type DispatchResult =
  | { ok: true; contactId: string; contactWasCreated: boolean; senderEmail: string; sequenceUrl: string }
  | { ok: false; step: string; error: string; hubspotStatus?: number };

function copyText(text: string) {
  navigator.clipboard.writeText(text);
}

const PRODUCT_DISPLAY_NAMES: Record<string, string> = {
  AccessHub: "NexusAccess",
  SAP_GTS: "TradeLane Pro",
  CoreAssess: "CodePulse",
  BDC: "DataFlow Suite",
};

function ProductBadge({ product }: { product?: string | null }) {
  if (!product) return null;
  const isNexusAccess = product === "AccessHub";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
        isNexusAccess ? "bg-blue-100 text-blue-800" : "bg-orange-100 text-orange-800"
      }`}
    >
      {PRODUCT_DISPLAY_NAMES[product] ?? product}
    </span>
  );
}

function TierBadge({ tier }: { tier?: string | null }) {
  const colors: Record<string, string> = {
    tier_1: "bg-amber-100 text-amber-800",
    tier_2: "bg-slate-100 text-slate-700",
    tier_3: "bg-zinc-100 text-zinc-600",
    "n/a": "bg-zinc-50 text-zinc-400",
  };
  if (!tier) return null;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
        colors[tier] ?? "bg-zinc-100 text-zinc-600"
      }`}
    >
      {tier.replace("_", " ").toUpperCase()}
    </span>
  );
}

async function dispatchProspect(
  data: SingleProspectOutput,
  emailOverride?: string
): Promise<DispatchResult> {
  const { prospect, deliverables, flat_excel_export } = data;
  const email = emailOverride ?? flat_excel_export?.Prospect_Email ?? prospect?.email ?? "";
  const res = await fetch("/api/hubspot/dispatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      firstname: prospect.name.split(" ")[0],
      lastname: prospect.name.split(" ").slice(1).join(" ") || undefined,
      company: prospect.company,
      jobtitle: prospect.title,
      email_1_subject: deliverables.email_1_intro?.subject ?? "",
      email_1_body: deliverables.email_1_intro?.body ?? "",
      email_2_subject: deliverables.email_2_educational?.subject ?? "",
      email_2_body: deliverables.email_2_educational?.body ?? "",
      email_3_subject: deliverables.email_3_priority?.subject ?? "",
      email_3_body: deliverables.email_3_priority?.body ?? "",
      email_4_subject: deliverables.email_4_webinar?.subject ?? "",
      email_4_body: deliverables.email_4_webinar?.body ?? "",
    }),
  });
  return res.json() as Promise<DispatchResult>;
}

function HubspotDispatchSection({
  data,
  dispatch,
  setDispatch,
}: {
  data: SingleProspectOutput;
  dispatch: DispatchState;
  setDispatch: (s: DispatchState) => void;
}) {
  const [emailInput, setEmailInput] = useState("");
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [linkedInDispatched, setLinkedInDispatched] = useState(false);
  const [whatsappDispatched, setWhatsappDispatched] = useState(false);
  const [whatsappConsentDenied, setWhatsappConsentDenied] = useState(false);

  const hasWhatsAppConsent = !!(data.deliverables?.whatsapp?.body?.trim());

  if (data.delivery_mode !== "full_sequence") return null;

  const prospectEmail =
    data.flat_excel_export?.Prospect_Email ?? data.prospect?.email ?? "";

  async function handleDispatch(emailOverride?: string) {
    setDispatch({ status: "sending" });
    try {
      const result = await dispatchProspect(data, emailOverride);
      if (result.ok) {
        setDispatch({ status: "sent", contactId: result.contactId, sequenceUrl: result.sequenceUrl });
      } else {
        setDispatch({ status: "failed", step: result.step, error: result.error });
      }
    } catch (e) {
      setDispatch({ status: "failed", step: "network", error: e instanceof Error ? e.message : "Network error" });
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-100 bg-zinc-50 px-4 py-3">
      <div className="text-sm min-w-0">
        {dispatch.status === "idle" && (
          <span className="text-zinc-400">Not sent yet</span>
        )}
        {dispatch.status === "sending" && (
          <span className="text-zinc-500">Sending…</span>
        )}
        {dispatch.status === "sent" && (
          <span className="text-green-700 font-medium">
            ✓ Sent to HubSpot —{" "}
            <a
              href={dispatch.sequenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              View in HubSpot ↗
            </a>
          </span>
        )}
        {dispatch.status === "failed" && (
          <div>
            <span className="text-red-600 font-medium">✗ Failed at: {dispatch.step}</span>
            <p className="text-xs text-red-500 mt-0.5 break-all">{dispatch.error}</p>
          </div>
        )}
      </div>

      {dispatch.status !== "sent" && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {showEmailInput ? (
            <>
              <Input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="prospect@company.com"
                className="text-sm w-52 h-8"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && emailInput.trim()) handleDispatch(emailInput.trim());
                }}
              />
              <Button
                size="sm"
                className="bg-orange-500 hover:bg-orange-600 text-white h-8"
                disabled={!emailInput.trim() || dispatch.status === "sending"}
                onClick={() => handleDispatch(emailInput.trim())}
              >
                Send
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white"
              disabled={dispatch.status === "sending"}
              onClick={() => {
                if (prospectEmail) {
                  handleDispatch();
                } else {
                  setShowEmailInput(true);
                }
              }}
            >
              {dispatch.status === "sending"
                ? "Sending…"
                : dispatch.status === "failed"
                ? "Retry"
                : "Send via HubSpot"}
            </Button>
          )}
          <Button
            size="sm"
            className="text-white"
            style={{
              backgroundColor: linkedInDispatched ? "#084e96" : "#0A66C2",
              opacity: linkedInDispatched ? 0.6 : 1,
              cursor: linkedInDispatched ? "not-allowed" : "pointer",
            }}
            disabled={linkedInDispatched}
            onClick={() => {
              toast.success("Dispatched to LinkedIn via Expandi", { duration: 2000 });
              setLinkedInDispatched(true);
            }}
          >
            {linkedInDispatched ? (
              "✓ Dispatched via Expandi"
            ) : (
              <>
                <svg
                  className="mr-1.5 h-3.5 w-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                </svg>
                Send via LinkedIn
              </>
            )}
          </Button>
          <Button
            size="sm"
            className="text-white"
            style={{
              backgroundColor: whatsappDispatched ? "#1aa34a" : whatsappConsentDenied ? "#64748b" : "#25D366",
              opacity: whatsappDispatched ? 0.6 : 1,
              cursor: whatsappDispatched ? "not-allowed" : "pointer",
            }}
            disabled={whatsappDispatched}
            onClick={() => {
              if (hasWhatsAppConsent) {
                toast.success("Dispatched to WhatsApp via WhatsApp Sender", { duration: 2000 });
                setWhatsappDispatched(true);
              } else {
                toast.error(
                  "WhatsApp requires opt-in consent. Available only for Post-Webinar Follow-up approach.",
                  { duration: 4000 }
                );
                setWhatsappConsentDenied(true);
              }
            }}
          >
            {whatsappDispatched ? (
              "✓ Dispatched via WhatsApp Sender"
            ) : whatsappConsentDenied ? (
              <>
                <MessageCircle className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                WhatsApp (consent required)
              </>
            ) : (
              <>
                <MessageCircle className="mr-1.5 h-3.5 w-3.5 shrink-0" />
                Send via WhatsApp
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

function SingleProspectView({
  data,
  externalDispatch,
  onDispatch,
  isAutoSaved = false,
}: {
  data: SingleProspectOutput;
  externalDispatch?: DispatchState;
  onDispatch?: (s: DispatchState) => void;
  isAutoSaved?: boolean;
}) {
  const [internalDispatch, setInternalDispatch] = useState<DispatchState>({ status: "idle" });
  const [saved, setSaved] = useState(false);

  function handleSaveToLibrary() {
    const pct = getStoragePercent();
    if (pct >= 1) {
      toast.error("Library storage full. Export Excel and delete older entries first.");
      return;
    }
    const { status } = saveToLibrary(data);
    if (status === "quota_exceeded") {
      toast.error("Storage quota exceeded. Export Excel and delete older library entries to free space.");
      return;
    }
    setSaved(true);
    toast.success("Prospect saved to library.");
    if (pct >= WARN_STORAGE_THRESHOLD) {
      toast.warning("Library approaching storage limit. Consider exporting older entries.");
    }
  }
  const dispatch = externalDispatch ?? internalDispatch;

  function setDispatch(s: DispatchState) {
    setInternalDispatch(s);
    onDispatch?.(s);
    if (s.status === "sent" || s.status === "failed") {
      const linkedinUrl = data.prospect.linkedin_url;
      const email = (
        data.flat_excel_export?.Prospect_Email ?? data.prospect.email ?? ""
      ).trim();
      const entry = findEntryByIdentifiers(linkedinUrl, email);
      if (entry) {
        const now = new Date().toISOString();
        updateEnrollmentStatus(
          entry.id,
          s.status === "sent" ? "enrolled" : "failed",
          {
            attempted_at: now,
            completed_at: s.status === "sent" ? now : undefined,
          }
        );
      }
    }
  }

  const {
    prospect,
    product_routing,
    personalization,
    delivery_mode,
    channel_tier,
    deliverables,
    reply_handling,
    account_thread_recommendations,
    flat_excel_export,
    data_freshness_warning,
  } = data;

  const emails = [
    { label: "Email 1 — Intro", email: deliverables.email_1_intro },
    { label: "Email 2 — Educational", email: deliverables.email_2_educational },
    { label: "Email 3 — Priority Ask", email: deliverables.email_3_priority },
    { label: "Email 4 — Webinar / Nurture", email: deliverables.email_4_webinar },
    { label: "Email — Referral Ask", email: deliverables.email_1_referral_ask },
  ].filter((e) => e.email != null) as { label: string; email: NonNullable<typeof deliverables.email_1_intro> }[];

  const hasLinkedIn =
    deliverables.linkedin_connection_note ||
    deliverables.linkedin_thanks_for_accepting ||
    deliverables.linkedin_followup;

  const hasVoiceOrCall =
    deliverables.linkedin_voice_note_script ||
    deliverables.whatsapp ||
    deliverables.call_script;

  const hasReplyHandling =
    reply_handling && Object.values(reply_handling).some((v) => v);

  return (
    <div className="space-y-6">
      {/* Header card */}
      <Card className="border-zinc-200">
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-start gap-4 justify-between">
            <div>
              <h2 className="text-xl font-semibold text-zinc-900">{prospect?.name ?? "Unknown"}</h2>
              <p className="text-sm text-zinc-600 mt-0.5">
                {prospect?.title ?? ""}
                {prospect?.title && prospect?.company ? " · " : ""}
                {prospect?.company ?? ""}
              </p>
              {prospect.linkedin_url && (
                <a
                  href={prospect.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-600 hover:underline mt-1 inline-block"
                >
                  View LinkedIn profile
                </a>
              )}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <ProductBadge product={product_routing?.primary_product} />
              <TierBadge tier={channel_tier} />
              {product_routing?.secondary_product_opportunity && (
                <Badge variant="outline" className="text-xs">
                  Also:{" "}
                  {PRODUCT_DISPLAY_NAMES[product_routing.secondary_product_opportunity] ?? product_routing.secondary_product_opportunity}
                </Badge>
              )}
            </div>
          </div>

          <Separator className="my-4" />

          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <span className="text-zinc-400 text-xs uppercase tracking-wider">Mode</span>
              <p className="text-zinc-900 font-medium mt-0.5">
                {delivery_mode?.replace(/_/g, " ")}
              </p>
            </div>
            {personalization?.confidence && (
              <div>
                <span className="text-zinc-400 text-xs uppercase tracking-wider">Confidence</span>
                <p className="text-zinc-900 font-medium mt-0.5 capitalize">
                  {personalization.confidence}
                </p>
              </div>
            )}
            {personalization?.hook_summary && (
              <div className="flex-1">
                <span className="text-zinc-400 text-xs uppercase tracking-wider">Hook</span>
                <p className="text-zinc-700 mt-0.5 text-sm">{personalization.hook_summary}</p>
              </div>
            )}
          </div>

          {data_freshness_warning && (
            <div className="mt-4 rounded-md bg-amber-50 border border-amber-200 px-3 py-2">
              <p className="text-xs text-amber-700">
                ⚠ Data freshness warning — LinkedIn data may be outdated. Verify before sending.
              </p>
            </div>
          )}

          <HubspotDispatchSection data={data} dispatch={dispatch} setDispatch={setDispatch} />
        </CardContent>
      </Card>

      {/* Deliverables tabs */}
      <Tabs defaultValue="emails">
        <TabsList className="w-full justify-start flex-wrap h-auto gap-1">
          {emails.length > 0 && <TabsTrigger value="emails">Emails ({emails.length})</TabsTrigger>}
          {hasLinkedIn && <TabsTrigger value="linkedin">LinkedIn</TabsTrigger>}
          {hasVoiceOrCall && <TabsTrigger value="voice">Voice / WhatsApp / Call</TabsTrigger>}
          {hasReplyHandling && <TabsTrigger value="reply">Reply Handling</TabsTrigger>}
          {account_thread_recommendations?.length ? (
            <TabsTrigger value="threads">Account Threads</TabsTrigger>
          ) : null}
          <TabsTrigger value="json">Raw JSON</TabsTrigger>
        </TabsList>

        {emails.length > 0 && (
          <TabsContent value="emails" className="space-y-4 mt-4">
            {emails.map((e) => (
              <EmailCard key={e.label} label={e.label} email={e.email} />
            ))}
          </TabsContent>
        )}

        {hasLinkedIn && (
          <TabsContent value="linkedin" className="space-y-4 mt-4">
            {deliverables.linkedin_connection_note && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Connection Note</CardTitle>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs ${
                          deliverables.linkedin_connection_note.char_count > 280
                            ? "text-red-600 font-semibold"
                            : "text-zinc-400"
                        }`}
                      >
                        {deliverables.linkedin_connection_note.char_count} / 280 chars
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyText(deliverables.linkedin_connection_note!.body)}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                    {deliverables.linkedin_connection_note.body}
                  </pre>
                </CardContent>
              </Card>
            )}

            {deliverables.linkedin_thanks_for_accepting && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Thanks for Accepting</CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyText(deliverables.linkedin_thanks_for_accepting!.body)}
                    >
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                    {deliverables.linkedin_thanks_for_accepting.body}
                  </pre>
                </CardContent>
              </Card>
            )}

            {deliverables.linkedin_followup && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">LinkedIn Follow-Up</CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyText(deliverables.linkedin_followup!.body)}
                    >
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                    {deliverables.linkedin_followup.body}
                  </pre>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        {hasVoiceOrCall && (
          <TabsContent value="voice" className="space-y-4 mt-4">
            {deliverables.linkedin_voice_note_script && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">Voice Note Script</CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyText(deliverables.linkedin_voice_note_script!.body)}
                    >
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                    {deliverables.linkedin_voice_note_script.body}
                  </pre>
                </CardContent>
              </Card>
            )}

            {deliverables.whatsapp && (
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm">WhatsApp Message</CardTitle>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyText(deliverables.whatsapp!.body)}
                    >
                      Copy
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                    {deliverables.whatsapp.body}
                  </pre>
                </CardContent>
              </Card>
            )}

            {deliverables.call_script && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Call Script</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(
                    [
                      { key: "opening", label: "Opening" },
                      { key: "pitch", label: "Pitch" },
                      { key: "ask", label: "Ask" },
                      { key: "voicemail", label: "Voicemail" },
                      { key: "objection_send_info", label: "Objection: Send info first" },
                      { key: "objection_existing_solution", label: "Objection: Already have a solution" },
                    ] as const
                  ).map(({ key, label }) => {
                    const text = deliverables.call_script![key];
                    if (!text) return null;
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                            {label}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 text-xs"
                            onClick={() => copyText(text)}
                          >
                            Copy
                          </Button>
                        </div>
                        <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                          {text}
                        </pre>
                        <Separator />
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        {hasReplyHandling && (
          <TabsContent value="reply" className="space-y-4 mt-4">
            {(
              [
                { key: "wrong_person", label: "Wrong person" },
                { key: "have_existing_solution", label: "Already have a solution" },
                { key: "send_reference", label: "Send me a reference first" },
                { key: "not_now", label: "Not now / No budget" },
                { key: "price_question", label: "How much does it cost?" },
              ] as const
            ).map(({ key, label }) => {
              const text = reply_handling![key];
              if (!text) return null;
              return (
                <Card key={key}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm">{label}</CardTitle>
                      <Button variant="outline" size="sm" onClick={() => copyText(text)}>
                        Copy
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <pre className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed">
                      {text}
                    </pre>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>
        )}

        {account_thread_recommendations?.length ? (
          <TabsContent value="threads" className="space-y-4 mt-4">
            <p className="text-sm text-zinc-500">
              Adjacent personas at {prospect?.company ?? "this company"} worth threading into your outreach.
            </p>
            {account_thread_recommendations.map((rec, i) => (
              <Card key={i}>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium text-zinc-900 text-sm">{rec.role_pattern}</p>
                      <Badge
                        variant="outline"
                        className={`mt-1 text-xs ${
                          rec.priority === "high"
                            ? "border-amber-400 text-amber-700"
                            : "border-slate-300 text-slate-600"
                        }`}
                      >
                        {rec.priority} priority
                      </Badge>
                    </div>
                    <a
                      href={`https://www.linkedin.com/sales/search/people?keywords=${encodeURIComponent(
                        rec.linkedin_search_query
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Button variant="outline" size="sm">
                        Open Sales Navigator →
                      </Button>
                    </a>
                  </div>
                  <p className="text-xs text-zinc-400 mt-2">
                    Search: {rec.linkedin_search_query}
                  </p>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        ) : null}

        <TabsContent value="json" className="mt-4">
          <Card>
            <CardContent className="pt-4">
              <ScrollArea className="h-[500px]">
                <pre className="text-xs text-zinc-600 font-[family-name:var(--font-jetbrains-mono)] whitespace-pre-wrap">
                  {JSON.stringify(data, null, 2)}
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Sticky footer */}
      <div className="sticky bottom-0 bg-white border-t border-zinc-200 -mx-4 px-4 py-3 flex items-center gap-3">
        <ExcelExportButton
          data={flat_excel_export ?? ({} as import("@/types/outreach").FlatExcelExport)}
          prospectName={prospect?.name ?? "Unknown"}
        />
        {isAutoSaved || saved ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-green-700 font-medium px-2">
            ✓ Saved to library
          </span>
        ) : (
          <Button
            variant="outline"
            onClick={handleSaveToLibrary}
            title="Save this prospect to the Prospect Library"
          >
            Save to Library
          </Button>
        )}
        <Link href="/library">
          <Button variant="ghost" size="sm">
            View Library
          </Button>
        </Link>
        <Link href="/manual">
          <Button variant="ghost" size="sm">
            ← New prospect
          </Button>
        </Link>
      </div>
    </div>
  );
}

function BatchResultsView({ result }: { result: BatchOutput }) {
  const [batchDispatch, setBatchDispatch] = useState<DispatchState[]>(() =>
    result.batch.map(() => ({ status: "idle" as const }))
  );
  const [sendAllProgress, setSendAllProgress] = useState<{
    current: number;
    total: number;
    done: boolean;
  } | null>(null);

  const sendableProspects = result.batch.filter((p) => p.delivery_mode === "full_sequence");
  const allSendableHaveEmails = sendableProspects.every(
    (p) => ((p.flat_excel_export?.Prospect_Email ?? p.prospect?.email) ?? "").trim() !== ""
  );
  const isSendingAll = !!sendAllProgress && !sendAllProgress.done;

  const sentCount = batchDispatch.filter((d) => d.status === "sent").length;
  const failedCount = batchDispatch.filter((d) => d.status === "failed").length;

  async function handleSendAll() {
    const total = result.batch.length;
    setSendAllProgress({ current: 0, total, done: false });

    for (let i = 0; i < result.batch.length; i++) {
      const prospect = result.batch[i];
      const email = (
        prospect.flat_excel_export?.Prospect_Email ??
        prospect.prospect?.email ??
        ""
      ).trim();

      if (prospect.delivery_mode !== "full_sequence" || !email) continue;

      const current = batchDispatch[i];
      if (current.status === "sent" || current.status === "sending") continue;

      setSendAllProgress({ current: i + 1, total, done: false });
      setBatchDispatch((prev) => {
        const next = [...prev];
        next[i] = { status: "sending" };
        return next;
      });

      try {
        const result2 = await dispatchProspect(prospect, email);
        if (result2.ok) {
          setBatchDispatch((prev) => {
            const next = [...prev];
            next[i] = { status: "sent", contactId: result2.contactId, sequenceUrl: result2.sequenceUrl };
            return next;
          });
        } else {
          setBatchDispatch((prev) => {
            const next = [...prev];
            next[i] = { status: "failed", step: result2.step, error: result2.error };
            return next;
          });
        }
      } catch (e) {
        setBatchDispatch((prev) => {
          const next = [...prev];
          next[i] = { status: "failed", step: "network", error: e instanceof Error ? e.message : "Network error" };
          return next;
        });
      }

      if (i < result.batch.length - 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, 500));
      }
    }

    setSendAllProgress((prev) => (prev ? { ...prev, done: true } : null));
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 w-full space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Batch Results</h1>
          <p className="text-sm text-zinc-500 mt-1">
            {result.batch_summary.total_prospects} prospects processed
          </p>
        </div>

        {sendableProspects.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {sendAllProgress?.done && (
              <span className="text-sm text-zinc-600">
                {sentCount} sent · {failedCount} failed ·{" "}
                {sendableProspects.length - sentCount - failedCount} skipped
              </span>
            )}
            {isSendingAll && (
              <span className="text-sm text-zinc-500">
                Sending {sendAllProgress.current} of {sendAllProgress.total}…
              </span>
            )}
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white"
              disabled={!allSendableHaveEmails || isSendingAll}
              title={
                !allSendableHaveEmails
                  ? "Some prospects are missing an email address. Add emails to enable Send All."
                  : undefined
              }
              onClick={handleSendAll}
            >
              Send All to HubSpot
            </Button>
          </div>
        )}
      </div>

      {/* Batch summary card */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            {(
              [
                ["Total", result.batch_summary.total_prospects],
                ["Tier 1", result.batch_summary.tier_1_count],
                ["Tier 2", result.batch_summary.tier_2_count],
                ["Tier 3", result.batch_summary.tier_3_count],
                ["Skipped", result.batch_summary.skip_count],
                ["NexusAccess", result.batch_summary.accesshub_count ?? "—"],
                ["TradeLane Pro", result.batch_summary.sap_gts_count ?? "—"],
              ] as [string, number | string][]
            ).map(([label, value]) => (
              <div key={label}>
                <p className="text-zinc-400 text-xs uppercase tracking-wider">{label}</p>
                <p className="text-2xl font-semibold text-zinc-900 mt-0.5">{value}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Per-prospect cards */}
      {result.batch.map((prospect, i) => (
        <div key={i} className="border border-zinc-200 rounded-lg p-4">
          <h3 className="font-semibold text-zinc-900 mb-4">
            {i + 1}. {prospect.prospect.name} · {prospect.prospect.company}
          </h3>
          <SingleProspectView
            data={prospect}
            externalDispatch={batchDispatch[i]}
            onDispatch={(s) =>
              setBatchDispatch((prev) => {
                const next = [...prev];
                next[i] = s;
                return next;
              })
            }
          />
        </div>
      ))}
    </div>
  );
}

function formatDupDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

export default function ResultsPage() {
  const { currentResult, loadSettings } = useAppStore();
  const params = useParams();
  const id = (params?.id as string) ?? "current";

  // DIAGNOSTIC — remove after confirming auto-save works
  console.log("[AUTOSAVE-RENDER] ResultsPage render", {
    id,
    hasCurrentResult: !!currentResult,
    currentResultKeys: currentResult ? Object.keys(currentResult).slice(0, 5) : [],
  });

  const [libraryResult, setLibraryResult] = useState<SingleProspectOutput | null>(null);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [autoSaved, setAutoSaved] = useState(false);
  const [dupEntry, setDupEntry] = useState<LibraryEntry | null>(null);
  const [pendingSave, setPendingSave] = useState<SingleProspectOutput | null>(null);
  const autoSaveAttempted = useRef(false);
  const autoSavedIdRef = useRef<string | null>(null);

  useEffect(() => {
    loadSettings();
    if (id !== "current") {
      const entry = getFromLibrary(id);
      setLibraryResult(entry?.result ?? null);
    }
    setLibraryLoaded(true);
  }, [id, loadSettings]);

  const result = id === "current" ? currentResult : libraryResult;

  // Auto-save all prospects from the current generation on first load.
  // Both Manual Entry and Import produce BatchOutput even for single prospects.
  // Flow: save each prospect → toast → dup check for single-prospect batches.
  useEffect(() => {
    console.log("[AUTOSAVE] Effect fired", {
      id,
      hasResult: !!result,
      isBatch: result ? isBatchOutput(result) : "n/a",
      autoSaveAttempted: autoSaveAttempted.current,
      timestamp: new Date().toISOString(),
    });

    if (id !== "current") {
      console.log("[AUTOSAVE] SKIP: id is not 'current', got:", id);
      return;
    }

    if (!result) {
      console.log("[AUTOSAVE] SKIP: result is null/undefined");
      return;
    }

    // Strict Mode remount: ref already true — restore UI state without re-saving
    if (autoSaveAttempted.current) {
      console.log("[AUTOSAVE] SKIP: already attempted (Strict Mode double-fire) — restoring UI state");
      if (autoSavedIdRef.current) setAutoSaved(true);
      return;
    }

    // Build flat list of prospects to save — both batch AND single treated uniformly
    const prospects: SingleProspectOutput[] = isBatchOutput(result)
      ? result.batch.filter(
          (p) => p.deliverables && Object.values(p.deliverables).some((v) => v != null)
        )
      : result.deliverables && Object.values(result.deliverables).some((v) => v != null)
      ? [result]
      : [];

    console.log("[AUTOSAVE] Prospects with deliverables to save:", prospects.length);

    if (prospects.length === 0) {
      console.log("[AUTOSAVE] SKIP: no prospects with deliverables");
      return;
    }

    autoSaveAttempted.current = true;

    let savedCount = 0;
    let failedCount = 0;
    let firstSavedId: string | null = null;

    for (const prospect of prospects) {
      const { status, id: savedId } = saveToLibrary(prospect);
      console.log("[AUTOSAVE] saveToLibrary returned", {
        name: prospect.prospect.name,
        status,
        savedId,
      });
      if (status === "ok") {
        if (!firstSavedId) firstSavedId = savedId;
        savedCount++;
      } else {
        console.error("[AUTOSAVE] FAILED to save:", prospect.prospect.name, "status:", status);
        failedCount++;
      }
    }

    if (savedCount > 0) {
      autoSavedIdRef.current = firstSavedId;
      setAutoSaved(true);
      const msg =
        savedCount === 1
          ? "Saved to library"
          : `${savedCount} prospects saved to library${failedCount > 0 ? ` (${failedCount} failed)` : ""}`;
      toast.success(msg, { duration: 2000 });
      console.log("[AUTOSAVE] SUCCESS — saved", savedCount, "prospects, firstSavedId:", firstSavedId);
      if (getStoragePercent() >= WARN_STORAGE_THRESHOLD) {
        toast.warning("Library approaching storage limit. Consider deleting older entries.");
      }
    } else {
      autoSaveAttempted.current = false; // allow retry
      console.error("[AUTOSAVE] ALL saves failed");
      toast.error("Could not save to library — storage may be full. Delete older entries to make room.");
    }

    // Dup check only for single-prospect saves (avoid N modals for batch)
    if (prospects.length === 1 && firstSavedId) {
      const singleProspect = prospects[0];
      const savedId = firstSavedId;
      setTimeout(() => {
        console.log("[AUTOSAVE] Running dup check for savedId:", savedId);
        const dup = findDuplicate(singleProspect, savedId);
        if (dup) {
          console.log("[AUTOSAVE] Duplicate found:", dup.id);
          setDupEntry(dup);
          setPendingSave(singleProspect);
        } else {
          console.log("[AUTOSAVE] No duplicate found");
        }
      }, 100);
    }
  }, [id, result]);

  function handleDupViewExisting() {
    if (!dupEntry) return;
    // Rollback the auto-save — user prefers the existing entry
    if (autoSavedIdRef.current) {
      removeFromLibrary(autoSavedIdRef.current);
      autoSavedIdRef.current = null;
      setAutoSaved(false);
    }
    window.open(`/results/${dupEntry.id}`, "_blank");
    setDupEntry(null);
    setPendingSave(null);
  }

  function handleDupOverwrite() {
    if (!dupEntry || !pendingSave) return;
    // Update the old duplicate entry in-place; remove the newly auto-saved entry
    const status = overwriteInLibrary(dupEntry.id, pendingSave);
    if (autoSavedIdRef.current) {
      removeFromLibrary(autoSavedIdRef.current);
      autoSavedIdRef.current = null;
    }
    if (status === "ok") {
      setAutoSaved(true);
      toast.success("Library entry updated.");
    } else {
      setAutoSaved(false);
      toast.error("Could not update library — storage full.");
    }
    setDupEntry(null);
    setPendingSave(null);
  }

  function handleDupKeepBoth() {
    // Auto-saved entry is already in the library — just close the modal
    setAutoSaved(true);
    toast.success("Saved as new entry. Both entries kept.", { duration: 2000 });
    setDupEntry(null);
    setPendingSave(null);
  }

  if (!libraryLoaded) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-zinc-400 text-sm">Loading…</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-semibold text-zinc-900">
          {id === "current" ? "No result yet" : "Prospect not found"}
        </h2>
        <p className="text-zinc-500 mt-2">
          {id === "current" ? (
            <>
              Go to{" "}
              <Link href="/manual" className="text-blue-600 hover:underline">
                Manual Entry
              </Link>{" "}
              and generate an outreach package first.
            </>
          ) : (
            <>
              This entry may have been deleted from the library.{" "}
              <Link href="/library" className="text-blue-600 hover:underline">
                Back to Prospect Library
              </Link>
            </>
          )}
        </p>
      </div>
    );
  }

  if (isBatchOutput(result)) {
    return <BatchResultsView result={result} />;
  }

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 py-8 w-full">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-zinc-900">Outreach Package</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Review, copy, and download your generated outreach below.
          </p>
        </div>
        <SingleProspectView data={result} isAutoSaved={autoSaved} />
      </div>

      {/* Duplicate detection modal */}
      <Dialog open={!!dupEntry} onOpenChange={() => {}}>
        <DialogContent showCloseButton={false} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Prospect already in library</DialogTitle>
            <DialogDescription>
              <strong>{dupEntry?.result.prospect.name}</strong> was last saved on{" "}
              {dupEntry ? formatDupDate(dupEntry.savedAt) : ""} for{" "}
              {dupEntry?.result.product_routing?.primary_product ?? "unknown product"}.
              What would you like to do?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2 border-none bg-transparent -mx-0 -mb-0 p-0 mt-2">
            <Button variant="outline" size="sm" onClick={handleDupViewExisting}>
              View existing ↗
            </Button>
            <Button variant="outline" size="sm" onClick={handleDupOverwrite}>
              Overwrite existing
            </Button>
            <Button
              size="sm"
              className="bg-orange-500 hover:bg-orange-600 text-white"
              onClick={handleDupKeepBoth}
            >
              Keep both
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
