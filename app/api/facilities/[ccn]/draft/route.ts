import { NextRequest, NextResponse } from "next/server";
import { callForStructuredResult } from "@/lib/anthropic";
import { cmsFindingsSummaryText, draftSystemPrompt } from "@/lib/prompts";
import type { DraftResult, ResearchBundle } from "@/lib/types";

export const maxDuration = 300;

const SUBMIT_DRAFT_TOOL_NAME = "submit_draft";

const submitDraftTool = {
  name: SUBMIT_DRAFT_TOOL_NAME,
  description: "Call this exactly once, when the article is finished, to submit it.",
  input_schema: {
    type: "object",
    properties: {
      metaTitle: {
        type: "string",
        description: "SEO title tag, formula: '[Facility Name] Nursing Home Abuse Lawyer | Senior Justice Law Firm'",
      },
      metaDescription: {
        type: "string",
        description: "SEO meta description naming the facility and county, ending with the phone number.",
      },
      bodyHtml: {
        type: "string",
        description:
          "The full article body as semantic HTML (h1, h2, p, ul/li as needed). Do not include <html>/<head>/<body> wrapper tags — body content only. Must end with the CTA paragraph verbatim.",
      },
      reviewerNotes: {
        type: "array",
        items: { type: "string" },
        description:
          "Anything unconfirmed, any research gap, or anything a human should double-check before this is published. Never information that belongs in the article body.",
      },
    },
    required: ["metaTitle", "metaDescription", "bodyHtml", "reviewerNotes"],
  },
};

function countWords(html: string): number {
  const text = html.replace(/<[^>]+>/g, " ");
  return text.split(/\s+/).filter(Boolean).length;
}

function researchBundleToUserMessage(bundle: ResearchBundle): string {
  const parts: string[] = [];
  parts.push(`Facility: ${bundle.facility.name}, ${bundle.facility.city}, ${bundle.facility.county} County, ${bundle.facility.state}`);
  parts.push("\n--- CMS FINDINGS (authoritative — cite exact figures) ---");
  parts.push(cmsFindingsSummaryText(bundle.cmsFindings));

  parts.push("\n--- LEGAL ACTIONS FOUND (may be empty) ---");
  if (bundle.legalActions.length === 0) {
    parts.push("(none found — do not include a legal-actions section in the article)");
  } else {
    bundle.legalActions.forEach((a, i) => {
      parts.push(
        `${i + 1}. [${a.confidence}] ${a.actionType} — status: ${a.status || "unstated"}\n   Source: ${a.title} (${a.url})\n   Summary: ${a.summary}${a.reviewerNote ? `\n   Reviewer note: ${a.reviewerNote}` : ""}`,
      );
    });
  }

  parts.push("\n--- MEDIA COVERAGE FOUND (may be empty) ---");
  if (bundle.mediaCoverage.length === 0) {
    parts.push("(none found — do not include a media-coverage section in the article)");
  } else {
    bundle.mediaCoverage.forEach((m, i) => {
      parts.push(`${i + 1}. ${m.title} (${m.url}) — ${m.publisher || "unknown publisher"}\n   Summary: ${m.summary}`);
    });
  }

  parts.push("\n--- PUBLIC VERIFICATION LINKS (always available — cite these, don't invent others) ---");
  parts.push(`ProPublica Nursing Home Inspect: ${bundle.proPublicaUrl}`);
  parts.push(`Medicare Care Compare: ${bundle.careCompareUrl}`);

  return parts.join("\n");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ ccn: string }> }) {
  const { ccn } = await params;
  const body = await req.json().catch(() => null);
  const bundle = body?.bundle as ResearchBundle | undefined;

  if (!bundle || !bundle.facility || bundle.facility.ccn !== ccn) {
    return NextResponse.json(
      { error: "Request body must include the research bundle for this facility (bundle.facility.ccn must match the URL)." },
      { status: 400 },
    );
  }

  try {
    const { result, missingResult, stopReason } = await callForStructuredResult<{
      metaTitle: string;
      metaDescription: string;
      bodyHtml: string;
      reviewerNotes: string[];
    }>({
      system: draftSystemPrompt(),
      userMessage: researchBundleToUserMessage(bundle),
      tools: [submitDraftTool],
      resultToolName: SUBMIT_DRAFT_TOOL_NAME,
      maxTokens: 8000,
    });

    if (missingResult || !result) {
      return NextResponse.json(
        { error: `Draft generation did not return a structured result (stop_reason: ${stopReason ?? "unknown"}). Try again.` },
        { status: 502 },
      );
    }

    const draft: DraftResult = {
      metaTitle: result.metaTitle,
      metaDescription: result.metaDescription,
      bodyHtml: result.bodyHtml,
      wordCount: countWords(result.bodyHtml),
      reviewerNotes: result.reviewerNotes ?? [],
    };

    return NextResponse.json({ draft });
  } catch (err) {
    console.error(`draft generation failed for CCN ${ccn}`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Draft generation failed" },
      { status: 502 },
    );
  }
}
