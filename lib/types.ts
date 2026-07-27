// Shared types used across the CMS client, docket provider, API routes, and UI.

export interface Facility {
  ccn: string;
  name: string;
  legalBusinessName: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  county: string;
  phone: string;
  ownershipType: string;
  certifiedBeds: number | null;
  overallRating: number | null;
  healthInspectionRating: number | null;
  staffingRating: number | null;
  qualityMeasureRating: number | null;
  abuseIcon: boolean;
  specialFocusStatus: string;
}

export interface DeficiencyRecord {
  surveyDate: string; // ISO date
  surveyType: "Health" | "Fire Safety" | string;
  category: string;
  tagNumber: string;
  description: string;
  scopeSeverityCode: string;
  corrected: string;
  correctionDate: string | null;
  isComplaintDeficiency: boolean;
  isInfectionControlDeficiency: boolean;
}

export interface PenaltyRecord {
  penaltyDate: string; // ISO date
  penaltyType: string;
  fineAmount: number | null;
  paymentDenialStartDate: string | null;
  paymentDenialLengthDays: number | null;
}

export interface CmsFindings {
  facility: Facility;
  windowYears: number;
  deficiencies: DeficiencyRecord[];
  penalties: PenaltyRecord[];
  deficiencyCountBySeverity: Record<string, number>;
  totalFinesInDollars: number;
}

export type SourceConfidence = "verified" | "unverified";

export interface SourcedItem {
  title: string;
  url: string;
  publisher: string | null;
  datePublished: string | null;
  summary: string;
  confidence: SourceConfidence;
  reviewerNote: string | null;
}

export interface LegalAction extends SourcedItem {
  /** e.g. "Wrongful death lawsuit", "State AG enforcement action" — as characterized by the source, not asserted as fact by us. */
  actionType: string;
  status: string | null; // e.g. "filed 2023, pending" — only what the source states
}

export type MediaCoverageItem = SourcedItem;

export interface ResearchBundle {
  facility: Facility;
  cmsFindings: CmsFindings;
  legalActions: LegalAction[];
  mediaCoverage: MediaCoverageItem[];
  proPublicaUrl: string;
  careCompareUrl: string;
  researchedAt: string; // ISO timestamp
}

/**
 * The CMS-only, no-LLM-required deep dive on one facility's inspection
 * history: every deficiency and penalty in the review window (not truncated
 * for a quick-glance UI), plus deterministic public reference links. This is
 * available without ANTHROPIC_API_KEY being configured at all.
 */
export interface InspectionReport {
  facility: Facility;
  cmsFindings: CmsFindings;
  proPublicaUrl: string;
  careCompareUrl: string;
  generatedAt: string; // ISO timestamp
}

export interface DraftResult {
  metaTitle: string;
  metaDescription: string;
  bodyHtml: string;
  wordCount: number;
  reviewerNotes: string[];
}

export type FacilityStatus =
  | "idle"
  | "researching"
  | "research_ready"
  | "drafting"
  | "draft_ready"
  | "reviewed"
  | "error";
