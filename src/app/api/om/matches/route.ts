import { NextRequest, NextResponse } from "next/server";
import { getMatchesEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const season = parseSeasonParam(sp.get("season"));
    const refresh = sp.get("refresh") === "1";
    const competition = sp.get("competition") || "all";
    const venue = sp.get("venue") || "all";
    const status = sp.get("status") || "all";

    const env = await getMatchesEnvelope(season, refresh);
    const filtered = env.data.filter((m) => {
      if (competition !== "all" && m.competition.key !== competition) {
        return false;
      }
      if (venue === "home" && !m.isHome) return false;
      if (venue === "away" && m.isHome) return false;
      if (status === "upcoming" && m.status.code !== "UPCOMING" && m.status.code !== "POSTPONED") {
        return false;
      }
      if (status === "finished" && m.status.code !== "FINISHED") {
        return false;
      }
      return true;
    });

    return NextResponse.json(
      { ...env, data: filtered },
      {
        headers: buildApiCacheHeaders(1800, {
          forceRefresh: refresh,
          hasLiveMatch: env.hasLiveMatch,
          degraded: Boolean(env.stale || (env.source === "demo" && env.notice)),
        }),
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
