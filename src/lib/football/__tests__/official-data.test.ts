import { describe, expect, it } from "vitest";
import { officialMatches, mergeSchedule } from "../om-calendar";
import { enrichSquadWithOmOfficial, readDirectory } from "../om-official";
import { combineTables, readTables } from "../om-standings";
import { normalizeApiStatus } from "../dates";
import calendar from "../calendar-2026.json";
import standings from "../standings-2026.json";
import squad from "../squad-2026.json";
import type { PlayerSummary } from "../types";

const games = officialMatches(calendar, 2026);
const html = (data: unknown) => "<script>self.__next_f.push(" + JSON.stringify([1, JSON.stringify(data)]) + ")</script>";

describe("Données OM.fr du 29 décembre 2026", () => {
  it("conserve le classement publié, y compris les déductions de points", () => {
    const source = html({standings: {season:"2026/2027", teams: [{teamKey:"men", competitions: standings}]}});
    const tables = readTables(source, 2026);
    expect(readTables(source, 2025)).toEqual([]);
    const bundle = combineTables({ ligue1:null, europe:null, coupeDeFrance:null }, games, tables, false);
    expect(bundle.ligue1?.split.all).toHaveLength(18);
    expect(bundle.ligue1?.split.all.find(r => r.team.isOm)).toMatchObject({rank:2, points:26, played:14});
    expect(bundle.ligue1?.split.home).toEqual([]);
    expect(bundle.europe?.table).toHaveLength(36);
    expect(bundle.europe?.table.find(r => r.team.isOm)).toMatchObject({rank:24, points:7});
    expect(bundle.coupeDeFrance?.omPath.map(m => m.opponent.name)).toEqual(["Castanet", "ES Thaon"]);
  });

  it("n'associe pas une journée au mauvais adversaire et conserve les horaires provisoires", () => {
    const game = games.find(m => m.status.shortApiCode === "TBD")!;
    const wrong = { ...game, id: 101, [game.isHome ? "awayTeam" : "homeTeam"]: {name: "Autre équipe"} };
    expect(mergeSchedule([wrong], [game])).toEqual([game]);
    const provider = {...game, status: normalizeApiStatus("NS")};
    expect(mergeSchedule([provider], [game], true)[0]?.status.shortApiCode).toBe("TBD");
  });

  it("corrige les noms et numéros, exclut les départs et sépare les homonymes de maillot", async () => {
    const players = squad as PlayerSummary[];
    const directory = readDirectory(html({players:players.map(p => ({
      slug:p.omSlug, name:p.name, teamKey:"men", position:p.positionLabel,
      number:p.number, positionKey:p.position.toLowerCase(),
    }))}));
    const old = players.map(p => ({ ...p, age: 24, number: 0, name: "Ancien nom" }));
    const result = await enrichSquadWithOmOfficial([...old, {...old[0]!, name:"Ancien joueur", omSlug:"ancien"}],
      {directory, includeAdditionalPlayers:true});
    expect(result).toHaveLength(26);
    expect(result.filter(p => p.number === 42)).toHaveLength(2);
    expect(result.find(p => p.number === 6)?.name).toBe("Tochukwu Nnadi");
    expect(new Set(result.map(p => p.id)).size).toBe(26);
  });
});
