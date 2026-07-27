// Client for the official CMS Provider Data Catalog (data.cms.gov/provider-data).
// This is the same open dataset Medicare Care Compare itself is built from —
// no scraping of medicare.gov, no API key required.
//
// Dataset IDs and every field name below were confirmed live against the
// production API (not guessed): fetched a real Charleston County, SC record
// ("Sandpiper Post Acute", CCN 425146, overall_rating 1) from each dataset.

import type { CmsFindings, DeficiencyRecord, Facility, PenaltyRecord } from "./types";

const BASE_URL = "https://data.cms.gov/provider-data/api/1/datastore/query";

const DATASET = {
  providerInfo: "4pq5-n9py",
  healthDeficiencies: "r5ix-sfxw",
  fireSafetyDeficiencies: "ifjz-ge4w",
  penalties: "g6vv-u9sr",
} as const;

interface Condition {
  property: string;
  value: string;
  operator: "=" | "<=" | ">=" | "<" | ">" | "like";
}

async function queryDatastore<T>(
  datasetId: string,
  conditions: Condition[],
  limit = 500,
): Promise<T[]> {
  const params = new URLSearchParams();
  conditions.forEach((c, i) => {
    params.set(`conditions[${i}][property]`, c.property);
    params.set(`conditions[${i}][value]`, c.value);
    params.set(`conditions[${i}][operator]`, c.operator);
  });
  params.set("limit", String(limit));

  const url = `${BASE_URL}/${datasetId}/0?${params.toString()}`;
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`CMS datastore query failed (${res.status}) for dataset ${datasetId}: ${await res.text()}`);
  }
  const data = await res.json();
  return (data.results ?? data) as T[];
}

// --- Raw row shapes (only the fields we use; the real rows have ~90 fields) ---

interface RawProviderInfoRow {
  cms_certification_number_ccn: string;
  provider_name: string;
  legal_business_name: string;
  provider_address: string;
  citytown: string;
  state: string;
  zip_code: string;
  telephone_number: string;
  countyparish: string;
  ownership_type: string;
  number_of_certified_beds: string;
  overall_rating: string;
  health_inspection_rating: string;
  staffing_rating: string;
  qm_rating: string;
  abuse_icon: string; // "Y" | "N"
  special_focus_status: string;
}

interface RawDeficiencyRow {
  survey_date: string;
  survey_type: string;
  deficiency_category: string;
  deficiency_tag_number: string;
  deficiency_description: string;
  scope_severity_code: string;
  deficiency_corrected: string;
  correction_date: string;
  complaint_deficiency: string; // "Y" | "N"
  infection_control_inspection_deficiency: string; // "Y" | "N"
}

interface RawPenaltyRow {
  penalty_date: string;
  penalty_type: string;
  fine_amount: string;
  payment_denial_start_date: string;
  payment_denial_length_in_days: string;
}

function toNumberOrNull(value: string | undefined | null): number | null {
  if (value === undefined || value === null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isNaN(n) ? null : n;
}

function mapFacility(row: RawProviderInfoRow): Facility {
  return {
    ccn: row.cms_certification_number_ccn,
    name: row.provider_name,
    legalBusinessName: row.legal_business_name || row.provider_name,
    address: row.provider_address,
    city: row.citytown,
    state: row.state,
    zip: row.zip_code,
    county: row.countyparish,
    phone: row.telephone_number,
    ownershipType: row.ownership_type,
    certifiedBeds: toNumberOrNull(row.number_of_certified_beds),
    overallRating: toNumberOrNull(row.overall_rating),
    healthInspectionRating: toNumberOrNull(row.health_inspection_rating),
    staffingRating: toNumberOrNull(row.staffing_rating),
    qualityMeasureRating: toNumberOrNull(row.qm_rating),
    abuseIcon: row.abuse_icon === "Y",
    specialFocusStatus: row.special_focus_status || "",
  };
}

function mapDeficiency(row: RawDeficiencyRow): DeficiencyRecord {
  return {
    surveyDate: row.survey_date,
    surveyType: row.survey_type as DeficiencyRecord["surveyType"],
    category: row.deficiency_category,
    tagNumber: row.deficiency_tag_number,
    description: row.deficiency_description,
    scopeSeverityCode: row.scope_severity_code,
    corrected: row.deficiency_corrected,
    correctionDate: row.correction_date || null,
    isComplaintDeficiency: row.complaint_deficiency === "Y",
    isInfectionControlDeficiency: row.infection_control_inspection_deficiency === "Y",
  };
}

function mapPenalty(row: RawPenaltyRow): PenaltyRecord {
  return {
    penaltyDate: row.penalty_date,
    penaltyType: row.penalty_type,
    fineAmount: toNumberOrNull(row.fine_amount),
    paymentDenialStartDate: row.payment_denial_start_date || null,
    paymentDenialLengthDays: toNumberOrNull(row.payment_denial_length_in_days),
  };
}

export interface FacilitySearchParams {
  state: string; // two-letter, e.g. "SC"
  county: string; // e.g. "Charleston" — matches the `countyparish` field
  maxOverallRating: number; // 1-5; returns facilities rated at or below this
}

/** Facility discovery: state + county + "N stars and below" on the overall rating. No LLM call. */
export async function searchFacilities(params: FacilitySearchParams): Promise<Facility[]> {
  const rows = await queryDatastore<RawProviderInfoRow>(DATASET.providerInfo, [
    { property: "state", value: params.state.toUpperCase(), operator: "=" },
    { property: "countyparish", value: params.county, operator: "=" },
    { property: "overall_rating", value: String(params.maxOverallRating), operator: "<=" },
  ]);
  return rows.map(mapFacility);
}

/** Re-fetches a single facility by CCN — used so a facility's own record data going into
 * legal-content generation always comes fresh from CMS, not from whatever the client sent. */
export async function getFacilityByCcn(ccn: string): Promise<Facility | null> {
  const rows = await queryDatastore<RawProviderInfoRow>(
    DATASET.providerInfo,
    [{ property: "cms_certification_number_ccn", value: ccn, operator: "=" }],
    1,
  );
  if (rows.length === 0) return null;
  return mapFacility(rows[0]);
}

function yearsAgoIsoDate(years: number): string {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
}

/**
 * Pulls health + fire safety deficiencies and penalties for one facility,
 * limited to the last `windowYears` (default 5, matching the plan's "past
 * 3-5 years" requirement), and rolls them into a plain-data summary. No LLM
 * call — this is deterministic, sourced entirely from CMS.
 */
export async function getCmsFindings(facility: Facility, windowYears = 5): Promise<CmsFindings> {
  const since = yearsAgoIsoDate(windowYears);
  const ccnCondition: Condition = {
    property: "cms_certification_number_ccn",
    value: facility.ccn,
    operator: "=",
  };
  const dateCondition: Condition = { property: "survey_date", value: since, operator: ">=" };
  const penaltyDateCondition: Condition = { property: "penalty_date", value: since, operator: ">=" };

  const [healthRows, fireSafetyRows, penaltyRows] = await Promise.all([
    queryDatastore<RawDeficiencyRow>(DATASET.healthDeficiencies, [ccnCondition, dateCondition]),
    queryDatastore<RawDeficiencyRow>(DATASET.fireSafetyDeficiencies, [ccnCondition, dateCondition]),
    queryDatastore<RawPenaltyRow>(DATASET.penalties, [ccnCondition, penaltyDateCondition]),
  ]);

  const deficiencies = [...healthRows, ...fireSafetyRows]
    .map(mapDeficiency)
    .sort((a, b) => (a.surveyDate < b.surveyDate ? 1 : -1));
  const penalties = penaltyRows.map(mapPenalty).sort((a, b) => (a.penaltyDate < b.penaltyDate ? 1 : -1));

  const deficiencyCountBySeverity: Record<string, number> = {};
  for (const d of deficiencies) {
    const key = d.scopeSeverityCode || "unknown";
    deficiencyCountBySeverity[key] = (deficiencyCountBySeverity[key] ?? 0) + 1;
  }

  const totalFinesInDollars = penalties.reduce((sum, p) => sum + (p.fineAmount ?? 0), 0);

  return {
    facility,
    windowYears,
    deficiencies,
    penalties,
    deficiencyCountBySeverity,
    totalFinesInDollars,
  };
}
