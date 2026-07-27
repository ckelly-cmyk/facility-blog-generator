// Deterministic public reference links built from a facility's CMS
// Certification Number — no search, no scraping, no LLM call. Both patterns
// were confirmed live while building this (CCN 105217 / North Beach
// Healthcare and Rehabilitation Center resolved correctly on both sites).

export function proPublicaUrl(ccn: string): string {
  return `https://projects.propublica.org/nursing-homes/homes/h-${ccn}`;
}

export function careCompareUrl(ccn: string): string {
  return `https://www.medicare.gov/care-compare/details/nursing-home/${ccn}`;
}
