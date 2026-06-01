import { NextResponse } from "next/server";
import { testConnection } from "@/lib/hubspot-client";

export async function GET() {
  try {
    const result = await testConnection();
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
