import { NextRequest, NextResponse } from "next/server";
import { getSquadEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";

export async function GET(req: NextRequest) {
  try {
    const season = parseSeasonParam(req.nextUrl.searchParams.get("season"));
    const refresh = req.nextUrl.searchParams.get("refresh") === "1";
    const env = await getSquadEnvelope(season, refresh);
    return NextResponse.json(env, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
