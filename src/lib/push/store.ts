import { createHash } from "node:crypto";
import { createClient, type Client } from "@libsql/client";
import type { PushSubscription } from "web-push";
import { isDemoMode } from "@/lib/football/config";

export const kinds = ["kickoff", "goals", "lineup"] as const;
export type Kind = typeof kinds[number];
export type Device = { subscription: PushSubscription; alerts: Kind[] };

export function config() {
  const { OM_PUSH_DB_URL: url, OM_PUSH_DB_TOKEN: authToken, OM_PUSH_PUBLIC_KEY: publicKey,
    OM_PUSH_PRIVATE_KEY: privateKey, OM_PUSH_CONTACT: subject, CRON_SECRET } = process.env;
  if (!url || (!url.startsWith("file:") && !authToken) || !publicKey || !privateKey ||
    !subject || !CRON_SECRET || CRON_SECRET.length < 32 || isDemoMode()) return null;
  if (process.env.VERCEL && url.startsWith("file:")) return null;
  return { url, authToken, vapidDetails: { publicKey, privateKey, subject } };
}

// Only allow browser push services. Never use an arbitrary client URL as a fetch target.
const services = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com",
  "push.services.mozilla.com", "web.push.apple.com", "wns2-pn1p.notify.windows.com"]);
export function parseDevice(input: unknown): Device | null {
  const data = input as Partial<Device> | null;
  const endpoint = data?.subscription?.endpoint;
  const keys = data?.subscription?.keys;
  if (typeof endpoint !== "string" || endpoint.length > 2048 || !keys ||
    typeof keys.auth !== "string" || !/^[\w-]{22}$/.test(keys.auth) ||
    typeof keys.p256dh !== "string" || !/^[\w-]{87}$/.test(keys.p256dh) ||
    Buffer.from(keys.p256dh, "base64url")[0] !== 4 ||
    !Array.isArray(data?.alerts) || !data.alerts.every(k => kinds.includes(k))) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      url.pathname.length < 2 || !(services.has(url.hostname) || url.hostname.endsWith(".notify.windows.com"))) return null;
    return { subscription: { endpoint: url.href, keys: { auth: keys.auth, p256dh: keys.p256dh } },
      alerts: [...new Set(data.alerts)] };
  } catch { return null; }
}

let client: Promise<Client> | undefined;
export async function initialize(db: Client) {
  await db.batch([
    "CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, payload TEXT NOT NULL, expires INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS monitor (name TEXT PRIMARY KEY, value TEXT NOT NULL, stamp INTEGER NOT NULL)",
  ], "write");
  return db;
}

export function database(options: NonNullable<ReturnType<typeof config>>) {
  return client ??= initialize(createClient({ url: options.url, authToken: options.authToken }))
    .catch(error => { client = undefined; throw error; });
}

export async function register(db: Client, device: Device, now = Date.now()) {
  const id = createHash("sha256").update(JSON.stringify(device.subscription)).digest("hex");
  if (!device.alerts.length) return db.execute({ sql: "DELETE FROM devices WHERE id=?", args: [id] });
  return db.execute({ sql: "INSERT OR REPLACE INTO devices VALUES(?,?,?)",
    args: [id, JSON.stringify(device), now + 90 * 86400000] });
}

export async function healthy(db: Client) {
  const row = (await db.execute("SELECT stamp FROM monitor WHERE name='heartbeat'")).rows[0];
  return !!row && Number(row.stamp) > Date.now() - 180000;
}
