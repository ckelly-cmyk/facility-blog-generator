// Pluggable interface for finding legal actions + media coverage about a
// facility. The demo implementation searches the public web (no UniCourt
// subscription yet). Swapping in a real docket API later means adding a new
// class here that implements the same interface — nothing else in the app
// (the research route, the UI) needs to change.

import { callForStructuredResult } from "./anthropic";
import { researchSystemPrompt } from "./prompts";
import type { Facility, LegalAction, MediaCoverageItem } from "./types";

export interface FacilityResearchResult {
  legalActions: LegalAction[];
  mediaCoverage: MediaCoverageItem[];
  searchNotes: string;
}

export interface DocketProvider {
  findLegalActionsAndMedia(facility: Facility): Promise<FacilityResearchResult>;
}

const RECORD_FINDINGS_TOOL_NAME = "record_research_findings";

const sourcedItemProperties = {
  title: { type: "string", description: "Headline or short label for this finding" },
  url: { type: "string", description: "Direct URL to the source" },
  publisher: { type: "string", description: "Publication or site name, empty string if unknown" },
  datePublished: { type: "string", description: "Date of the source article/document (any format found), empty string if unknown" },
  summary: {
    type: "string",
    description: "2-4 sentence factual summary of what the source says, no embellishment beyond the source",
  },
};

const recordFindingsTool = {
  name: RECORD_FINDINGS_TOOL_NAME,
  description:
    "Call this exactly once, after you have finished searching, to submit everything you found about the facility. Do not produce a plain-text final answer instead of calling this.",
  input_schema: {
    type: "object",
    properties: {
      legalActions: {
        type: "array",
        description:
          "Lawsuits, regulatory actions, or enforcement actions against this facility found via web search, described only as characterized by the source — never invented.",
        items: {
          type: "object",
          properties: {
            actionType: {
              type: "string",
              description: "e.g. 'Wrongful death lawsuit', 'State survey agency enforcement action', 'Class action'",
            },
            status: {
              type: "string",
              description: "Status as stated by the source (e.g. 'filed 2023, case pending'). Empty string if the source doesn't say.",
            },
            ...sourcedItemProperties,
          },
          required: ["actionType", "status", "title", "url", "publisher", "datePublished", "summary"],
        },
      },
      mediaCoverage: {
        type: "array",
        description: "General news or media coverage specifically about this facility (not necessarily litigation).",
        items: {
          type: "object",
          properties: sourcedItemProperties,
          required: ["title", "url", "publisher", "datePublished", "summary"],
        },
      },
      searchNotes: {
        type: "string",
        description:
          "Brief note on what you searched for and any limitation, e.g. 'No direct court docket access — searched public web coverage only.'",
      },
    },
    required: ["legalActions", "mediaCoverage", "searchNotes"],
  },
};

const webSearchTool = {
  // Confirmed current as of this build against platform.claude.com's live
  // web search tool docs (adds response_inclusion over _20260209; both
  // support dynamic filtering on Opus 4.8).
  type: "web_search_20260318",
  name: "web_search",
  max_uses: 8,
};

const UNVERIFIED_LEGAL_ACTION_NOTE =
  "Sourced via public web search, not a court records API (no UniCourt subscription yet) — confirm against the county's official court case search (e.g. the South Carolina Public Index for SC facilities) or a paid docket service before publishing.";

export class WebSearchDocketProvider implements DocketProvider {
  async findLegalActionsAndMedia(facility: Facility): Promise<FacilityResearchResult> {
    const { result, missingResult, stopReason } = await callForStructuredResult<{
      legalActions: Array<Omit<LegalAction, "confidence" | "reviewerNote">>;
      mediaCoverage: Array<Omit<MediaCoverageItem, "confidence" | "reviewerNote">>;
      searchNotes: string;
    }>({
      system: researchSystemPrompt(facility),
      userMessage: `Research ${facility.name} in ${facility.city}, ${facility.county} County, ${facility.state}.`,
      tools: [webSearchTool, recordFindingsTool],
      resultToolName: RECORD_FINDINGS_TOOL_NAME,
      maxTokens: 8000,
    });

    if (missingResult || !result) {
      return {
        legalActions: [],
        mediaCoverage: [],
        searchNotes: `Research call did not return structured findings (stop_reason: ${stopReason ?? "unknown"}). Treat this facility's legal-action and media research as not yet done — retry, or research manually.`,
      };
    }

    const legalActions: LegalAction[] = (result.legalActions ?? []).map((item) => ({
      ...item,
      confidence: "unverified",
      reviewerNote: UNVERIFIED_LEGAL_ACTION_NOTE,
    }));

    const mediaCoverage: MediaCoverageItem[] = (result.mediaCoverage ?? []).map((item) => ({
      ...item,
      confidence: "verified", // the article itself is a real, checkable source at the given URL
      reviewerNote: null,
    }));

    return {
      legalActions,
      mediaCoverage,
      searchNotes: result.searchNotes ?? "",
    };
  }
}

export const docketProvider: DocketProvider = new WebSearchDocketProvider();
