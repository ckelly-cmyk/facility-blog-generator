import { NextRequest, NextResponse } from "next/server";
import { getCmsFindings, getFacilityByCcn } from "@/lib/cms";
import { careCompareUrl, proPublicaUrl } from "@/lib/public-links";
import type { InspectionReport } from "@/lib/types";

// CMS-only inspection report: every deficiency and penalty in the review
// window, plus deterministic public reference links (ProPublica's Nursing
// Home Inspect, Medicare Care Compare). No Anthropic call at all — this
// works today without ANTHROPIC_API_KEY configured, unlike /research and
// /draft, which need it for the web-search and drafting steps.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ ccn: string }> }) {
  const { ccn } = await params;

  try {
    const facility = await getFacilityByCcn(ccn);
    if (!facility) {
      return NextResponse.json({ error: `No facility found for CCN ${ccn}` }, { status: 404 });
    }

    const cmsFindings = await getCmsFindings(facility);

    const report: InspectionReport = {
      facility,
      cmsFindings,
      proPublicaUrl: proPublicaUrl(ccn),
      careCompareUrl: careCompareUrl(ccn),
      generatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ report });
  } catch (err) {
    console.error(`inspection report failed for CCN ${ccn}`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Inspection report failed" },
      { status: 502 },
    );
  }
}
