"use client";

import { useEffect, useState } from "react";
import FacilityCard from "@/components/FacilityCard";
import SearchForm, { SearchFormValues } from "@/components/SearchForm";
import type { DraftResult, Facility, FacilityStatus, ResearchBundle } from "@/lib/types";

const STORAGE_KEY = "facility-blog-generator-state-v1";

interface PersistedState {
  searchValues: SearchFormValues;
  facilities: Facility[];
  statuses: Record<string, FacilityStatus>;
  bundles: Record<string, ResearchBundle>;
  drafts: Record<string, DraftResult>;
}

const DEFAULT_SEARCH: SearchFormValues = { state: "SC", county: "Charleston", maxOverallRating: 2 };

export default function Home() {
  const [searchValues, setSearchValues] = useState<SearchFormValues>(DEFAULT_SEARCH);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [statuses, setStatuses] = useState<Record<string, FacilityStatus>>({});
  const [bundles, setBundles] = useState<Record<string, ResearchBundle>>({});
  const [drafts, setDrafts] = useState<Record<string, DraftResult>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Load persisted state on mount (client-only — localStorage doesn't exist during SSR).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: PersistedState = JSON.parse(raw);
        setSearchValues(parsed.searchValues ?? DEFAULT_SEARCH);
        setFacilities(parsed.facilities ?? []);
        setStatuses(parsed.statuses ?? {});
        setBundles(parsed.bundles ?? {});
        setDrafts(parsed.drafts ?? {});
      }
    } catch {
      // Corrupt/old localStorage payload — ignore and start fresh.
    }
    setHydrated(true);
  }, []);

  // Persist on every change (skip the very first render before hydration finishes,
  // so we don't overwrite storage with defaults before the real state loads).
  useEffect(() => {
    if (!hydrated) return;
    const state: PersistedState = { searchValues, facilities, statuses, bundles, drafts };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [hydrated, searchValues, facilities, statuses, bundles, drafts]);

  async function handleSearch(values: SearchFormValues) {
    setSearchValues(values);
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetch("/api/facilities/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      setFacilities(data.facilities as Facility[]);
      // Reset per-facility state for a fresh county search, but keep any
      // work already done for facilities we've seen before (keyed by CCN).
      setStatuses((prev) => {
        const next = { ...prev };
        for (const f of data.facilities as Facility[]) {
          if (!next[f.ccn]) next[f.ccn] = "idle";
        }
        return next;
      });
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearchLoading(false);
    }
  }

  async function handleResearch(facility: Facility) {
    setStatuses((prev) => ({ ...prev, [facility.ccn]: "researching" }));
    setErrors((prev) => ({ ...prev, [facility.ccn]: null }));
    try {
      const res = await fetch(`/api/facilities/${facility.ccn}/research`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Research failed");
      setBundles((prev) => ({ ...prev, [facility.ccn]: data.bundle as ResearchBundle }));
      setStatuses((prev) => ({ ...prev, [facility.ccn]: "research_ready" }));
    } catch (err) {
      setStatuses((prev) => ({ ...prev, [facility.ccn]: "error" }));
      setErrors((prev) => ({ ...prev, [facility.ccn]: err instanceof Error ? err.message : "Research failed" }));
    }
  }

  async function handleGenerateDraft(facility: Facility) {
    const bundle = bundles[facility.ccn];
    if (!bundle) return;
    setStatuses((prev) => ({ ...prev, [facility.ccn]: "drafting" }));
    setErrors((prev) => ({ ...prev, [facility.ccn]: null }));
    try {
      const res = await fetch(`/api/facilities/${facility.ccn}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bundle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Draft generation failed");
      setDrafts((prev) => ({ ...prev, [facility.ccn]: data.draft as DraftResult }));
      setStatuses((prev) => ({ ...prev, [facility.ccn]: "draft_ready" }));
    } catch (err) {
      setStatuses((prev) => ({ ...prev, [facility.ccn]: "error" }));
      setErrors((prev) => ({
        ...prev,
        [facility.ccn]: err instanceof Error ? err.message : "Draft generation failed",
      }));
    }
  }

  function handleDraftChange(ccn: string, draft: DraftResult) {
    setDrafts((prev) => ({ ...prev, [ccn]: draft }));
  }

  function handleToggleReviewed(ccn: string) {
    setStatuses((prev) => ({ ...prev, [ccn]: prev[ccn] === "reviewed" ? "draft_ready" : "reviewed" }));
  }

  return (
    <div className="container">
      <div className="app-header">
        <h1>Nursing Home Facility Blog Generator</h1>
        <p>
          Internal demo. Finds facilities in a county rated at or below a chosen star threshold (via the official CMS
          Provider Data Catalog), researches each one's inspection history plus any legal actions or media coverage
          found via web search, and drafts a reviewable blog post per facility.
        </p>
      </div>

      <div className="banner">
        <strong>Nothing here publishes automatically.</strong> Legal-action findings come from public web search, not
        a court docket API — every one is flagged for manual confirmation before use. Review every draft before it
        goes anywhere.
      </div>

      <SearchForm onSearch={handleSearch} loading={searchLoading} initialValues={searchValues} />
      {searchError && <div className="error-text" style={{ marginBottom: 16 }}>{searchError}</div>}

      {facilities.length > 0 && (
        <div className="facility-list">
          {facilities.map((facility) => (
            <FacilityCard
              key={facility.ccn}
              facility={facility}
              status={statuses[facility.ccn] ?? "idle"}
              error={errors[facility.ccn] ?? null}
              bundle={bundles[facility.ccn] ?? null}
              draft={drafts[facility.ccn] ?? null}
              onResearch={() => handleResearch(facility)}
              onGenerateDraft={() => handleGenerateDraft(facility)}
              onDraftChange={(draft) => handleDraftChange(facility.ccn, draft)}
              onToggleReviewed={() => handleToggleReviewed(facility.ccn)}
            />
          ))}
        </div>
      )}

      {hydrated && facilities.length === 0 && !searchLoading && (
        <p style={{ color: "var(--text-muted)" }}>Run a search above to find facilities.</p>
      )}
    </div>
  );
}
