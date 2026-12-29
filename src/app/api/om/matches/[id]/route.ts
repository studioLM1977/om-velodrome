import { getChannels } from "@/lib/football/broadcast";
import { NextRequest, NextResponse } from "next/server";
import { getMatchDetailEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const matchId = Number.parseInt(id, 10);
    if (Number.isNaN(matchId) || matchId <= 0) {
      return NextResponse.json({ error: "Identifiant de match invalide" }, { status: 400 });
    }
    const season = parseSeasonParam(req.nextUrl.searchParams.get("season"));
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const env = await getMatchDetailEnvelope(matchId, season, refresh);
    if (!env.data) {
      return NextResponse.json({ error: "Match introuvable" }, { status: 404 });
    }
    const channels = env.data.channels ?? (env.source === "demo" || env.data.status.code === "FINISHED"
      ? [] : await getChannels(env.data));
    return NextResponse.json({ ...env, data: { ...env.data, channels } }, {
      headers: buildApiCacheHeaders(1800, {
        forceRefresh: refresh,
        hasLiveMatch: env.hasLiveMatch,
        degraded: Boolean(env.stale || (env.source === "demo" && env.notice)),
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
