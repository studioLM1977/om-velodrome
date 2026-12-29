import { NextRequest, NextResponse } from "next/server";
import { getPlayerDetailEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const playerId = Number.parseInt(id, 10);
    if (Number.isNaN(playerId) || playerId <= 0) {
      return NextResponse.json({ error: "Identifiant de joueur invalide" }, { status: 400 });
    }
    const season = parseSeasonParam(req.nextUrl.searchParams.get("season"));
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const env = await getPlayerDetailEnvelope(playerId, season, refresh);
    if (!env.data) {
      return NextResponse.json({ error: "Joueur introuvable" }, { status: 404 });
    }
    return NextResponse.json(env, {
      headers: buildApiCacheHeaders(21600, {
        forceRefresh: refresh,
        degraded: Boolean(env.stale || (env.source === "demo" && env.notice)),
      }),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
