/**
 * Validates SAP AI Core OAuth + forced tool-use before wiring up the main generate route.
 * Run: npm run test:aicore
 */
import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.join(__dirname, "..", ".env.local") });

// ── Credential shape inspector ────────────────────────────────────────────────
// Inspects structure only — never prints actual values.
function inspectVar(name: string): void {
  const val = process.env[name];
  if (!val) {
    console.log(`  ${name}: MISSING or empty`);
    return;
  }
  const firstCode = val.charCodeAt(0);
  const lastCode  = val.charCodeAt(val.length - 1);
  const firstDesc = firstCode === 32 ? "SPACE ← PROBLEM" :
                    firstCode === 34 ? 'QUOTE " ← PROBLEM' :
                    firstCode === 39 ? "APOSTROPHE ' ← PROBLEM" : "ok";
  const lastDesc  = lastCode  === 34 ? 'QUOTE " ← PROBLEM' :
                    lastCode  === 32 ? "SPACE ← PROBLEM" :
                    lastCode  === 10 ? "NEWLINE ← PROBLEM" :
                    lastCode  === 13 ? "CR ← PROBLEM" : "ok";
  console.log(`  ${name}:`);
  console.log(`    length     : ${val.length}`);
  console.log(`    first char : code ${firstCode} — ${firstDesc}`);
  console.log(`    last char  : code ${lastCode} — ${lastDesc}`);
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main(): Promise<void> {

  // [1/4] Credential shape check
  console.log("\n=== [1/4] Credential shape check ===");
  const credVars = [
    "AICORE_CLIENT_ID",
    "AICORE_CLIENT_SECRET",
    "AICORE_AUTH_URL",
    "AICORE_BASE_URL",
    "AICORE_RESOURCE_GROUP",
    "AICORE_DEPLOYMENT_ID",
  ];
  credVars.forEach(inspectVar);

  // Read and trim all values so leading/trailing whitespace from .env.local can't sneak through
  const authUrl      = (process.env.AICORE_AUTH_URL      ?? "").trim();
  const clientId     = (process.env.AICORE_CLIENT_ID     ?? "").trim();
  const clientSecret = (process.env.AICORE_CLIENT_SECRET ?? "").trim();
  const baseUrl      = (process.env.AICORE_BASE_URL      ?? "").trim();
  const resourceGroup= (process.env.AICORE_RESOURCE_GROUP ?? "default").trim();
  const deploymentId = (process.env.AICORE_DEPLOYMENT_ID ?? "").trim();
  const model        = (process.env.DEFAULT_MODEL        ?? "anthropic--claude-4.5-sonnet").trim();

  // [2/4] OAuth request shape
  const tokenEndpoint = `${authUrl}/oauth/token`;
  console.log("\n=== [2/4] OAuth request shape ===");
  console.log("  endpoint         :", tokenEndpoint);
  console.log("  method           : POST");
  console.log("  Content-Type     : application/x-www-form-urlencoded");
  console.log("  body fields      : grant_type, client_id, client_secret");
  console.log("  grant_type value : client_credentials");
  console.log("  client_id  len   :", clientId.length, "(after trim)");
  console.log("  client_secret len:", clientSecret.length, "(after trim)");
  console.log(
    "  secret last char :", clientSecret.charCodeAt(clientSecret.length - 1),
    clientSecret.endsWith('"')  ? " ← trailing quote PROBLEM" :
    clientSecret.endsWith("'") ? " ← trailing apostrophe PROBLEM" : " (ok)"
  );

  // [3/4] Make the OAuth call
  console.log("\n=== [3/4] Making OAuth request… ===");

  let token: string;
  try {
    const res = await fetch(tokenEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type:    "client_credentials",
        client_id:     clientId,
        client_secret: clientSecret,
      }).toString(),
    });

    console.log("  HTTP status:", res.status, res.statusText);
    const raw = await res.text();

    if (!res.ok) {
      console.log("  Error body (first 500 chars):", raw.slice(0, 500));
      console.error("\n❌  OAuth failed — fix credentials before proceeding.");
      process.exit(1);
    }

    const data = JSON.parse(raw) as { access_token: string; expires_in: number; token_type: string };
    console.log("  token_type   :", data.token_type);
    console.log("  expires_in   :", data.expires_in, "seconds");
    console.log("  access_token : [present, length", data.access_token.length, "]");
    token = data.access_token;

  } catch (err: unknown) {
    console.error("  Fetch error:", (err as Error).message);
    console.error("\n❌  Could not reach token endpoint. Check AICORE_AUTH_URL.");
    process.exit(1);
  }

  // [3.5/4] List deployments — find the right AICORE_DEPLOYMENT_ID
  console.log("\n=== [3.5/4] Listing AI Core deployments ===");
  const deploymentsEndpoint = `${baseUrl}/v2/lm/deployments`;
  console.log("  GET", deploymentsEndpoint);

  type Deployment = {
    id: string;
    status: string;
    configurationName?: string;
    details?: {
      resources?: {
        backend_details?: {
          model?: { name?: string; version?: string };
        };
      };
    };
  };
  type DeploymentsResponse = { count: number; resources: Deployment[] };

  let deploymentsList: Deployment[] = [];
  try {
    const dRes = await fetch(deploymentsEndpoint, {
      headers: {
        Authorization:       `Bearer ${token}`,
        "AI-Resource-Group": resourceGroup,
      },
    });
    console.log("  HTTP status:", dRes.status, dRes.statusText);
    const dRaw = await dRes.text();

    if (!dRes.ok) {
      console.log("  Error body:", dRaw.slice(0, 500));
      console.error("  ⚠  Could not list deployments — will still attempt [4/4] with current AICORE_DEPLOYMENT_ID.");
    } else {
      const dData = JSON.parse(dRaw) as DeploymentsResponse;
      console.log(`  Total deployments: ${dData.count ?? dData.resources?.length ?? "?"}`);
      console.log("");

      deploymentsList = dData.resources ?? [];
      let anthropicMatch = "";

      for (const d of deploymentsList) {
        const modelName =
          d.details?.resources?.backend_details?.model?.name ?? "(model path not found)";
        const modelVersion =
          d.details?.resources?.backend_details?.model?.version ?? "";
        const isTarget = modelName.includes("anthropic");
        const marker   = isTarget ? "  ★ " : "    ";

        console.log(`${marker}ID     : ${d.id}`);
        console.log(`      Status : ${d.status}`);
        console.log(`      Model  : ${modelName}${modelVersion ? ` @ ${modelVersion}` : ""}`);
        if (d.configurationName) {
          console.log(`      Config : ${d.configurationName}`);
        }
        // If model path wasn't found, dump raw details so the user can locate it manually
        if (modelName === "(model path not found)" && d.details) {
          console.log(`      Raw details: ${JSON.stringify(d.details)}`);
        }
        console.log("");

        if (isTarget && d.status === "RUNNING" && !anthropicMatch) {
          anthropicMatch = d.id;
        }
      }

      if (anthropicMatch) {
        console.log(`  ★  Recommended AICORE_DEPLOYMENT_ID = ${anthropicMatch}`);
        console.log("     (first RUNNING deployment whose model name contains 'anthropic')");
      } else if (deploymentsList.length > 0) {
        console.log("  ⚠  No RUNNING deployment with 'anthropic' in the model name was found.");
        console.log("     Check the list above and paste the correct ID into .env.local.");
      }
    }
  } catch (err: unknown) {
    console.error("  Fetch error:", (err as Error).message);
    console.error("  ⚠  Could not reach deployments endpoint.");
  }

  // Guard: skip [4/4] if deployment ID is still the placeholder
  const PLACEHOLDER = "your-deployment-id";
  if (deploymentId === PLACEHOLDER || deploymentId === "") {
    console.log("\n⛔  AICORE_DEPLOYMENT_ID is still the placeholder value.");
    console.log("    Copy the ★ ID from [3.5/4] above into .env.local, then re-run.");
    console.log("    (Skipping [4/4] — it would just 404.)");
    return;
  }

  // [3.75/4] Probe which subpath this deployment actually accepts
  const deploymentUrl = `${baseUrl}/v2/inference/deployments/${deploymentId}`;

  console.log("\n=== [3.75/4] Probing inference subpath ===");
  console.log("  Base deployment URL:", deploymentUrl);
  console.log("  Sending a minimal Anthropic-format POST to each candidate subpath…\n");

  const candidateSubpaths = [
    "messages",
    "invoke",
    "converse",
    "v1/messages",
    "anthropic/v1/messages",
    "chat/completions",
  ];

  // Minimal valid Anthropic Messages API body — enough to get a meaningful error back
  const probeBody = JSON.stringify({
    model,
    max_tokens: 5,
    messages: [{ role: "user", content: "hi" }],
  });

  let workingSubpath = "";

  for (const subpath of candidateSubpaths) {
    const probeUrl = `${deploymentUrl}/${subpath}`;
    let status = 0;
    let snippet = "";

    try {
      const pRes = await fetch(probeUrl, {
        method: "POST",
        headers: {
          Authorization:       `Bearer ${token}`,
          "AI-Resource-Group": resourceGroup,
          "Content-Type":      "application/json",
          "anthropic-version": "2023-06-01",
        },
        body: probeBody,
      });
      status  = pRes.status;
      snippet = (await pRes.text()).slice(0, 200);
    } catch (err: unknown) {
      snippet = `fetch error: ${(err as Error).message}`;
    }

    // "subpath not allowed" means the path is wrong.
    // Any other response (200, 400 validation error, 422, etc.) means the path exists.
    const isSubpathRejected = snippet.toLowerCase().includes("subpath") &&
                              snippet.toLowerCase().includes("not allowed");
    const isLive   = status > 0 && !isSubpathRejected;
    const isOk     = status === 200;
    const marker   = isOk ? "  ✅" : isLive ? "  ★ " : "    ";

    console.log(`${marker}/${subpath}`);
    console.log(`      status : ${status || "(no response)"}`);
    console.log(`      body   : ${snippet}`);
    console.log("");

    if (isLive && !workingSubpath) {
      workingSubpath = subpath;
    }
  }

  if (workingSubpath) {
    console.log(`  → Subpath to use: /${workingSubpath}`);
    if (workingSubpath !== "messages") {
      console.log("  ⚠  This is not /messages — update the fetch rewrite in aicore-client.ts.");
    }
  } else {
    console.log("  ❌  No subpath accepted the request. Check raw bodies above.");
    console.log("      All paths returned 'subpath not allowed' or a network error.");
    return;
  }

  // [4/4] Forced tool-use test
  // The Anthropic SDK posts to {baseURL}/v1/messages.
  // We rewrite SENTINEL/v1/messages → {deploymentUrl}/{workingSubpath}.
  const SENTINEL = "https://ai-core-proxy.internal";

  const client = new Anthropic({
    apiKey: null,
    authToken: token,
    baseURL: SENTINEL,
    defaultHeaders: { "AI-Resource-Group": resourceGroup },
    fetch: (url, init) => {
      // Rewrite SENTINEL/v1/messages → {deploymentUrl}/invoke.
      // AI Core on AWS Bedrock exposes the inference endpoint at /invoke,
      // not /messages (which is the native Anthropic path).
      const rewrittenUrl = (url as string).replace(
        `${SENTINEL}/v1/messages`,
        `${deploymentUrl}/invoke`
      );

      // AI Core's Bedrock-backed endpoint requires anthropic_version in the
      // request body (not just as a header). The SDK doesn't send this field,
      // so we intercept, parse, inject, and re-serialize before forwarding.
      let patchedInit = init as RequestInit;
      if (typeof (init as RequestInit)?.body === "string") {
        const parsed = JSON.parse((init as RequestInit).body as string);
        parsed.anthropic_version = "bedrock-2023-05-31";
        // Bedrock infers the model from the deployment URL — passing it in the
        // body is rejected as "Extra inputs are not permitted".
        delete parsed.model;
        patchedInit = { ...(init as RequestInit), body: JSON.stringify(parsed) };
      }

      return globalThis.fetch(rewrittenUrl, patchedInit);
    },
  });

  const GET_WEATHER_TOOL = {
    name: "get_weather",
    description: "Get the current weather for a location.",
    input_schema: {
      type: "object" as const,
      properties: {
        location: { type: "string", description: "City and country, e.g. Mumbai, India" },
        unit: { type: "string", enum: ["celsius", "fahrenheit"] },
      },
      required: ["location"],
    },
  };

  console.log("\n=== [4/4] Forced tool-use test ===");
  console.log("  model         :", model);
  console.log("  deployment URL:", deploymentUrl);
  console.log("  resource group:", resourceGroup);
  console.log("  Sending request…");

  try {
    const response = await client.messages.create({
      model,
      max_tokens: 200,
      tools: [GET_WEATHER_TOOL],
      tool_choice: { type: "tool", name: "get_weather" },
      messages: [{ role: "user", content: "What is the weather in Mumbai?" }],
    });

    const toolBlock = response.content.find((b) => b.type === "tool_use");

    if (toolBlock && toolBlock.type === "tool_use") {
      console.log("\n  ✅  FORCED TOOL-USE: WORKS");
      console.log("  tool name  :", toolBlock.name);
      console.log("  tool input :", JSON.stringify(toolBlock.input, null, 4));
    } else {
      console.log("\n  ❌  FORCED TOOL-USE FAILED — no tool_use block in response");
      console.log("  stop_reason:", response.stop_reason);
      console.log("  content    :", JSON.stringify(response.content, null, 2));
    }

    const usage = response.usage as unknown as Record<string, unknown>;
    console.log("\n  Usage:");
    console.log("    input_tokens              :", usage.input_tokens);
    console.log("    output_tokens             :", usage.output_tokens);
    console.log("    cache_creation_input_tokens:",
      usage.cache_creation_input_tokens ?? "N/A — prompt caching not proxied");
    console.log("    cache_read_input_tokens   :",
      usage.cache_read_input_tokens ?? "N/A");

  } catch (err: unknown) {
    const error = err as { status?: number; message?: string };
    console.error("\n  ❌  Inference error:", error.status ?? "", error.message ?? String(err));
    console.error("  Deployment URL used:", deploymentUrl);
    console.error("  Hint: if 404 — check AICORE_DEPLOYMENT_ID and AICORE_BASE_URL.");
    console.error("  Hint: if 401 — OAuth token may not have inference permissions.");
  }
}

main().catch((err: unknown) => {
  console.error("\n❌  Unhandled error:", (err as Error).message ?? String(err));
  process.exit(1);
});
