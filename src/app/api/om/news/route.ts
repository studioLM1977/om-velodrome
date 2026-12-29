import { NextRequest, NextResponse } from "next/server";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";
import { getOmOfficialNews } from "@/lib/football/om-news";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const rawLimit = Number.parseInt(sp.get("limit") ?? "6", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(12, rawLimit))
      : 6;
    const refresh = sp.get("refresh") === "1";

    const { items, updatedAt } = await getOmOfficialNews(limit, refresh);
    return NextResponse.json(
      { items, updatedAt, source: "om.fr" },
      {
        headers: buildApiCacheHeaders(900, {
          forceRefresh: refresh,
          degraded: items.length === 0,
        }),
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
