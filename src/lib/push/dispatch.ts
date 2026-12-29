import type { Client } from "@libsql/client";
import type { PushSubscription } from "web-push";
import { getMatchesEnvelope, getMatchDetailEnvelope } from "@/lib/football";
import { getCurrentFootballSeason } from "@/lib/football/config";
import { matchChanges } from "@/lib/football/matchday";
import type { DataSource, MatchDetail, MatchSummary } from "@/lib/football/types";
import { parseDevice } from "./store";

type Send = (subscription: PushSubscription, payload: string) => Promise<unknown>;
const minute = 60_000;

export async function publish(db: Client, source: DataSource, match: MatchDetail | MatchSummary, now: number, send: Send) {
  if (source === "demo") return 0;
  const name = [source, match.season, match.id].join(":");
  const row = (await db.execute({ sql: "SELECT * FROM monitor WHERE name=?", args: [name] })).rows[0];
  const previous = row && Number(row.stamp) >= now - 6 * minute
    ? JSON.parse(String(row.value)) as MatchDetail | MatchSummary : null;
  const changes = previous ? matchChanges(previous, match) : [];
  // Save before delivery. Only the worker advancing this sample can notify devices.
  const updated = await db.execute({
    sql: "INSERT INTO monitor VALUES(?,?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value,stamp=excluded.stamp WHERE monitor.stamp < excluded.stamp",
    args: [name, JSON.stringify(match), now],
  });
  if (!updated.rowsAffected || !changes.length) return 0;
  const title = match.homeTeam.shortName + " – " + match.awayTeam.shortName;
  let sent = 0;
  let cursor = "";
  while (true) {
    const { rows } = await db.execute({
      sql: "SELECT id,payload FROM devices WHERE id > ? AND expires > ? ORDER BY id LIMIT 16",
      args: [cursor, now],
    });
    if (!rows.length) break;
    cursor = String(rows.at(-1)!.id);
    await Promise.all(rows.map(async row => {
      const device = parseDevice(JSON.parse(String(row.payload)));
      if (!device) return;
      const selected = changes.filter(c => device.alerts.includes(c.kind));
      if (!selected.length) return;
      const payload = JSON.stringify({ title, id: match.id, changes: selected, stamp: now });
      try {
        await send(device.subscription, payload);
        sent++;
      } catch (error) {
        if ([404, 410].includes((error as { statusCode: number }).statusCode)) {
          await db.execute({ sql: "DELETE FROM devices WHERE id=? AND payload=?", args: [row.id!, row.payload!] });
        }
      }
    }));
    if (rows.length < 16) break;
  }
  return sent;
}

export async function dispatch(db: Client, send: Send, now = Date.now()) {
  const lock = await db.execute({
    sql: "INSERT INTO monitor VALUES('heartbeat','',?) ON CONFLICT(name) DO UPDATE SET stamp=excluded.stamp WHERE monitor.stamp < ?",
    args: [now, now - 45000],
  });
  if (!lock.rowsAffected) return { status: "busy" };
  const poll = (await db.execute("SELECT value FROM monitor WHERE name='next'")).rows[0];
  if (Number(poll?.value) > now) return { status: "idle" };
  await db.batch([
    { sql: "DELETE FROM devices WHERE expires<=?", args: [now] },
    { sql: "DELETE FROM monitor WHERE stamp<?", args: [now - 86400000] },
  ], "write");
  if (!(await db.execute("SELECT 1 FROM devices LIMIT 1")).rows.length) return { status: "empty" };
  const season = getCurrentFootballSeason(new Date(now));
  const result = await getMatchesEnvelope(season, true);
  if (result.source === "demo" || result.stale || result.season !== season) return { status: "unavailable" };
  let next = now + 60 * minute;
  let sent = 0;
  for (const match of result.data) {
    if (match.status.shortApiCode === "TBD" || !["UPCOMING","FINISHED"].includes(match.status.code) && !match.status.isLive) continue;
    const start = Date.parse(match.dateUtc);
    if (!Number.isFinite(start) || start < now - 240 * minute) continue;
    if (start > now + 75 * minute) {
      next = Math.min(next, start - 75 * minute);
      continue;
    }
    const before = match.status.code === "UPCOMING";
    let sample: MatchSummary | MatchDetail = match;
    if (before && result.source === "api-football" && match.id < 10000000000) {
      const detail = await getMatchDetailEnvelope(match.id, season, true);
      if (detail.source === result.source && !detail.stale && detail.data?.id === match.id) sample = detail.data;
    }
    sent += await publish(db, result.source, sample, now, send);
    if (match.status.code !== "FINISHED") next = Math.min(next, before && start > now + 5 * minute ? now + 5 * minute : now);
  }
  await db.execute({ sql: "INSERT OR REPLACE INTO monitor VALUES('next',?,?)", args: [String(next), now] });
  return { status: "checked", sent };
}
