import { timingSafeEqual } from "node:crypto";
import { sendNotification } from "web-push";
import { config, database } from "@/lib/push/store";
import { dispatch } from "@/lib/push/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function GET(request: Request) {
  const options = config();
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (!options || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response(null, { status: 401 });
  }
  try {
    const result = await dispatch(await database(options), (device, payload) =>
      sendNotification(device, payload, {
        vapidDetails: options.vapidDetails, timeout: 5000, TTL: 120, urgency: "high",
      }));
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
