"use client";

import { useState } from "react";
import { buildExportHtml } from "@/lib/export-html";
import { isImmediateJeopardy, severityLabel } from "@/lib/severity";
import type { DraftResult, Facility, FacilityStatus, InspectionReport, ResearchBundle } from "@/lib/types";

function StarPills({ facility }: { facility: Facility }) {
  const entries: Array<[string, number | null]> = [
    ["Overall", facility.overallRating],
    ["Health Inspection", facility.healthInspectionRating],
    ["Staffing", facility.staffingRating],
    ["Quality Measures", facility.qualityMeasureRating],
  ];
  return (
    <div className="stars">
      {entries.map(([label, value]) => (
        <span key={label} className="star-pill">
          {label}: {value ?? "n/a"}★
        </span>
      ))}
    </div>
  );
}

function statusLabel(status: FacilityStatus): string {
  switch (status) {
    case "idle":
      return "Not started";
    case "researching":
      return "Researching…";
    case "research_ready":
      return "Ready to draft";
    case "drafting":
      return "Drafting…";
    case "draft_ready":
      return "Draft ready";
    case "reviewed":
      return "Reviewed";
    case "error":
      return "Error";
    default:
      return status;
  }
}

export default function FacilityCard({
  facility,
  status,
  error,
  bundle,
  draft,
  inspectionReport,
  inspectionLoading,
  inspectionError,
  onResearch,
  onGenerateDraft,
  onViewInspectionReport,
  onDraftChange,
  onToggleReviewed,
}: {
  facility: Facility;
  status: FacilityStatus;
  error: string | null;
  bundle: ResearchBundle | null;
  draft: DraftResult | null;
  inspectionReport: InspectionReport | null;
  inspectionLoading: boolean;
  inspectionError: string | null;
  onResearch: () => void;
  onGenerateDraft: () => void;
  onViewInspectionReport: () => void;
  onDraftChange: (draft: DraftResult) => void;
  onToggleReviewed: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const busy = status === "researching" || status === "drafting";

  async function handleCopy() {
    if (!draft) return;
    const html = buildExportHtml(facility, draft);
    await navigator.clipboard.writeText(html);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="facility-card">
      <div className="facility-card-header">
        <div>
          <div className="facility-card-title">{facility.name}</div>
          <div className="facility-card-sub">
            {facility.address}, {facility.city}, {facility.state} {facility.zip} · CCN {facility.ccn}
            {facility.abuseIcon ? " · CMS abuse icon active" : ""}
          </div>
          <StarPills facility={facility} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className={`status-badge status-${status}`}>{statusLabel(status)}</span>
          <button className="btn secondary small" type="button" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Collapse" : "Expand"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="facility-card-body">
          {error && <div className="error-text">{error}</div>}

          <div>
            <div className="section-title">Full inspection report (CMS public data only — no API key needed)</div>
            {inspectionError && <div className="error-text" style={{ marginBottom: 8 }}>{inspectionError}</div>}
            <button className="btn secondary" type="button" onClick={onViewInspectionReport} disabled={inspectionLoading}>
              {inspectionLoading ? "Loading…" : inspectionReport ? "Refresh inspection report" : "View full inspection report"}
            </button>

            {inspectionReport && (
              <div style={{ marginTop: 14 }}>
                <p style={{ fontSize: "0.88rem" }}>
                  {facility.certifiedBeds ?? "n/a"} certified beds · {facility.ownershipType || "ownership type n/a"}
                  {facility.specialFocusStatus ? ` · Special Focus Facility: ${facility.specialFocusStatus}` : ""}
                </p>
                <p style={{ fontSize: "0.88rem" }}>
                  {inspectionReport.cmsFindings.deficiencies.length} deficiencies and{" "}
                  {inspectionReport.cmsFindings.penalties.length} penalties (totaling $
                  {inspectionReport.cmsFindings.totalFinesInDollars.toLocaleString("en-US")}) in the last{" "}
                  {inspectionReport.cmsFindings.windowYears} years.
                </p>
                <p style={{ fontSize: "0.85rem" }}>
                  Verify the full history yourself:{" "}
                  <a href={inspectionReport.proPublicaUrl} target="_blank" rel="noreferrer nofollow">
                    ProPublica Nursing Home Inspect
                  </a>{" "}
                  ·{" "}
                  <a href={inspectionReport.careCompareUrl} target="_blank" rel="noreferrer nofollow">
                    Medicare Care Compare
                  </a>
                </p>

                <div className="section-title" style={{ marginTop: 12 }}>
                  All deficiencies ({inspectionReport.cmsFindings.deficiencies.length})
                </div>
                {inspectionReport.cmsFindings.deficiencies.length === 0 ? (
                  <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                    No deficiencies recorded in the review window.
                  </p>
                ) : (
                  inspectionReport.cmsFindings.deficiencies.map((d, i) => (
                    <div key={i} className="source-item">
                      <strong>
                        [{d.surveyDate}] {d.surveyType} survey — tag {d.tagNumber}
                      </strong>
                      <span
                        className={`confidence-tag ${isImmediateJeopardy(d.scopeSeverityCode) ? "confidence-unverified" : "confidence-verified"}`}
                      >
                        {d.scopeSeverityCode || "?"}
                      </span>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        {severityLabel(d.scopeSeverityCode)}
                        {d.isComplaintDeficiency ? " · complaint-driven" : ""}
                        {d.isInfectionControlDeficiency ? " · infection control" : ""}
                      </div>
                      <div>
                        <strong>{d.category}:</strong> {d.description}
                      </div>
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        {d.corrected}
                        {d.correctionDate ? ` (corrected ${d.correctionDate})` : ""}
                      </div>
                    </div>
                  ))
                )}

                <div className="section-title" style={{ marginTop: 12 }}>
                  All penalties ({inspectionReport.cmsFindings.penalties.length})
                </div>
                {inspectionReport.cmsFindings.penalties.length === 0 ? (
                  <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                    No penalties recorded in the review window.
                  </p>
                ) : (
                  inspectionReport.cmsFindings.penalties.map((p, i) => (
                    <div key={i} className="deficiency-row">
                      <strong>[{p.penaltyDate}]</strong> {p.penaltyType}
                      {p.fineAmount ? ` — $${p.fineAmount.toLocaleString("en-US")}` : ""}
                      {p.paymentDenialLengthDays
                        ? ` — payment denial, ${p.paymentDenialLengthDays} days starting ${p.paymentDenialStartDate}`
                        : ""}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {status === "idle" && (
            <button className="btn" type="button" onClick={onResearch}>
              Research this facility (needs ANTHROPIC_API_KEY — legal actions + media coverage)
            </button>
          )}

          {bundle && (
            <div>
              <div className="section-title">
                Medicare inspection findings (last {bundle.cmsFindings.windowYears} years)
              </div>
              <p style={{ fontSize: "0.88rem", marginTop: 0 }}>
                {bundle.cmsFindings.deficiencies.length} deficiencies found, {bundle.cmsFindings.penalties.length}{" "}
                penalties totaling ${bundle.cmsFindings.totalFinesInDollars.toLocaleString("en-US")} in fines.
              </p>
              {bundle.cmsFindings.deficiencies.slice(0, 8).map((d, i) => (
                <div key={i} className="deficiency-row">
                  <strong>[{d.surveyDate}]</strong> ({d.surveyType}, severity {d.scopeSeverityCode}) {d.category}:{" "}
                  {d.description}
                </div>
              ))}
              {bundle.cmsFindings.deficiencies.length > 8 && (
                <div className="deficiency-row" style={{ color: "var(--text-muted)" }}>
                  + {bundle.cmsFindings.deficiencies.length - 8} more (sent to the draft step; not all shown here)
                </div>
              )}
            </div>
          )}

          {bundle && (
            <div>
              <div className="section-title">Legal actions found ({bundle.legalActions.length})</div>
              {bundle.legalActions.length === 0 ? (
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  No legal actions found via web search. This is not proof none exist — it only means public web
                  search didn't surface any.
                </p>
              ) : (
                bundle.legalActions.map((a, i) => (
                  <div key={i} className="source-item">
                    <strong>{a.actionType}</strong>
                    <span className={`confidence-tag confidence-${a.confidence}`}>{a.confidence}</span>
                    <div>Status: {a.status || "unstated"}</div>
                    <div>{a.summary}</div>
                    <div>
                      Source:{" "}
                      <a href={a.url} target="_blank" rel="noreferrer nofollow">
                        {a.title}
                      </a>{" "}
                      {a.publisher ? `(${a.publisher})` : ""}
                    </div>
                    {a.reviewerNote && <div className="reviewer-note">{a.reviewerNote}</div>}
                  </div>
                ))
              )}
            </div>
          )}

          {bundle && (
            <div>
              <div className="section-title">Media coverage found ({bundle.mediaCoverage.length})</div>
              {bundle.mediaCoverage.length === 0 ? (
                <p style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>No media coverage found.</p>
              ) : (
                bundle.mediaCoverage.map((m, i) => (
                  <div key={i} className="source-item">
                    <div>{m.summary}</div>
                    <div>
                      Source:{" "}
                      <a href={m.url} target="_blank" rel="noreferrer nofollow">
                        {m.title}
                      </a>{" "}
                      {m.publisher ? `(${m.publisher})` : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {status === "research_ready" && (
            <button className="btn" type="button" onClick={onGenerateDraft}>
              Generate draft
            </button>
          )}

          {draft && (
            <div>
              <div className="section-title">Draft</div>
              {draft.reviewerNotes.length > 0 && (
                <div className="reviewer-notes-list">
                  <strong>Reviewer notes — resolve before publishing:</strong>
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                    {draft.reviewerNotes.map((note, i) => (
                      <li key={i}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="meta-fields" style={{ marginTop: 10 }}>
                <label>
                  Meta title
                  <input
                    value={draft.metaTitle}
                    onChange={(e) => onDraftChange({ ...draft, metaTitle: e.target.value })}
                  />
                </label>
                <label>
                  Meta description
                  <input
                    value={draft.metaDescription}
                    onChange={(e) => onDraftChange({ ...draft, metaDescription: e.target.value })}
                  />
                </label>
              </div>
              <textarea
                className="draft-editor"
                value={draft.bodyHtml}
                onChange={(e) =>
                  onDraftChange({ ...draft, bodyHtml: e.target.value, wordCount: countWords(e.target.value) })
                }
              />
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{draft.wordCount} words</p>
              <div className="action-row">
                <button className="btn secondary" type="button" onClick={handleCopy}>
                  {copied ? "Copied!" : "Copy as HTML"}
                </button>
                <button className="btn" type="button" onClick={onToggleReviewed}>
                  {status === "reviewed" ? "Mark not reviewed" : "Mark reviewed"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function countWords(html: string): number {
  const text = html.replace(/<[^>]+>/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}
