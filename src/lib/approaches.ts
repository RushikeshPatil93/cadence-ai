export type ApproachValue =
  | "personalized_outreach"
  | "webinar_invitation"
  | "post_webinar_followup"
  | "super_personalized";

export interface Approach {
  value: ApproachValue;
  label: string;
  enabled: boolean;
}

export const APPROACHES: Approach[] = [
  { value: "personalized_outreach", label: "Personalized Outreach", enabled: true },
  { value: "webinar_invitation", label: "Webinar Invitation Outreach", enabled: true },
  { value: "post_webinar_followup", label: "Post-Webinar Follow-up", enabled: true },
  { value: "super_personalized", label: "Super-Personalized Outreach", enabled: true },
];

export const DEFAULT_APPROACH: ApproachValue = "personalized_outreach";
