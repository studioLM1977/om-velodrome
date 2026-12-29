import { NextRequest, NextResponse } from "next/server";
import { getMatchesEnvelope } from "@/lib/football";
import { formatSeasonLabel, parseSeasonParam } from "@/lib/football/config";
import { generateCalendarIcs } from "@/lib/football/ics";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const season = parseSeasonParam(sp.get("season"));
    const competition = sp.get("competition") || "all";
    const env = await getMatchesEnvelope(season, false);
    const matches = env.data.filter(
      (m) => competition === "all" || m.competition.key === competition,
    );
    const label = `OM ${formatSeasonLabel(season)}`;
    const ics = generateCalendarIcs(matches, label);

    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="om-calendrier-${season}-${season + 1}.ics"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
