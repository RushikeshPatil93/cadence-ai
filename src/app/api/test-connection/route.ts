import { NextResponse } from "next/server";
import { aiCoreConfigured } from "@/lib/aicore-credentials";
import { createAiCoreClient } from "@/lib/aicore-client";

// Fires a minimal 5-token completion to verify AI Core credentials and the model are reachable
export async function POST() {
  if (!aiCoreConfigured()) {
    return NextResponse.json({
      ok: false,
      message:
        "AI Core credentials not configured — add all AICORE_* variables to .env.local and restart.",
      model: null,
    });
  }

  try {
    const model = process.env.DEFAULT_MODEL ?? "anthropic--claude-4.5-sonnet";
    const client = await createAiCoreClient();
    const response = await client.messages.create({
      model,
      max_tokens: 5,
      messages: [{ role: "user", content: "ping" }],
    });
    const usage = response.usage;
    return NextResponse.json({
      ok: true,
      message: `Connected via AI Core (model: ${response.model}, tokens: ${usage.input_tokens} in / ${usage.output_tokens} out)`,
      model: response.model,
    });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    return NextResponse.json({
      ok: false,
      message: `Connection failed: ${error.message ?? "Unknown error"}`,
      model: null,
    });
  }
}
