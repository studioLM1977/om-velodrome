import { NextRequest, NextResponse } from "next/server";
import { getMatchesEnvelope } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { generateMatchIcs } from "@/lib/football/ics";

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
    const env = await getMatchesEnvelope(season, false);
    const match = env.data.find((m) => m.id === matchId);
    if (!match) {
      return NextResponse.json({ error: "Match introuvable" }, { status: 404 });
    }
    if (match.status.shortApiCode === "TBD" || match.status.code === "POSTPONED") {
      return NextResponse.json({ error: "Date ou horaire à confirmer" }, { status: 409 });
    }
    const ics = generateMatchIcs(match);
    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="om-match-${match.id}.ics"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
