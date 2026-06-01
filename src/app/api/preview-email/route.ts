import { NextRequest, NextResponse } from "next/server";
import { convertEmailBodyToHtml, buildPreviewHtml } from "@/lib/email-formatter";

interface PreviewBody {
  subject: string;
  body: string;
  emailIndex: number;
}

export async function POST(req: NextRequest) {
  const { subject, body, emailIndex } = (await req.json()) as PreviewBody;

  if (!subject?.trim() || !body?.trim()) {
    return NextResponse.json({ error: "subject and body are required" }, { status: 400 });
  }

  const bodyHtml = convertEmailBodyToHtml(body);
  const html = buildPreviewHtml(subject, bodyHtml, emailIndex ?? 1);

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
