import { NextRequest, NextResponse } from "next/server";
import { searchFacilities } from "@/lib/cms";

// Facility discovery: state + county + "N stars and below". Pure CMS lookup,
// no LLM call, so this stays fast even for a whole county.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const state = typeof body?.state === "string" ? body.state.trim() : "";
  const county = typeof body?.county === "string" ? body.county.trim() : "";
  const maxOverallRating = Number(body?.maxOverallRating);

  if (!state || state.length !== 2) {
    return NextResponse.json({ error: "state must be a 2-letter state code, e.g. 'SC'" }, { status: 400 });
  }
  if (!county) {
    return NextResponse.json({ error: "county is required, e.g. 'Charleston'" }, { status: 400 });
  }
  if (!Number.isInteger(maxOverallRating) || maxOverallRating < 1 || maxOverallRating > 5) {
    return NextResponse.json({ error: "maxOverallRating must be an integer 1-5" }, { status: 400 });
  }

  try {
    const facilities = await searchFacilities({ state, county, maxOverallRating });
    return NextResponse.json({ facilities });
  } catch (err) {
    console.error("facility search failed", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Facility search failed" },
      { status: 502 },
    );
  }
}
