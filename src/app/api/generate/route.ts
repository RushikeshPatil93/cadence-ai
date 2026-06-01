import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import Ajv from "ajv";

export const maxDuration = 300;
import { SYSTEM_PROMPT } from "@/lib/anthropic";
import { aiCoreConfigured } from "@/lib/aicore-credentials";
import { createAiCoreClient } from "@/lib/aicore-client";
import { GENERATE_OUTREACH_TOOL } from "@/lib/tool-schema";
import type { GenerateRequest, OutreachOutput } from "@/types/outreach";

// AJV instance — compiled once
const ajv = new Ajv({ strict: false, allErrors: true });
const validate = ajv.compile(GENERATE_OUTREACH_TOOL.input_schema);

// Cost log path (§1.6.9) — only written on self-hosted Node
const LOG_DIR = path.join(process.cwd(), "logs");
const LOG_FILE = path.join(LOG_DIR, "usage.jsonl");

function writeUsageLog(entry: Record<string, unknown>) {
  try {
    if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n", "utf-8");
  } catch {
    // Swallow — serverless envs have read-only filesystems
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as GenerateRequest;
  const { mode, user_message_text, images, is_voice_input, is_voice_confirmed, prior_user_message, prior_assistant_response, prospect_email, prospect_emails } = body;

  if (!aiCoreConfigured()) {
    return NextResponse.json(
      { error: "AI Core credentials not configured. Go to Settings to verify, then add AICORE_* variables to .env.local and restart." },
      { status: 401 }
    );
  }

  try {
    const model = process.env.DEFAULT_MODEL ?? "anthropic--claude-4.5-sonnet";
    const maxTokens = mode === "batch" ? 16000 : parseInt(process.env.MAX_TOKENS ?? "8000", 10);

    // Build content blocks for the user turn (§1.6.6)
    const userContent: unknown[] = [];
    if (images?.length) {
      for (const img of images) {
        userContent.push({
          type: "image",
          source: { type: "base64", media_type: img.media_type, data: img.data_base64 },
        });
      }
    }
    userContent.push({ type: "text", text: user_message_text });

    // Build messages array — voice second turn includes conversation history (§1.6.5)
    const messages: unknown[] = is_voice_confirmed && prior_user_message && prior_assistant_response
      ? [
          { role: "user", content: prior_user_message },
          { role: "assistant", content: prior_assistant_response },
          { role: "user", content: "Confirmed. Generate the full outreach package now." },
        ]
      : [{ role: "user", content: userContent }];

    const client = await createAiCoreClient();

    // NOTE: SAP AI Core's Bedrock-backed Anthropic proxy currently strips
    // cache_control from the response. cache_creation_input_tokens and
    // cache_read_input_tokens always return 0. We keep the cache_control
    // parameter in case SAP adds support later; for now it's a no-op.
    // Cost per call is full token price (~$0.50–1.00) instead of cached (~$0.08).

    // Call with prompt caching (§1.6.3) and forced tool-use (§1.6.4)
    const response = await client.messages.create({
      model,
      max_tokens: maxTokens,
      temperature: 0.7,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [GENERATE_OUTREACH_TOOL],
      tool_choice: { type: "tool", name: "generate_outreach" },
      messages: messages as Parameters<typeof client.messages.create>[0]["messages"],
    });

    // Extract tool-use block (§1.6.4)
    const toolBlock = response.content.find(
      (b): b is Extract<typeof b, { type: "tool_use" }> => b.type === "tool_use"
    );
    if (!toolBlock || toolBlock.name !== "generate_outreach") {
      throw new Error("Model did not call required tool — this should not happen with forced tool_choice.");
    }

    const result = toolBlock.input as OutreachOutput;

    // ====== BATCH DIAGNOSTIC v2 — remove after confirming shape ======
    if (mode === 'batch') {
      console.log("\n====== BATCH DIAGNOSTIC v2 ======");

      // ----- REQUEST: what we sent to Claude -----
      console.log("--- Request ---");
      try {
        console.log("Messages count:", Array.isArray(messages) ? messages.length : "not an array");
        if (Array.isArray(messages)) {
          messages.forEach((m, i) => {
            const msg = m as Record<string, unknown>;
            console.log(`Message[${i}].role:`, msg?.role);
            if (typeof msg?.content === 'string') {
              console.log(`Message[${i}].content (first 1200 chars):`);
              console.log((msg.content as string).slice(0, 1200));
            } else if (Array.isArray(msg?.content)) {
              (msg.content as Record<string, unknown>[]).forEach((c, j) => {
                console.log(`Message[${i}].content[${j}].type:`, c?.type);
                if (c?.type === 'text') {
                  console.log(`Message[${i}].content[${j}].text (first 1200 chars):`);
                  console.log((c.text as string | undefined)?.slice(0, 1200));
                } else if (c?.type === 'image') {
                  console.log(`Message[${i}].content[${j}] is an image (skipping content)`);
                }
              });
            }
          });
        }
      } catch (e) {
        console.log("Request inspection error:", e instanceof Error ? e.message : String(e));
      }

      // ----- RESPONSE: what Claude returned -----
      console.log("--- Response ---");
      try {
        const r = response as unknown as Record<string, unknown>;
        console.log("Response stop_reason:", r?.stop_reason);
        console.log("Response stop_sequence:", r?.stop_sequence);
        console.log("Response model:", r?.model);
        console.log("Response usage:", JSON.stringify(r?.usage));
        const contentArr = r?.content as unknown[] | undefined;
        console.log("Response content array length:", Array.isArray(contentArr) ? contentArr.length : "not an array");
        if (Array.isArray(contentArr)) {
          contentArr.forEach((block, i) => {
            const b = block as Record<string, unknown>;
            console.log(`\nBlock[${i}].type:`, b?.type);
            if (b?.type === 'text') {
              const txt = b.text as string | undefined;
              console.log(`Block[${i}].text length:`, txt?.length);
              console.log(`Block[${i}].text (first 2000 chars):`);
              console.log(txt?.slice(0, 2000));
            } else if (b?.type === 'tool_use') {
              console.log(`Block[${i}].name:`, b.name);
              console.log(`Block[${i}].id:`, b.id);
              console.log(`Block[${i}].input keys:`, Object.keys((b.input as Record<string, unknown>) || {}));
              console.log(`Block[${i}].input (first 2000 chars):`);
              console.log(JSON.stringify(b.input, null, 2).slice(0, 2000));
            } else {
              console.log(`Block[${i}] full (first 500 chars):`, JSON.stringify(block).slice(0, 500));
            }
          });
        }
      } catch (e) {
        console.log("Response inspection error:", e instanceof Error ? e.message : String(e));
      }

      console.log("====== END BATCH DIAGNOSTIC v2 ======\n");
    }
    // ====== END BATCH DIAGNOSTIC v2 ======

    // Validate against schema (catch drift loudly)
    if (mode === "batch") {
      const batchRaw = result as unknown as Record<string, unknown>;
      const batchArr = batchRaw.batch;
      if (!Array.isArray(batchArr) || batchArr.length === 0) {
        throw new Error(
          `Batch mode expected output.batch[] but got ${Array.isArray(batchArr) ? "empty array" : typeof batchArr}`
        );
      }
      for (let i = 0; i < batchArr.length; i++) {
        const item = batchArr[i] as Record<string, unknown>;
        for (const field of ["delivery_mode", "channel_tier", "deliverables"] as const) {
          if (item[field] == null) {
            throw new Error(`Batch item[${i}] is missing required field "${field}"`);
          }
        }
      }
      if (batchRaw.batch_summary) console.log("[batch-validation] batch_summary present");
      console.log("[batch-validation] passed for", batchArr.length, "prospects");
    } else {
      if (!validate(result)) {
        console.error("Schema validation failed:", validate.errors);
        return NextResponse.json(
          {
            error: "Model output failed schema validation. Check server logs for details.",
            validationErrors: validate.errors,
          },
          { status: 422 }
        );
      }
    }

    // Backfill wrapper fields the model may omit
    const raw = result as unknown as Record<string, unknown>;
    if (mode === "batch") {
      if (!raw.input_mode_detected) raw.input_mode_detected = "excel_batch";
    } else {
      if (!raw.input_mode_detected) {
        const modeMap: Record<string, string> = {
          manual: "manual_paste",
          screenshot: "linkedin_screenshot",
        };
        raw.input_mode_detected = modeMap[mode] ?? "manual_paste";
      }
      if (!raw.prospect) {
        const ef = raw.extracted_fields as Record<string, unknown> | undefined;
        const fullName = (ef?.name as string) ?? "Unknown";
        raw.prospect = {
          name: fullName,
          first_name: fullName.split(" ")[0],
          company: (ef?.company as string) ?? "",
          title: (ef?.job_designation as string) ?? "",
          tenure_category: "UNKNOWN",
        };
      }
      if (!raw.flat_excel_export) {
        const p = raw.prospect as Record<string, unknown>;
        raw.flat_excel_export = {
          Prospect_Name: (p?.name as string) ?? "Unknown",
          Prospect_Company: (p?.company as string) ?? "",
          Prospect_Title: (p?.title as string) ?? "",
        };
      }
    }

    // Backfill prospect email into flat_excel_export (user-supplied, not generated by Claude)
    if (mode === "batch" && prospect_emails?.length) {
      const batchArr = raw.batch as Record<string, unknown>[] | undefined;
      batchArr?.forEach((item, i) => {
        const email = prospect_emails[i];
        if (email) {
          const fe = item.flat_excel_export as Record<string, unknown> | undefined;
          if (fe) fe.Prospect_Email = email;
        }
      });
    } else if (prospect_email) {
      const fe = raw.flat_excel_export as Record<string, unknown> | undefined;
      if (fe) fe.Prospect_Email = prospect_email;
    }

    // Cost tracking — self-hosted Node only (§1.6.9)
    const usage = response.usage as unknown as Record<string, unknown>;
    writeUsageLog({
      ts: new Date().toISOString(),
      model: response.model,
      input_tokens: usage.input_tokens,
      cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: usage.cache_read_input_tokens ?? 0,
      output_tokens: usage.output_tokens,
      mode,
      is_voice: is_voice_input,
    });

    // Pass usage back to the client for the cost estimate display
    return NextResponse.json({ result, usage });
  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };

    if (error.status === 401) {
      return NextResponse.json(
        { error: "AI Core authentication failed. Check your AICORE_* credentials in .env.local." },
        { status: 401 }
      );
    }
    if (error.status === 429) {
      return NextResponse.json(
        { error: "Rate limited by AI Core. Wait 30 seconds and try again." },
        { status: 429 }
      );
    }
    if (error.status && error.status >= 500) {
      return NextResponse.json(
        { error: "AI Core server error. Retry in a moment." },
        { status: 502 }
      );
    }

    console.error("/api/generate error:", err);
    return NextResponse.json(
      { error: error.message ?? "Unexpected error. Check server console." },
      { status: 500 }
    );
  } finally {
    // no-op — in-flight guard removed; client overlay prevents double-submit
  }
}
