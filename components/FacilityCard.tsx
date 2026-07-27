"use client";

import { useState } from "react";
import { buildExportHtml } from "@/lib/export-html";
import type { DraftResult, Facility, FacilityStatus, ResearchBundle } from "@/lib/types";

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
  onResearch,
  onGenerateDraft,
  onDraftChange,
  onToggleReviewed,
}: {
  facility: Facility;
  status: FacilityStatus;
  error: string | null;
  bundle: ResearchBundle | null;
  draft: DraftResult | null;
  onResearch: () => void;
  onGenerateDraft: () => void;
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

          {status === "idle" && (
            <button className="btn" type="button" onClick={onResearch}>
              Research this facility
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
