import Anthropic from "@anthropic-ai/sdk";
import { getAiCoreCredentials } from "./aicore-credentials";
import { getAiCoreToken } from "./aicore-auth";

// Sentinel base URL — never actually called. We intercept every request in the
// fetch override below and rewrite it to the real AI Core inference endpoint.
const SENTINEL = "https://ai-core-proxy.internal";

export async function createAiCoreClient(): Promise<Anthropic> {
  const { baseUrl, resourceGroup, deploymentId } = getAiCoreCredentials();
  const token = await getAiCoreToken();
  const deploymentUrl = `${baseUrl}/v2/inference/deployments/${deploymentId}`;

  return new Anthropic({
    apiKey: null,
    authToken: token,
    baseURL: SENTINEL,
    defaultHeaders: { "AI-Resource-Group": resourceGroup },
    fetch: (url, init) => {
      // [1] Rewrite URL: SENTINEL/v1/messages → {deploymentUrl}/invoke
      // AI Core on AWS Bedrock exposes inference at /invoke, not /messages.
      const rewrittenUrl = (url as string).replace(
        `${SENTINEL}/v1/messages`,
        `${deploymentUrl}/invoke`
      );

      // [2] Patch the JSON body before forwarding.
      let patchedInit = init as RequestInit;
      if (typeof (init as RequestInit)?.body === "string") {
        const parsed = JSON.parse((init as RequestInit).body as string);

        // [2a] Inject anthropic_version into the body.
        // Bedrock requires this field in the body; the Anthropic SDK sends it
        // only as a header (anthropic-version), which Bedrock ignores.
        parsed.anthropic_version = "bedrock-2023-05-31";

        // [2b] Strip the model field.
        // Bedrock infers the model from the deployment URL, so including
        // model in the body is rejected as "Extra inputs are not permitted".
        delete parsed.model;

        patchedInit = { ...(init as RequestInit), body: JSON.stringify(parsed) };
      }

      return globalThis.fetch(rewrittenUrl, patchedInit);
    },
  });
}
