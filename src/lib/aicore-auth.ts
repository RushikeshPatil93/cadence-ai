import { getAiCoreCredentials } from "./aicore-credentials";

type TokenResponse = { access_token: string; expires_in: number };

let _token: string | null = null;
let _expiresAt = 0;

export async function getAiCoreToken(): Promise<string> {
  if (_token && Date.now() < _expiresAt - 30_000) return _token;

  const { clientId, clientSecret, authUrl } = getAiCoreCredentials();

  const res = await fetch(`${authUrl}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`AI Core OAuth failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as TokenResponse;
  _token = data.access_token;
  _expiresAt = Date.now() + data.expires_in * 1_000;
  return _token;
}
