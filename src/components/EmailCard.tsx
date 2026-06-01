"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { EmailDeliverable } from "@/types/outreach";
import { renderEmailBodyForDisplay } from "@/lib/email-formatter";

// Banned phrases from §3.10 (spot-check only — full list lives in the system prompt)
const BANNED_PATTERNS = [
  /\bi hope this email finds you well\b/i,
  /\bi wanted to reach out\b/i,
  /\btouch base\b/i,
  /\bsynergy\b/i,
  /\bseamlessly\b/i,
  /\bexcited to\b/i,
  /\bpassionate about\b/i,
  /\bgame.?changer\b/i,
  /\binnovative solution\b/i,
];

function getBannedWarnings(body: string): string[] {
  return BANNED_PATTERNS.filter((p) => p.test(body)).map((p) =>
    p.source.replace(/\\b|\\i|\\/g, "").replace(/\(|\)/g, "")
  );
}

interface EmailCardProps {
  label: string;
  email: EmailDeliverable;
}

export function EmailCard({ label, email }: EmailCardProps) {
  const [copied, setCopied] = useState(false);
  const warnings = getBannedWarnings(email.body);
  const wordCount = email.body.split(/\s+/).filter(Boolean).length;
  const emailIndex = parseInt(label.match(/\d+/)?.[0] ?? "1", 10);

  function copyEmail() {
    const text = `Subject: ${email.subject}\n\n${email.body}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  async function previewEmail() {
    const res = await fetch("/api/preview-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: email.subject, body: email.body, emailIndex }),
    });
    const html = await res.text();
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  }

  return (
    <Card className="border-zinc-200">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                {label}
              </span>
              {email.cta_commitment_level && (
                <Badge variant="outline" className="text-xs">
                  {email.cta_commitment_level}
                </Badge>
              )}
              <span className="text-xs text-zinc-400">{wordCount}w</span>
            </div>
            <p className="font-medium text-zinc-900 text-sm leading-snug">{email.subject}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={previewEmail}>
              Preview
            </Button>
            <Button variant="outline" size="sm" onClick={copyEmail}>
              {copied ? "✓ Copied" : "Copy"}
            </Button>
          </div>
        </div>
        {email.hook_used && (
          <p className="text-xs text-zinc-400">
            Hook: <span className="text-zinc-600">{email.hook_used}</span>
          </p>
        )}
      </CardHeader>
      <CardContent>
        {warnings.length > 0 && (
          <div className="mb-3 rounded-md bg-amber-50 border border-amber-200 px-3 py-2">
            <p className="text-xs text-amber-700 font-medium">
              Banned phrase detected: {warnings.join(", ")}
            </p>
          </div>
        )}
        <div
          className="whitespace-pre-wrap text-sm text-zinc-700 font-sans leading-relaxed"
          dangerouslySetInnerHTML={{ __html: renderEmailBodyForDisplay(email.body) }}
        />
      </CardContent>
    </Card>
  );
}
