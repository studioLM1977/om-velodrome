import { config, database, healthy, parseDevice, register } from "@/lib/push/store";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

export async function GET() {
  const options = config();
  try {
    if (options && await healthy(await database(options))) {
      return Response.json({ publicKey: options.vapidDetails.publicKey }, { headers });
    }
  } catch { /* The foreground experience stays available. */ }
  return Response.json({ publicKey: null }, { headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (!origin || origin !== url.protocol + "//" + host ||
    !request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 403 });
  }
  if (Number(request.headers.get("content-length")) > 4096) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > 4096) return new Response(null, { status: 413 });
  let device;
  try { device = parseDevice(JSON.parse(body)); }
  catch { return new Response(null, { status: 400 }); }
  if (!device) return new Response(null, { status: 400 });
  const options = config();
  if (!options) return new Response(null, { status: 503 });
  try {
    const db = await database(options);
    if (device.alerts.length && !await healthy(db)) return new Response(null, { status: 503 });
    await register(db, device);
    return new Response(null, { status: 204 });
  } catch { return new Response(null, { status: 503 }); }
}
