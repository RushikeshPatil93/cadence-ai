import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";

// Loaded once at module scope — not per request (§1.6.2)
// This caches across warm invocations; only re-reads on cold start.
const systemPromptPath = path.join(process.cwd(), "prompts", "system-prompt.md");
export const SYSTEM_PROMPT = fs.readFileSync(systemPromptPath, "utf-8");

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
});
