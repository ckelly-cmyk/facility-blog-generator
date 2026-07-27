import { NextRequest, NextResponse } from "next/server";
import { getCmsFindings, getFacilityByCcn } from "@/lib/cms";
import { docketProvider } from "@/lib/docket-provider";
import { careCompareUrl, proPublicaUrl } from "@/lib/public-links";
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

    // CMS findings (deficiencies/penalties) are pure public data and never
    // depend on Anthropic. The docket/media search does (it's a web_search +
    // Claude call), so don't let a failure there — e.g. ANTHROPIC_API_KEY not
    // configured yet — take down the CMS half too. Settle both independently.
    const [cmsResult, researchResult] = await Promise.allSettled([
      getCmsFindings(facility),
      docketProvider.findLegalActionsAndMedia(facility),
    ]);

    if (cmsResult.status === "rejected") {
      throw cmsResult.reason;
    }
    const cmsFindings = cmsResult.value;

    const research =
      researchResult.status === "fulfilled"
        ? researchResult.value
        : {
            legalActions: [],
            mediaCoverage: [],
            searchNotes: `Legal-action/media search failed (${
              researchResult.reason instanceof Error ? researchResult.reason.message : "unknown error"
            }). This is usually because ANTHROPIC_API_KEY isn't configured yet — CMS inspection data above is unaffected and doesn't need it.`,
          };

    const bundle: ResearchBundle = {
      facility,
      cmsFindings,
      legalActions: research.legalActions,
      mediaCoverage: research.mediaCoverage,
      proPublicaUrl: proPublicaUrl(ccn),
      careCompareUrl: careCompareUrl(ccn),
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
