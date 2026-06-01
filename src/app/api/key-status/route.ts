import { NextResponse } from "next/server";
import { aiCoreConfigured } from "@/lib/aicore-credentials";

// Returns whether all AICORE_* vars are set — boolean only, credentials never cross the wire
export async function GET() {
  const configured = aiCoreConfigured();
  return NextResponse.json({ configured, masked: configured ? "SAP AI Core credentials set" : null });
}
