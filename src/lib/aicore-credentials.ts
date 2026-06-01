const REQUIRED = [
  "AICORE_CLIENT_ID",
  "AICORE_CLIENT_SECRET",
  "AICORE_AUTH_URL",
  "AICORE_BASE_URL",
  "AICORE_RESOURCE_GROUP",
  "AICORE_DEPLOYMENT_ID",
] as const;

export type AiCoreCredentials = {
  clientId: string;
  clientSecret: string;
  authUrl: string;
  baseUrl: string;
  resourceGroup: string;
  deploymentId: string;
};

export function aiCoreConfigured(): boolean {
  return REQUIRED.every((k) => !!process.env[k]);
}

export function getAiCoreCredentials(): AiCoreCredentials {
  const missing = REQUIRED.filter((k) => !process.env[k]);
  if (missing.length) {
    throw new Error(`Missing AI Core environment variables: ${missing.join(", ")}`);
  }

  const creds: AiCoreCredentials = {
    clientId:      process.env.AICORE_CLIENT_ID!.trim(),
    clientSecret:  process.env.AICORE_CLIENT_SECRET!.trim(),
    authUrl:       process.env.AICORE_AUTH_URL!.trim(),
    baseUrl:       process.env.AICORE_BASE_URL!.trim(),
    resourceGroup: process.env.AICORE_RESOURCE_GROUP!.trim(),
    deploymentId:  process.env.AICORE_DEPLOYMENT_ID!.trim(),
  };

  // Catch copy-paste artifacts from JSON service keys (e.g. "value" with quotes).
  // Better to fail loudly here than get a confusing 401 from XSUAA.
  for (const [key, val] of Object.entries(creds)) {
    if (
      val.startsWith('"') || val.endsWith('"') ||
      val.startsWith("'") || val.endsWith("'")
    ) {
      throw new Error(
        `AI Core credential "${key}" has a quote character at the start or end — ` +
        `remove the quotes from the value in .env.local and restart the server.`
      );
    }
  }

  return creds;
}
