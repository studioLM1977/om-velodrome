import { NextRequest, NextResponse } from "next/server";
import { getStandingsEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(req: NextRequest) {
  try {
    const season = parseSeasonParam(req.nextUrl.searchParams.get("season"));
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const env = await getStandingsEnvelope(season, refresh);
    return NextResponse.json(env, {
      headers: buildApiCacheHeaders(3600, {
        forceRefresh: refresh,
        degraded: Boolean(env.stale || (env.source === "demo" && env.notice)),
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
