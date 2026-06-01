// Builds the user message string for each input mode per §1.4.1, §1.4.2, §1.4.3

export interface ManualProspectFields {
  name: string;
  jobDesignation: string;
  company: string;
  email?: string;
  tenure?: string;
  about?: string;
  latestPost?: string;
  secondLatestPost?: string;
  thirdLatestPost?: string;
  linkedinUrl?: string;
  status?: string;
  scrapedAt?: string;
}

export interface OperatorNotes {
  senderName?: string;
  phone?: string;
  calendarLink?: string;
  defaultProof?: string;
  inputViaVoice?: boolean;
  voiceConfirmed?: boolean;
  productChoice?: "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC";
}

function buildProductDirective(productChoice?: "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC"): string {
  if (!productChoice) return "";
  return `PRODUCT OVERRIDE: The user has explicitly selected ${productChoice} as the product to pitch. Treat this as the primary_product regardless of what the role or industry signals suggest. Do not infer product from role; the operator has made this choice explicitly.\n\n`;
}

export function buildManualMessage(
  prospect: ManualProspectFields,
  operator: OperatorNotes
): string {
  const lines = [
    buildProductDirective(operator.productChoice) + "Input mode: manual_paste",
    "",
    "Prospect:",
    `- Name: ${prospect.name}`,
    `- Email: ${prospect.email ?? ""}`,
    `- Job Designation: ${prospect.jobDesignation}`,
    `- Current Company: ${prospect.company}`,
    `- Tenure: ${prospect.tenure ?? ""}`,
    `- About: ${prospect.about ?? ""}`,
    `- Latest Post: ${prospect.latestPost ?? ""}`,
    `- 2nd Latest Post: ${prospect.secondLatestPost ?? ""}`,
    `- 3rd Latest Post: ${prospect.thirdLatestPost ?? ""}`,
    `- LinkedIn URL: ${prospect.linkedinUrl ?? ""}`,
    `- Status: ${prospect.status ?? "success"}`,
    `- Scraped At: ${prospect.scrapedAt ?? new Date().toISOString().split("T")[0]}`,
    "",
    buildOperatorNotesLine(operator),
  ];
  return lines.join("\n");
}

export function buildScreenshotMessage(operator: OperatorNotes): string {
  return [
    buildProductDirective(operator.productChoice) + "Input mode: linkedin_screenshot",
    "",
    "I've attached a screenshot of a prospect's LinkedIn profile. Read the screenshot carefully to identify the prospect's name, job title, company, tenure, About section, recent posts (with age and content), and LinkedIn URL.",
    "",
    "Then generate the complete outreach package for this prospect using the same logic and output schema you'd use for any text-input prospect. Apply all §3 rules: §3a tenure logic, §3b post relevance (including hiring-post discard), §3c About logic, §6 industry mapping, §7 seniority and role-type, §11 tier classification, §3.14 output schema with all required top-level fields (input_mode_detected, prospect, delivery_mode, channel_tier, deliverables, flat_excel_export).",
    "",
    "Set input_mode_detected = 'linkedin_screenshot'. Do NOT return only extracted fields — return the FULL outreach package.",
    "",
    buildOperatorNotesLine(operator),
  ].join("\n");
}

export function buildBatchMessage(
  rows: Record<string, string>[],
  operator: OperatorNotes
): string {
  const header =
    "Name | Email | Title | Company | Tenure | About | Latest Post | 2nd Latest Post | 3rd Latest Post | LinkedIn URL | Status | Scraped At";
  const dataRows = rows.slice(0, 10).map((r) =>
    [
      r["Name"] ?? "",
      r["Email"] ?? r["email"] ?? r["E-mail"] ?? r["Email Address"] ?? "",
      r["Job Designation"] ?? r["Title"] ?? "",
      r["Current Company"] ?? r["Company"] ?? "",
      r["Tenure"] ?? "",
      r["About"] ?? "",
      r["Latest Post"] ?? "",
      r["2nd Latest Post"] ?? "",
      r["3rd Latest Post"] ?? "",
      r["LinkedIn URL"] ?? "",
      r["Status"] ?? "success",
      r["Scraped At"] ?? "",
    ].join(" | ")
  );

  return [
    buildProductDirective(operator.productChoice) + "Input mode: excel_batch",
    "",
    header,
    ...dataRows,
    "",
    "Generate the complete outreach package for every prospect in the table above. Apply all §3 rules to each row. Return the full batch schema: input_mode_detected = 'excel_batch', batch_summary, and a batch array where each element is a full single-prospect output with all required fields (prospect, delivery_mode, channel_tier, deliverables, flat_excel_export). Do NOT return only extracted fields.",
    "",
    buildOperatorNotesLine(operator),
  ].join("\n");
}

function buildOperatorNotesLine(op: OperatorNotes): string {
  const parts: string[] = [];
  if (op.senderName) parts.push(`{Sender}=${op.senderName}`);
  if (op.phone) parts.push(`{Phone}=${op.phone}`);
  if (op.calendarLink) parts.push(`{CalendarLink}=${op.calendarLink}`);
  if (op.defaultProof) parts.push(`default proof = ${op.defaultProof}`);
  if (op.inputViaVoice) parts.push("input_via_voice: true");
  if (op.voiceConfirmed) parts.push("voice_confirmed: true");
  return `Operator notes: ${parts.join(", ")}`;
}
