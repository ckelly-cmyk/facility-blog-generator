// CMS's standard "scope and severity" grid used on every nursing home survey
// citation. This is the same public grid ProPublica's Nursing Home Inspect
// tool annotates citations with (from CMS's State Operations Manual) — not
// something specific to this app, just documented plainly so a reviewer
// doesn't need to look up what a bare letter code like "G" means.

export const SEVERITY_SCOPE_LABELS: Record<string, string> = {
  A: "Isolated — no actual harm, with potential for minimal harm",
  B: "Pattern — no actual harm, with potential for minimal harm",
  C: "Widespread — no actual harm, with potential for minimal harm",
  D: "Isolated — no actual harm, with potential for more than minimal harm",
  E: "Pattern — no actual harm, with potential for more than minimal harm",
  F: "Widespread — no actual harm, with potential for more than minimal harm",
  G: "Isolated — actual harm that is not immediate jeopardy",
  H: "Pattern — actual harm that is not immediate jeopardy",
  I: "Widespread — actual harm that is not immediate jeopardy",
  J: "Isolated — immediate jeopardy to resident health or safety",
  K: "Pattern — immediate jeopardy to resident health or safety",
  L: "Widespread — immediate jeopardy to resident health or safety",
};

export function severityLabel(code: string | null | undefined): string {
  if (!code) return "Severity/scope not specified";
  return SEVERITY_SCOPE_LABELS[code.trim().toUpperCase()] ?? `Severity/scope code "${code}" (not in the standard A-L grid)`;
}

/** J/K/L = immediate jeopardy — CMS's most serious tier. Useful for highlighting in an overview. */
export function isImmediateJeopardy(code: string | null | undefined): boolean {
  return !!code && ["J", "K", "L"].includes(code.trim().toUpperCase());
}
