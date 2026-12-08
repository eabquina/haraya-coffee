export const STAGES = ["lead", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = {
  lead: "Lead",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const STAGE_TONE: Record<Stage, "neutral" | "info" | "ube" | "warning" | "success" | "danger"> = {
  lead: "neutral",
  qualified: "info",
  proposal: "ube",
  negotiation: "warning",
  won: "success",
  lost: "danger",
};

export const ACTIVITY_KINDS = ["note", "call", "email", "meeting", "task"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const QUOTE_STATUS_TONE: Record<string, "neutral" | "info" | "success" | "danger" | "warning"> = {
  draft: "neutral",
  sent: "info",
  accepted: "success",
  declined: "danger",
  superseded: "warning",
};

export const QUOTE_TERMS = [
  "A 50% deposit confirms the booking; the balance is due on the event day.",
  "Final headcount is needed 5 days before the event.",
  "Prices include setup and clean-up, service charge and 12% VAT as shown.",
];

export const DEMO_QUOTE_NOTICE = "This is a demo quotation for a fictional company.";
