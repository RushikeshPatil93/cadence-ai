export class HubspotApiError extends Error {
  status: number;
  responseBody: string;
  constructor(status: number, responseBody: string) {
    super(`HubSpot API error ${status}: ${responseBody}`);
    this.name = "HubspotApiError";
    this.status = status;
    this.responseBody = responseBody;
  }
}

interface HubspotConfig {
  token: string;
  sequenceId: string;
  portalId: string;
}

export function getHubspotConfig(): HubspotConfig {
  const token = process.env.HUBSPOT_ACCESS_TOKEN;
  const sequenceId = process.env.HUBSPOT_SEQUENCE_ID;
  const portalId = process.env.HUBSPOT_PORTAL_ID;

  if (!token || token === "PASTE_TOKEN_HERE") {
    throw new Error("HUBSPOT_ACCESS_TOKEN is not set. Add it to .env.local and restart the dev server.");
  }
  if (!sequenceId) {
    throw new Error("HUBSPOT_SEQUENCE_ID is not set in .env.local.");
  }
  if (!portalId) {
    throw new Error("HUBSPOT_PORTAL_ID is not set in .env.local.");
  }

  return { token, sequenceId, portalId };
}

async function hubspotFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const { token } = getHubspotConfig();
  const res = await fetch(`https://api.hubapi.com${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  return res;
}

export interface HubspotTestResult {
  ok: true;
  portalId: number;
  accountType: string;
  timeZone: string;
}

export interface HubspotTestFailure {
  ok: false;
  status: number;
  error: string;
}

export async function testConnection(): Promise<HubspotTestResult | HubspotTestFailure> {
  try {
    const res = await hubspotFetch("/account-info/v3/details");
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, status: res.status, error: body || res.statusText };
    }
    const data = await res.json() as { portalId: number; accountType: string; timeZone: string };
    return { ok: true, portalId: data.portalId, accountType: data.accountType, timeZone: data.timeZone };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
  }
}

export interface HubspotContact {
  id: string;
  properties: Record<string, string | null>;
}

export async function findContactByEmail(email: string): Promise<HubspotContact | null> {
  const res = await hubspotFetch("/crm/v3/objects/contacts/search", {
    method: "POST",
    body: JSON.stringify({
      filterGroups: [
        { filters: [{ propertyName: "email", operator: "EQ", value: email }] },
      ],
      properties: ["email", "firstname", "lastname", "company", "hubspot_owner_id"],
      limit: 1,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new HubspotApiError(res.status, body);
  }

  const data = await res.json() as { results: HubspotContact[] };
  return data.results[0] ?? null;
}

export interface CreateContactProps {
  email: string;
  firstname?: string;
  lastname?: string;
  company?: string;
  jobtitle?: string;
}

export async function createContact(props: CreateContactProps): Promise<HubspotContact> {
  const res = await hubspotFetch("/crm/v3/objects/contacts", {
    method: "POST",
    body: JSON.stringify({ properties: props }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new HubspotApiError(res.status, body);
  }

  return res.json() as Promise<HubspotContact>;
}

export async function updateContactProperties(
  contactId: string,
  properties: Record<string, string>
): Promise<HubspotContact> {
  const res = await hubspotFetch(`/crm/v3/objects/contacts/${contactId}`, {
    method: "PATCH",
    body: JSON.stringify({ properties }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new HubspotApiError(res.status, body);
  }

  return res.json() as Promise<HubspotContact>;
}

export interface EnrollmentParams {
  contactId: string;
  senderEmail: string;
  userId: string;
}

export async function getOwnerInfoById(ownerId: string): Promise<{ email: string; userId: string }> {
  const res = await hubspotFetch(`/crm/v3/owners/${ownerId}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new HubspotApiError(res.status, body);
  }
  const data = await res.json() as { email: string; userId: number };
  return { email: data.email, userId: String(data.userId) };
}

export async function enrollContactInSequence(params: EnrollmentParams): Promise<unknown> {
  const config = getHubspotConfig();
  const url = `/automation/v4/sequences/enrollments?userId=${encodeURIComponent(params.userId)}`;
  const body = {
    sequenceId: config.sequenceId,
    contactId: params.contactId,
    senderEmail: params.senderEmail,
  };
  console.log("[hubspot-enroll] URL:", url);
  console.log("[hubspot-enroll] body:", JSON.stringify(body));

  const res = await hubspotFetch(url, {
    method: "POST",
    body: JSON.stringify(body),
  });

  const responseText = await res.text().catch(() => "");
  console.log("[hubspot-enroll] response status:", res.status);
  console.log("[hubspot-enroll] response body:", responseText);

  if (!res.ok) {
    throw new HubspotApiError(res.status, responseText);
  }

  try {
    return JSON.parse(responseText);
  } catch {
    return responseText;
  }
}
