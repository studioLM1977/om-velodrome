import { NextRequest, NextResponse } from "next/server";
import { buildApiCacheHeaders } from "@/lib/football/http-cache";
import { getOmNews } from "@/lib/football/om-news";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const rawLimit = Number.parseInt(sp.get("limit") ?? "6", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(36, rawLimit))
      : 6;
    const refresh = sp.get("refresh") === "1";

    const feed = await getOmNews(limit, refresh);
    return NextResponse.json(
      feed,
      {
        headers: buildApiCacheHeaders(300, {
          forceRefresh: refresh,
          degraded: feed.unavailable.length > 0 || feed.staleSources.length > 0,
        }),
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur interne";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
