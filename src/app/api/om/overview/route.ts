import { NextRequest, NextResponse } from "next/server";
import { getOverviewEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(req: NextRequest) {
  try {
    const season = parseSeasonParam(req.nextUrl.searchParams.get("season"));
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const payload = await getOverviewEnvelope(season, refresh);
    return NextResponse.json(payload, {
      headers: buildApiCacheHeaders(1800, {
        forceRefresh: refresh,
        hasLiveMatch: payload.hasLiveMatch,
        degraded: Boolean(payload.stale || (payload.source === "demo" && payload.notice)),
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
