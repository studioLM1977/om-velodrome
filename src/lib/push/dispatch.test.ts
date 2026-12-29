import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, type Client } from "@libsql/client";
import { randomBytes } from "node:crypto";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import { getDemoMatchDetail } from "@/lib/football/mock-provider";
import { highlights } from "@/lib/football/matchday";
import { normalizeApiStatus } from "@/lib/football/dates";
import { getMatchesEnvelope } from "@/lib/football";
import { config, healthy, initialize, parseDevice, register, type Device } from "./store";
import { dispatch, publish } from "./dispatch";
import { GET as tick } from "@/app/api/om/push/dispatch/route";
import { GET, POST } from "@/app/api/om/push/route";

vi.mock("@/lib/football", () => ({ getMatchesEnvelope: vi.fn(), getMatchDetailEnvelope: vi.fn() }));

const game = getDemoMatchDetail(9024)!;
const live = { ...game, status: normalizeApiStatus("1H", 1), score: { home: 0, away: 0 } };
const goal = { ...live, score: { home: 1, away: 0 } };
const now = Date.parse(game.dateUtc);
const device: Device = {
  subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/test",
    keys: { auth: randomBytes(16).toString("base64url"), p256dh: generateVAPIDKeys().publicKey } },
  alerts: ["goals"],
};
const send = vi.fn(async (_device: Device["subscription"], payload: string) => JSON.parse(payload));
let db: Client;
beforeEach(async () => {
  db = await initialize(createClient({ url: "file::memory:" }));
  send.mockClear();
});
afterEach(() => { db.close(); vi.unstubAllEnvs(); });

describe("Suivi du match", () => {
  it("reconstruit les étapes dans l’ordre et repère les données partielles", () => {
    const match = getDemoMatchDetail(9023)!;
    const steps = highlights({ ...match, events: [...match.events].reverse() });
    expect(steps.complete).toBe(true);
    expect(steps.moments.map(m => m.away)).toEqual([1, 2, 3]);
    expect(highlights({ ...match, events: match.events.slice(1) }).complete).toBe(false);
  });
});

describe("Notifications hors application", () => {
  it("reste fermé sans configuration et protège la tâche planifiée", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(config()).toBeNull();
    expect((await tick(new Request("https://example.org"))).status).toBe(401);
    expect(await (await GET()).json()).toEqual({ publicKey: null });
    expect((await POST(new Request("https://example.org", { method: "POST" }))).status).toBe(403);
  });
  it("filtre les destinataires et sait préparer une requête push sans l’envoyer", () => {
    expect(parseDevice(device)).toEqual(device);
    expect(parseDevice({ ...device, alerts: ["invalid"] })).toBeNull();
    expect(parseDevice({ ...device, subscription: { ...device.subscription, endpoint: "https://example.org/path" } })).toBeNull();
    const request = generateRequestDetails(device.subscription, "Test", {
      vapidDetails: { ...generateVAPIDKeys(), subject: "mailto:test@example.org" },
    });
    expect(request.endpoint).toBe(device.subscription.endpoint);
    expect(request.body).toBeTruthy();
  });
  it("sélectionne les buts, sans doublons ni notifications de démo", async () => {
    await register(db, device, now);
    await publish(db, "football-data", game, now, send);
    await publish(db, "football-data", live, now+60000, send);
    await publish(db, "demo", goal, now+120000, send);
    expect(send).not.toHaveBeenCalled();
    await publish(db, "football-data", goal, now+120000, send);
    await publish(db, "football-data", goal, now+180000, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(send.mock.calls[0]![1]).changes[0].kind).toBe("goals");
  });
  it("supprime un abonnement expiré et conserve les autres", async () => {
    await register(db, device, now);
    await register(db, { ...device, alerts: ["kickoff"] }, now);
    await publish(db, "football-data", game, now, send);
    send.mockRejectedValueOnce({ statusCode: 410 });
    await publish(db, "football-data", live, now+60000, send);
    expect((await db.execute("SELECT id FROM devices")).rows).toHaveLength(0);
  });
  it("désabonne un appareil et écarte les changements trop anciens", async () => {
    await register(db, device, now);
    await publish(db, "football-data", live, now, send);
    await publish(db, "football-data", goal, now+600000, send);
    expect(send).not.toHaveBeenCalled();
    await register(db, { ...device, alerts: [] });
    expect((await db.execute("SELECT id FROM devices")).rows).toHaveLength(0);
  });
  it("vérifie la présence du planificateur et évite les appels concurrents", async () => {
    expect(await healthy(db)).toBe(false);
    expect((await dispatch(db, send)).status).toBe("empty");
    expect(await healthy(db)).toBe(true);
    expect((await dispatch(db, send)).status).toBe("busy");
  });
  it("surveille la saison active sans utiliser les scores de secours", async () => {
    await register(db, device, now);
    const envelope = { source: "football-data" as const, season: game.season, data: [live],
      updatedAt: new Date(now).toISOString(), availableSeasons: [game.season], competitions: [], hasLiveMatch: true };
    const fixtures = vi.mocked(getMatchesEnvelope);
    fixtures.mockResolvedValueOnce(envelope).mockResolvedValueOnce({ ...envelope, stale: true, data: [goal] })
      .mockResolvedValueOnce({ ...envelope, data: [goal] });
    expect((await dispatch(db, send, now)).status).toBe("checked");
    expect((await dispatch(db, send, now+60000)).status).toBe("unavailable");
    expect(send).not.toHaveBeenCalled();
    expect((await dispatch(db, send, now+120000)).sent).toBe(1);
  });
});
