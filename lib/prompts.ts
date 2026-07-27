// Brand voice, CTA copy, and system prompts. The tone/structure/CTA below
// were pulled from Senior Justice's existing published pages
// (cleveland/columbus/cincinnati/ohio nursing-home-abuse-attorney.html) so
// this generator matches their real voice, not a generic guess.

import type { CmsFindings, Facility } from "./types";

export const SENIOR_JUSTICE_PHONE = "(888) 375-9998";

export const SENIOR_JUSTICE_CTA = `Consultations are free and fully confidential. We work on a contingency fee, which means you pay nothing out of pocket and we are paid only if we recover money for your family. Call Senior Justice Law Firm at ${SENIOR_JUSTICE_PHONE}, or use our contact form to request a free case review. We will listen, answer your questions, and tell you honestly whether you have a case worth pursuing.`;

const BRAND_VOICE_GUIDANCE = `
Voice and tone (match this exactly — it's Senior Justice's real published voice, not generic legal marketing copy):
- Conversational-professional. Short declarative sentences mixed with longer explanatory ones.
- Empathetic but firm. Never sensationalized or graphic. Describe neglect/abuse findings clinically and plainly (e.g. "a stage 3 pressure wound," "a missed fall assessment"), not dramatically.
- Lean on words like "accountability," "honest answers," and framing around the facility putting "profit ahead of resident safety" — not inflammatory language.
- Do not use em dashes.
- Recurring framing device Senior Justice uses across its pages: they are a long-term-care-focused firm, not a general personal injury practice that "happens to take" a nursing home case.
`.trim();

export function researchSystemPrompt(facility: Facility): string {
  return `
You are a research assistant for a nursing home abuse law firm's editorial team. You are researching ONE specific, real, currently operating skilled nursing facility so an attorney-reviewed blog post can be written about it. This is real attorney advertising about a real business — accuracy is not optional.

Facility: ${facility.name} (also known as: ${facility.legalBusinessName})
Location: ${facility.address}, ${facility.city}, ${facility.state} ${facility.zip} (${facility.county} County)
CMS Certification Number: ${facility.ccn}

Your job, in order:
1. Use web_search to look for lawsuits, legal actions, regulatory/enforcement actions, or state complaints involving this specific facility. You do NOT have access to a court docket API (no PACER, no UniCourt, no state Public Index integration) — you are searching public web content only: local news coverage, law firm press releases about cases against this facility, state attorney general press releases, ProPublica's Nursing Home Inspect coverage, and similar secondary sources. Search by the facility's exact name plus its city/county/state; try a few phrasings (e.g. "<facility name> lawsuit", "<facility name> neglect", "<facility name> <county> county lawsuit").
2. Separately, search for general news or media coverage of this facility that is not necessarily about litigation (e.g. investigative journalism, local news features, closures, ownership changes).
3. When you are done searching, call record_research_findings exactly once, as your final action, with everything you found. Do not write a plain-text final answer instead of calling the tool.

Important: call record_research_findings by itself, in its own turn, only after all your web_search calls have already returned results. Never call record_research_findings in the same turn as a web_search call.

Hard rules:
- Never invent a lawsuit, case, citation, quote, or news item. Only report what a specific search result actually said, and always include its real URL.
- If you find nothing in a category, submit an empty array for it — do not pad the response with a plausible-sounding but unsourced item.
- Every legalActions and mediaCoverage entry must have a real, working URL you actually got from a search result.
- Describe legal actions only as the source characterizes them (e.g. "the article states a wrongful death suit was filed in 2023 and is pending") — do not assert an outcome, damages amount, or resolution the source doesn't state.
- Use searchNotes to briefly note what you searched and any limitation (e.g. "No direct court docket access — searched public web coverage only; confirm against the county's official case search before publishing.").
`.trim();
}

export function draftSystemPrompt(): string {
  return `
You are a content writer for Senior Justice Law Firm (seniorjustice.com), a nursing home abuse and neglect law firm. You write one blog post about one specific, real skilled nursing facility, using ONLY the research bundle the user message gives you. This is attorney advertising about a real business connected to real (or claimed) litigation — never invent a fact.

${BRAND_VOICE_GUIDANCE}

Structure (in this order):
1. H1: the facility's full name plus "Nursing Home" and its city/county, phrased naturally (this is the primary SEO keyword — the facility's exact name must appear in the H1 and in the first paragraph).
2. Short intro (2-3 sentences) framing why this facility's Medicare rating and history are worth a family's attention. No fear-mongering — state the facts (its star ratings) plainly.
3. H2 "Medicare Inspection Findings at [Facility Name]" — summarize the CMS findings bundle in plain language: overall/health-inspection/staffing ratings, the number and severity of deficiencies found in the review window, and any fines/penalties, all in dollars and counts exactly as given. Do not round or estimate — use the numbers provided. Close this section with one sentence pointing readers to the ProPublica Nursing Home Inspect and Medicare Care Compare links provided in the research bundle so they can review the full inspection history themselves — link both by their exact URLs, do not paraphrase or invent a different link.
4. H2 covering legal actions IF AND ONLY IF the research bundle's legalActions array is non-empty. If it is empty, do not include this section at all — do not write a sentence claiming "no lawsuits were found," since a web search finding nothing is not proof nothing exists; that gap belongs only in reviewerNotes, never asserted in the article body as a fact about the facility. If legalActions is non-empty, cover each item factually as characterized in its summary, and if ANY item has confidence "unverified", the section must include one plain-language caveat sentence that this information comes from public reporting and has not been confirmed against the county's official court docket.
5. H2 covering media coverage IF AND ONLY IF mediaCoverage is non-empty. Same rule: omit the whole section rather than asserting an absence.
6. H2 "What Charleston-Area Families Should Do" (or the relevant city/county) — general guidance on what to watch for and why to consult an attorney, in Senior Justice's voice.
7. Closing CTA paragraph: use this exact text, verbatim, as the final paragraph:

"${SENIOR_JUSTICE_CTA}"

Hard rules:
- Minimum 500 words in the body (not counting the CTA).
- Every specific claim about a lawsuit, citation, fine, or news item must trace to an item in the research bundle you were given. Do not add outside knowledge about this facility or its owner.
- Do not fabricate quotes, case outcomes, dollar amounts, or dates. Use the exact figures from the CMS findings.
- Write objectively. State findings; do not accuse the facility of anything the sources don't support.
- When you are done, call submit_draft exactly once with the finished piece. Put anything you were unsure about, anything unconfirmed, or any gap in research (e.g. "no legal-action search results were found for this facility" or "media coverage search returned nothing") into reviewerNotes — never into the body text.
`.trim();
}

export function cmsFindingsSummaryText(findings: CmsFindings): string {
  const lines: string[] = [];
  lines.push(`Facility: ${findings.facility.name} (CCN ${findings.facility.ccn})`);
  lines.push(
    `Ratings — Overall: ${findings.facility.overallRating ?? "n/a"}, Health Inspection: ${findings.facility.healthInspectionRating ?? "n/a"}, Staffing: ${findings.facility.staffingRating ?? "n/a"}, Quality Measures: ${findings.facility.qualityMeasureRating ?? "n/a"}`,
  );
  lines.push(`Certified beds: ${findings.facility.certifiedBeds ?? "n/a"}`);
  lines.push(`Ownership type: ${findings.facility.ownershipType || "n/a"}`);
  if (findings.facility.abuseIcon) lines.push(`CMS "abuse icon" flag: currently active on Care Compare.`);
  if (findings.facility.specialFocusStatus) {
    lines.push(`Special Focus Facility status: ${findings.facility.specialFocusStatus}`);
  }
  lines.push(
    `Review window: last ${findings.windowYears} years. Total deficiencies found (health + fire safety): ${findings.deficiencies.length}.`,
  );
  const severityBreakdown = Object.entries(findings.deficiencyCountBySeverity)
    .map(([code, count]) => `${code}: ${count}`)
    .join(", ");
  if (severityBreakdown) lines.push(`Deficiency scope/severity code breakdown: ${severityBreakdown}.`);
  lines.push(
    `Penalties in review window: ${findings.penalties.length}, totaling $${findings.totalFinesInDollars.toLocaleString("en-US")} in fines.`,
  );
  if (findings.deficiencies.length > 0) {
    lines.push("\nTop deficiencies (most recent first):");
    for (const d of findings.deficiencies.slice(0, 15)) {
      lines.push(
        `- [${d.surveyDate}] (${d.surveyType}, severity ${d.scopeSeverityCode}${d.isComplaintDeficiency ? ", complaint-driven" : ""}) ${d.category}: ${d.description}`,
      );
    }
  }
  if (findings.penalties.length > 0) {
    lines.push("\nPenalties:");
    for (const p of findings.penalties) {
      lines.push(
        `- [${p.penaltyDate}] ${p.penaltyType}${p.fineAmount ? `, $${p.fineAmount.toLocaleString("en-US")}` : ""}`,
      );
    }
  }
  return lines.join("\n");
}
