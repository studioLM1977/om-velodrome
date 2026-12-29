import { NextRequest, NextResponse } from "next/server";
import { searchAll } from "@/lib/football";
import { parseSeasonParam } from "@/lib/football/config";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = sp.get("q") || "";
    const season = parseSeasonParam(sp.get("season"));
    const results = await searchAll(q, season);
    return NextResponse.json(
      { results },
      { headers: buildApiCacheHeaders(300) },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
