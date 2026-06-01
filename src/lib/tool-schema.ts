// JSON Schema for forced tool-use per §1.6.4 — translates §3.14 TypeScript types
// to JSON Schema so the model is forced to return structured output.

const postFieldSchema = {
  type: ["object", "null"] as const,
  properties: {
    text: { type: "string" },
    age: { type: "string" },
    is_eligible: { type: "boolean" },
    ineligibility_reason: { type: "string" },
  },
  required: ["text", "is_eligible"],
};

const emailSchema = {
  type: ["object", "null"] as const,
  properties: {
    subject: { type: "string" },
    body: { type: "string" },
    cta_commitment_level: { type: "string" },
    hook_used: { type: "string" },
  },
  required: ["subject", "body"],
};

const singleProspectShape = {
  type: "object",
  properties: {
    input_mode_detected: {
      type: "string",
      enum: ["manual_paste", "linkedin_screenshot"],
    },
    voice_confirmation_required: { type: "boolean" },
    voice_confirmation_message: { type: ["string", "null"] },
    prospect: {
      type: "object",
      properties: {
        name: { type: "string" },
        first_name: { type: "string" },
        company: { type: "string" },
        title: { type: "string" },
        tenure_category: {
          type: "string",
          enum: ["NEW", "SETTLED", "VETERAN", "UNKNOWN"],
        },
        linkedin_url: { type: "string" },
      },
      required: ["name", "first_name", "company", "title", "tenure_category"],
    },
    product_routing: {
      type: ["object", "null"],
      properties: {
        primary_product: { type: "string", enum: ["AccessHub", "SAP_GTS"] },
        primary_product_reason: { type: "string" },
        secondary_product_opportunity: { type: ["string", "null"] },
        secondary_product_reason: { type: "string" },
      },
      required: ["primary_product", "primary_product_reason", "secondary_product_opportunity"],
    },
    fit_assessment: {
      type: ["object", "null"],
      properties: {
        role_relevant: { type: "boolean" },
        buyer_type: {
          type: "string",
          enum: ["buyer", "buyer_executive", "buyer_technical", "influencer", "champion_track", "out_of_scope"],
        },
        industry_signal: { type: "string" },
        primary_angle: {
          type: "string",
          enum: ["NHI", "SoD", "BTP", "GTS_Migration", "GTS_Compliance", "GTS_FTA", "General"],
        },
        seniority_tier: {
          type: "string",
          enum: ["C-suite", "VP", "Director", "Manager", "IC"],
        },
        industry_matched_proof_point: { type: "string" },
      },
      required: ["role_relevant", "buyer_type", "industry_signal", "primary_angle", "seniority_tier"],
    },
    personalization: {
      type: ["object", "null"],
      properties: {
        primary_hook_source: {
          type: "string",
          enum: ["post1", "post2", "post3", "about", "tenure", "industry"],
        },
        hook_summary: { type: "string" },
        confidence: { type: "string", enum: ["high", "medium", "low"] },
        notes: { type: "string" },
      },
      required: ["primary_hook_source", "hook_summary", "confidence"],
    },
    delivery_mode: {
      type: "string",
      enum: ["full_sequence", "referral_ask", "nurture_only", "skip_enrich", "skip"],
    },
    delivery_mode_reason: { type: "string" },
    channel_tier: {
      type: "string",
      enum: ["tier_1", "tier_2", "tier_3", "n/a"],
    },
    channel_tier_reason: { type: "string" },
    data_freshness_warning: { type: "boolean" },
    whatsapp_active: { type: "boolean" },
    whatsapp_suitability_reason: { type: "string" },
    account_thread_recommendations: {
      type: ["array", "null"] as const,
      items: {
        type: "object",
        properties: {
          role_pattern: { type: "string" },
          priority: { type: "string", enum: ["high", "medium"] },
          linkedin_search_query: { type: "string" },
        },
        required: ["role_pattern", "priority", "linkedin_search_query"],
      },
    },
    deliverables: {
      type: ["object", "null"] as const,
      properties: {
        email_1_intro: emailSchema,
        email_2_educational: emailSchema,
        email_3_priority: emailSchema,
        email_4_webinar: emailSchema,
        email_1_referral_ask: emailSchema,
        linkedin_connection_note: {
          type: ["object", "null"],
          properties: {
            body: { type: "string" },
            char_count: { type: "number" },
          },
          required: ["body", "char_count"],
        },
        linkedin_thanks_for_accepting: {
          type: ["object", "null"],
          properties: { body: { type: "string" } },
          required: ["body"],
        },
        linkedin_followup: {
          type: ["object", "null"],
          properties: { body: { type: "string" } },
          required: ["body"],
        },
        linkedin_voice_note_script: {
          type: ["object", "null"],
          properties: {
            body: { type: "string" },
            active: { type: "boolean" },
          },
          required: ["body", "active"],
        },
        whatsapp: {
          type: ["object", "null"],
          properties: {
            body: { type: "string" },
            active: { type: "boolean" },
          },
          required: ["body", "active"],
        },
        call_script: {
          type: ["object", "null"],
          properties: {
            opening: { type: "string" },
            pitch: { type: "string" },
            ask: { type: "string" },
            voicemail: { type: "string" },
            objection_send_info: { type: "string" },
            objection_existing_solution: { type: "string" },
          },
          required: ["opening", "pitch", "ask", "voicemail"],
        },
      },
    },
    reply_handling: {
      type: ["object", "null"],
      properties: {
        wrong_person: { type: "string" },
        have_existing_solution: { type: "string" },
        send_reference: { type: "string" },
        not_now: { type: "string" },
        price_question: { type: "string" },
      },
    },
    flat_excel_export: {
      type: "object",
      properties: {
        Prospect_Name: { type: "string" },
        Prospect_Company: { type: "string" },
        Prospect_Title: { type: "string" },
        LinkedIn_URL: { type: ["string", "null"] },
        Primary_Product: { type: ["string", "null"] },
        Secondary_Product_Opp: { type: ["string", "null"] },
        Delivery_Mode: { type: ["string", "null"] },
        Channel_Tier: { type: ["string", "null"] },
        Confidence: { type: ["string", "null"] },
        Hook_Used: { type: ["string", "null"] },
        Email_1_Subject: { type: ["string", "null"] },
        Email_1_Body: { type: ["string", "null"] },
        Email_2_Subject: { type: ["string", "null"] },
        Email_2_Body: { type: ["string", "null"] },
        Email_3_Subject: { type: ["string", "null"] },
        Email_3_Body: { type: ["string", "null"] },
        Email_4_Subject: { type: ["string", "null"] },
        Email_4_Body: { type: ["string", "null"] },
        LinkedIn_Connect_Note: { type: ["string", "null"] },
        LinkedIn_Thanks: { type: ["string", "null"] },
        LinkedIn_Followup: { type: ["string", "null"] },
        Voice_Note_Script: { type: ["string", "null"] },
        WhatsApp_Body: { type: ["string", "null"] },
        Call_Opening: { type: ["string", "null"] },
        Call_Pitch: { type: ["string", "null"] },
        Call_Ask: { type: ["string", "null"] },
        Call_Voicemail: { type: ["string", "null"] },
        Adjacent_Persona_1: { type: ["string", "null"] },
        Adjacent_Persona_2: { type: ["string", "null"] },
        Adjacent_Persona_3: { type: ["string", "null"] },
        Reply_Wrong_Person: { type: ["string", "null"] },
        Reply_Existing_Solution: { type: ["string", "null"] },
        Reply_Send_Reference: { type: ["string", "null"] },
        Reply_Not_Now: { type: ["string", "null"] },
        Reply_Price: { type: ["string", "null"] },
        Data_Freshness_Warning: { type: ["boolean", "null"] },
        Notes_For_Rep: { type: ["string", "null"] },
      },
      required: ["Prospect_Name", "Prospect_Company", "Prospect_Title"],
    },
  },
  required: [
    "delivery_mode",
    "channel_tier",
    "deliverables",
  ],
};

const batchShape = {
  type: "object",
  properties: {
    input_mode_detected: { const: "excel_batch" },
    batch_warning: { type: ["string", "null"] },
    batch_summary: {
      type: ["object", "null"] as const,
      properties: {
        total_prospects: { type: "integer" },
        tier_1_count: { type: "integer" },
        tier_2_count: { type: "integer" },
        tier_3_count: { type: "integer" },
        skip_count: { type: "integer" },
        accesshub_count: { type: "integer" },
        sap_gts_count: { type: "integer" },
        estimated_linkedin_touches_required: { type: "integer" },
        estimated_calls_required: { type: "integer" },
        estimated_whatsapp_messages: { type: "integer" },
      },
      required: ["total_prospects", "tier_1_count", "tier_2_count", "tier_3_count", "skip_count"],
    },
    batch: {
      type: ["array", "null"] as const,
      minItems: 1,
      maxItems: 10,
      items: {
        ...singleProspectShape,
        properties: {
          ...singleProspectShape.properties,
          input_mode_detected: {
            type: "string",
            enum: ["manual_paste", "linkedin_screenshot", "excel_batch"],
          },
        },
      },
    },
  },
  required: ["input_mode_detected", "batch_summary", "batch"],
};

// Bedrock requires:
//   1. type: "custom" on the tool object itself
//   2. input_schema.type: "object" at the root (oneOf without a type field is rejected)
// We flatten the single-prospect and batch shapes into one object schema.
// Batch-only fields (batch_summary, batch, batch_warning) are present but not
// in the required list — the model decides single vs batch from the prompt.
// AJV validation (strict: false) accepts the flat schema for both modes.
export const GENERATE_OUTREACH_TOOL = {
  type: "custom" as const,
  name: "generate_outreach",
  description:
    "Return the complete outreach package for one prospect or a batch of up to 10.",
  input_schema: {
    type: "object" as const,
    properties: {
      // ── Single-prospect fields ──────────────────────────────────────────
      ...singleProspectShape.properties,
      // ── Batch-mode fields (Phase 3) — optional, not required ───────────
      batch_warning: { type: ["string", "null"] },
      batch_summary: batchShape.properties.batch_summary,
      batch: batchShape.properties.batch,
    },
    required: singleProspectShape.required,
  },
} as const;
