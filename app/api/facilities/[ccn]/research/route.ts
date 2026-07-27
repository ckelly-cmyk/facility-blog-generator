import { NextRequest, NextResponse } from "next/server";
import { getCmsFindings, getFacilityByCcn } from "@/lib/cms";
import { docketProvider } from "@/lib/docket-provider";
import type { ResearchBundle } from "@/lib/types";

export const maxDuration = 300; // web_search can take a while across several search rounds

export async function POST(_req: NextRequest, { params }: { params: Promise<{ ccn: string }> }) {
  const { ccn } = await params;

  try {
    // Always re-fetch the facility record fresh from CMS by CCN, rather than
    // trusting whatever facility data the client sent — this is the record
    // that ultimately feeds legal-content generation.
    const facility = await getFacilityByCcn(ccn);
    if (!facility) {
      return NextResponse.json({ error: `No facility found for CCN ${ccn}` }, { status: 404 });
    }

    const [cmsFindings, research] = await Promise.all([
      getCmsFindings(facility),
      docketProvider.findLegalActionsAndMedia(facility),
    ]);

    const bundle: ResearchBundle = {
      facility,
      cmsFindings,
      legalActions: research.legalActions,
      mediaCoverage: research.mediaCoverage,
      researchedAt: new Date().toISOString(),
    };

    return NextResponse.json({ bundle, searchNotes: research.searchNotes });
  } catch (err) {
    console.error(`research failed for CCN ${ccn}`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Research failed" },
      { status: 502 },
    );
  }
}
