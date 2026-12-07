export const REPORT_REASONS = ["IMPERSONATION", "FAKE_STATS", "SPAM", "INAPPROPRIATE", "INTELLECTUAL_PROPERTY", "OTHER"] as const;
export type ReportReasonKey = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReasonKey, { label: string; hint: string }> = {
  IMPERSONATION: {
    label: "Impersonation",
    hint: "This kit pretends to be me or someone else, or uses accounts that aren't theirs.",
  },
  FAKE_STATS: {
    label: "Misleading numbers",
    hint: "The audience figures or campaign results look invented or edited.",
  },
  INTELLECTUAL_PROPERTY: {
    label: "Brand or copyright misuse",
    hint: "A logo, photo or brand relationship is shown without permission, or implies an endorsement that doesn't exist.",
  },
  INAPPROPRIATE: {
    label: "Harmful or inappropriate content",
    hint: "Hateful, sexual, violent or otherwise harmful content.",
  },
  SPAM: {
    label: "Spam or scam",
    hint: "The kit is used to advertise, phish or defraud.",
  },
  OTHER: {
    label: "Something else",
    hint: "Tell us what's wrong in the details.",
  },
};

/** Reasons that need a written explanation before a moderator can act. */
export const REASONS_NEEDING_DETAILS: readonly ReportReasonKey[] = ["IMPERSONATION", "INTELLECTUAL_PROPERTY", "OTHER"];

export const REPORT_DETAILS_MAX = 2000;
