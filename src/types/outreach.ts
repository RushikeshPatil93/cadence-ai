// TypeScript types matching §3.14 output schema from prompts/system-prompt.md

export type InputMode = "manual_paste" | "linkedin_screenshot" | "excel_batch";
export type ProductChoice = "AccessHub" | "SAP_GTS" | "CoreAssess" | "BDC";
export type DeliveryMode = "full_sequence" | "referral_ask" | "nurture_only" | "skip_enrich" | "skip";
export type ChannelTier = "tier_1" | "tier_2" | "tier_3" | "n/a";
export type PrimaryProduct = "AccessHub" | "SAP_GTS";
export type Priority = "high" | "medium";
export type BuyerType = "buyer" | "buyer_executive" | "buyer_technical" | "influencer" | "champion_track" | "out_of_scope";
export type PrimaryAngle = "NHI" | "SoD" | "BTP" | "GTS_Migration" | "GTS_Compliance" | "GTS_FTA" | "General";
export type SeniorityTier = "C-suite" | "VP" | "Director" | "Manager" | "IC";
export type TenureCategory = "NEW" | "SETTLED" | "VETERAN" | "UNKNOWN";
export type Confidence = "high" | "medium" | "low";
export type HookSource = "post1" | "post2" | "post3" | "about" | "tenure" | "industry";

export interface PostField {
  text: string;
  age?: string;
  is_eligible: boolean;
  ineligibility_reason?: string;
}

export interface ExtractedFields {
  name: string;
  job_designation: string;
  company: string;
  tenure?: string;
  about?: string;
  post_1?: PostField | null;
  post_2?: PostField | null;
  post_3?: PostField | null;
  linkedin_url?: string;
  scraped_at?: string;
}

export interface Prospect {
  name: string;
  first_name: string;
  company: string;
  title: string;
  tenure_category: TenureCategory;
  linkedin_url?: string;
  email?: string;
}

export interface ProductRouting {
  primary_product: PrimaryProduct;
  primary_product_reason: string;
  secondary_product_opportunity: PrimaryProduct | null;
  secondary_product_reason?: string;
}

export interface FitAssessment {
  role_relevant: boolean;
  buyer_type: BuyerType;
  industry_signal: string;
  primary_angle: PrimaryAngle;
  seniority_tier: SeniorityTier;
  industry_matched_proof_point: string;
}

export interface Personalization {
  primary_hook_source: HookSource;
  hook_summary: string;
  confidence: Confidence;
  notes?: string;
}

export interface AccountThreadRecommendation {
  role_pattern: string;
  priority: Priority;
  linkedin_search_query: string;
}

export interface EmailDeliverable {
  subject: string;
  body: string;
  cta_commitment_level?: string;
  hook_used?: string;
}

export interface LinkedInConnectionNote {
  body: string;
  char_count: number;
}

export interface LinkedInSimple {
  body: string;
}

export interface VoiceNote {
  body: string;
  active: boolean;
}

export interface WhatsAppMessage {
  body: string;
  active: boolean;
}

export interface CallScript {
  opening: string;
  pitch: string;
  ask: string;
  voicemail: string;
  objection_send_info: string;
  objection_existing_solution: string;
}

export interface Deliverables {
  email_1_intro?: EmailDeliverable | null;
  email_2_educational?: EmailDeliverable | null;
  email_3_priority?: EmailDeliverable | null;
  email_4_webinar?: EmailDeliverable | null;
  email_1_referral_ask?: EmailDeliverable | null;
  linkedin_connection_note?: LinkedInConnectionNote | null;
  linkedin_thanks_for_accepting?: LinkedInSimple | null;
  linkedin_followup?: LinkedInSimple | null;
  linkedin_voice_note_script?: VoiceNote | null;
  whatsapp?: WhatsAppMessage | null;
  call_script?: CallScript | null;
}

export interface ReplyHandling {
  wrong_person?: string;
  have_existing_solution?: string;
  send_reference?: string;
  not_now?: string;
  price_question?: string;
}

export interface FlatExcelExport {
  Prospect_Name: string;
  Prospect_Company: string;
  Prospect_Title: string;
  Prospect_Email?: string | null;
  LinkedIn_URL?: string | null;
  Primary_Product?: string | null;
  Secondary_Product_Opp?: string | null;
  Delivery_Mode?: string | null;
  Channel_Tier?: string | null;
  Confidence?: string | null;
  Hook_Used?: string | null;
  Email_1_Subject?: string | null;
  Email_1_Body?: string | null;
  Email_2_Subject?: string | null;
  Email_2_Body?: string | null;
  Email_3_Subject?: string | null;
  Email_3_Body?: string | null;
  Email_4_Subject?: string | null;
  Email_4_Body?: string | null;
  LinkedIn_Connect_Note?: string | null;
  LinkedIn_Thanks?: string | null;
  LinkedIn_Followup?: string | null;
  Voice_Note_Script?: string | null;
  WhatsApp_Body?: string | null;
  Call_Opening?: string | null;
  Call_Pitch?: string | null;
  Call_Ask?: string | null;
  Call_Voicemail?: string | null;
  Adjacent_Persona_1?: string | null;
  Adjacent_Persona_2?: string | null;
  Adjacent_Persona_3?: string | null;
  Reply_Wrong_Person?: string | null;
  Reply_Existing_Solution?: string | null;
  Reply_Send_Reference?: string | null;
  Reply_Not_Now?: string | null;
  Reply_Price?: string | null;
  Data_Freshness_Warning?: boolean | null;
  Notes_For_Rep?: string | null;
}

export interface SingleProspectOutput {
  input_mode_detected: Exclude<InputMode, "excel_batch">;
  voice_confirmation_required: boolean;
  voice_confirmation_message?: string | null;
  extracted_fields?: ExtractedFields;
  prospect: Prospect;
  product_routing?: ProductRouting | null;
  fit_assessment?: FitAssessment | null;
  personalization?: Personalization | null;
  delivery_mode: DeliveryMode;
  delivery_mode_reason?: string;
  channel_tier: ChannelTier;
  channel_tier_reason?: string;
  data_freshness_warning?: boolean;
  whatsapp_active?: boolean;
  whatsapp_suitability_reason?: string;
  account_thread_recommendations?: AccountThreadRecommendation[];
  deliverables: Deliverables;
  reply_handling?: ReplyHandling | null;
  flat_excel_export: FlatExcelExport;
}

export interface BatchSummary {
  total_prospects: number;
  tier_1_count: number;
  tier_2_count: number;
  tier_3_count: number;
  skip_count: number;
  accesshub_count?: number;
  sap_gts_count?: number;
  estimated_linkedin_touches_required?: number;
  estimated_calls_required?: number;
  estimated_whatsapp_messages?: number;
}

export interface BatchOutput {
  input_mode_detected: "excel_batch";
  batch_warning?: string | null;
  batch_summary: BatchSummary;
  batch: SingleProspectOutput[];
}

export type OutreachOutput = SingleProspectOutput | BatchOutput;

export function isBatchOutput(output: OutreachOutput): output is BatchOutput {
  return output.input_mode_detected === "excel_batch" && "batch" in output;
}

// Frontend-only dispatch state (not part of agent output)
export type DispatchState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent"; contactId: string; sequenceUrl: string }
  | { status: "failed"; step: string; error: string };

// Request shape for /api/generate
export interface GenerateRequest {
  mode: "manual" | "screenshot" | "batch";
  user_message_text: string;
  images?: Array<{ media_type: string; data_base64: string }>;
  is_voice_input: boolean;
  is_voice_confirmed?: boolean;
  prior_user_message?: string;
  prior_assistant_response?: unknown;
  prospect_email?: string;
  prospect_emails?: string[];
}

// Settings stored in localStorage
export interface AppSettings {
  senderName: string;
  phone: string;
  calendarLink: string;
  defaultProof: string;
  model: string;
  maxTokens: number;
  temperature: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  senderName: "",
  phone: "",
  calendarLink: "",
  defaultProof: "",
  model: "claude-opus-4-7",
  maxTokens: 8000,
  temperature: 0.7,
};
