import { NextRequest, NextResponse } from "next/server";
import {
  HubspotApiError,
  findContactByEmail,
  createContact,
  updateContactProperties,
  getOwnerInfoById,
  enrollContactInSequence,
  getHubspotConfig,
} from "@/lib/hubspot-client";
import { convertEmailBodyToHtml } from "@/lib/email-formatter";

interface DispatchBody {
  email: string;
  firstname?: string;
  lastname?: string;
  company?: string;
  jobtitle?: string;
  email_1_subject: string;
  email_1_body: string;
  email_2_subject: string;
  email_2_body: string;
  email_3_subject: string;
  email_3_body: string;
  email_4_subject: string;
  email_4_body: string;
}

type FailStep = "validate" | "lookup" | "create" | "update_properties" | "get_owner" | "enroll";

function fail(step: FailStep, error: string, hubspotStatus?: number) {
  return NextResponse.json({ ok: false, step, error, ...(hubspotStatus != null ? { hubspotStatus } : {}) });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as DispatchBody;

  // Validation
  const missing: string[] = [];
  if (!body.email?.trim()) missing.push("email");
  const outreachFields = [
    "email_1_subject", "email_1_body",
    "email_2_subject", "email_2_body",
    "email_3_subject", "email_3_body",
    "email_4_subject", "email_4_body",
  ] as const;
  for (const f of outreachFields) {
    if (!body[f]?.trim()) missing.push(f);
  }
  if (missing.length) {
    return fail("validate", `Missing required fields: ${missing.join(", ")}`);
  }

  let config: ReturnType<typeof getHubspotConfig>;
  try {
    config = getHubspotConfig();
  } catch (e) {
    return fail("validate", e instanceof Error ? e.message : String(e));
  }

  // Step 1: Find or create contact
  let contact: Awaited<ReturnType<typeof findContactByEmail>>;
  let contactWasCreated = false;

  try {
    contact = await findContactByEmail(body.email.trim());
  } catch (e) {
    const status = e instanceof HubspotApiError ? e.status : undefined;
    return fail("lookup", e instanceof Error ? e.message : String(e), status);
  }

  if (!contact) {
    try {
      contact = await createContact({
        email: body.email.trim(),
        firstname: body.firstname,
        lastname: body.lastname,
        company: body.company,
        jobtitle: body.jobtitle,
      });
      contactWasCreated = true;
    } catch (e) {
      const status = e instanceof HubspotApiError ? e.status : undefined;
      return fail("create", e instanceof Error ? e.message : String(e), status);
    }
  }

  const contactId = contact.id;

  // Step 2: Update outreach properties
  // Note: These 8 custom contact properties must be created in HubSpot first.
  try {
    await updateContactProperties(contactId, {
      outreach_email_1_subject: body.email_1_subject,
      outreach_email_1_body: convertEmailBodyToHtml(body.email_1_body),
      outreach_email_2_subject: body.email_2_subject,
      outreach_email_2_body: convertEmailBodyToHtml(body.email_2_body),
      outreach_email_3_subject: body.email_3_subject,
      outreach_email_3_body: convertEmailBodyToHtml(body.email_3_body),
      outreach_email_4_subject: body.email_4_subject,
      outreach_email_4_body: convertEmailBodyToHtml(body.email_4_body),
    });
  } catch (e) {
    const status = e instanceof HubspotApiError ? e.status : undefined;
    return fail("update_properties", e instanceof Error ? e.message : String(e), status);
  }

  // Step 3: Resolve sender email + userId from contact owner
  const ownerId = contact.properties?.hubspot_owner_id;
  const fallbackSender = process.env.HUBSPOT_FALLBACK_SENDER_EMAIL?.trim() ?? "";
  const fallbackUserId = process.env.HUBSPOT_FALLBACK_SENDER_USER_ID?.trim() ?? "";
  let senderEmail = "";
  let userId = "";

  if (ownerId) {
    try {
      const ownerInfo = await getOwnerInfoById(ownerId);
      senderEmail = ownerInfo.email;
      userId = ownerInfo.userId;
    } catch {
      // Owner lookup failed — fall back to env vars
      senderEmail = fallbackSender;
      userId = fallbackUserId;
    }
  } else {
    senderEmail = fallbackSender;
    userId = fallbackUserId;
  }

  if (!senderEmail || !userId) {
    return fail(
      "get_owner",
      "Contact has no owner assigned in HubSpot. Set HUBSPOT_FALLBACK_SENDER_EMAIL and HUBSPOT_FALLBACK_SENDER_USER_ID in .env.local to handle ownerless contacts."
    );
  }

  // Step 4: Enroll in sequence
  try {
    await enrollContactInSequence({ contactId, senderEmail, userId });
  } catch (e) {
    const status = e instanceof HubspotApiError ? e.status : undefined;
    return fail("enroll", e instanceof Error ? e.message : String(e), status);
  }

  const sequenceUrl = `https://app.hubspot.com/contacts/${config.portalId}/contact/${contactId}`;

  return NextResponse.json({
    ok: true,
    contactId,
    contactWasCreated,
    senderEmail,
    sequenceUrl,
  });
}
