import { describe, expect, it } from "vitest";
import {
  buildSanityPortraitUrl,
  deterministicOmPlayerId,
  matchOmOfficialPerson,
  normalizePersonName,
  parseOmOfficialPlayerBioHtml,
  parseOmOfficialPlayerProfileHtml,
  parseOmOfficialSquadHtml,
  type OmOfficialPerson,
} from "../om-official";

const REAL_OM_FR_ENTRIES: Array<{
  name: string;
  slug: string;
  number: number;
  position: OmOfficialPerson["position"];
  positionLabel: string;
}> = [
  { name: "Jeffrey de Lange", slug: "jeffrey-de-lange", number: 1, position: "Goalkeeper", positionLabel: "Gardien" },
  { name: "Jelle Van Neck", slug: "jelle-van-neck", number: 40, position: "Goalkeeper", positionLabel: "Gardien" },
  { name: "Ibrahim Gomis", slug: "ibrahim-gomis", number: 41, position: "Goalkeeper", positionLabel: "Gardien" },
  { name: "Théo Vermot", slug: "theo-vermot", number: 92, position: "Goalkeeper", positionLabel: "Gardien" },
  { name: "Conrad Jaden Egan-Riley", slug: "conrad-jaden-egan-riley", number: 4, position: "Defender", positionLabel: "Défenseur" },
  { name: "Derek Cornelius", slug: "derek-cornelius", number: 13, position: "Defender", positionLabel: "Défenseur" },
  { name: "Bamo Meïté", slug: "bamo-meite", number: 18, position: "Defender", positionLabel: "Défenseur" },
  { name: "Nayef Aguerd", slug: "nayef-aguerd", number: 21, position: "Defender", positionLabel: "Défenseur" },
  { name: "Timothy Weah", slug: "timothy-weah", number: 22, position: "Defender", positionLabel: "Défenseur" },
  { name: "Ulisses Garcia", slug: "ulisses-garcia", number: 25, position: "Defender", positionLabel: "Défenseur" },
  { name: "Emerson Palmieri", slug: "emerson-palmieri", number: 33, position: "Defender", positionLabel: "Défenseur" },
  { name: "Kelyann Bezahaf", slug: "kelyann-bezahaf", number: 42, position: "Defender", positionLabel: "Défenseur" },
  { name: "Alexi Koum", slug: "alexi-koum", number: 46, position: "Defender", positionLabel: "Défenseur" },
  { name: "Tochukwu Nnadi", slug: "tochukwu-nnadi", number: 6, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Angel Gomes", slug: "angel-gomes", number: 7, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Himad Abdelli", slug: "himad-abdelli", number: 8, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Geoffrey Kondogbia", slug: "geoffrey-kondogbia", number: 19, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Pierre-Emile Højbjerg", slug: "pierre-emile-h-jbjerg", number: 23, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Nouhoum Kamissoko", slug: "nouhoum-kamissoko", number: 42, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Amine Harit", slug: "amine-harit", number: 77, position: "Midfielder", positionLabel: "Milieu" },
  { name: "Amine Gouiri", slug: "amine-gouiri", number: 9, position: "Attacker", positionLabel: "Attaquant" },
  { name: "Neal Maupay", slug: "neal-maupay", number: 11, position: "Attacker", positionLabel: "Attaquant" },
  { name: "Igor Paixão", slug: "igor-paixao", number: 14, position: "Attacker", positionLabel: "Attaquant" },
  { name: "Faris Moumbagna", slug: "faris-moumbagna", number: 29, position: "Attacker", positionLabel: "Attaquant" },
  { name: "Tadjidine Mmadi", slug: "tadjidine-mmadi", number: 43, position: "Attacker", positionLabel: "Attaquant" },
  { name: "Keyliane Abdallah", slug: "keyliane-abdallah", number: 48, position: "Attacker", positionLabel: "Attaquant" },
];

const CANDIDATES: OmOfficialPerson[] = REAL_OM_FR_ENTRIES.map((p, idx) => ({
  ...p,
  photo: `https://cdn.sanity.io/images/2omis1jj/production/hash${idx}-700x970.jpg?w=320&h=320&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.22&auto=format&q=85`,
  role: "player",
}));

const FOOTBALL_DATA_23_PLAYERS = [
  "Amine Gouiri",
  "Igor Paixão",
  "Amine Harit",
  "Himad Abdelli",
  "Pierre Emile Højbjerg",
  "Keyliane Abdallah",
  "Jeffrey De Lange",
  "Théo Vermot",
  "Jelle Van Neck",
  "Ulisses Garcia",
  "Emerson",
  "Tim Weah",
  "Nayef Aguerd",
  "Derek Cornelius",
  "Bamo Meité",
  "CJ Egan-Riley",
  "Angel Gomes",
  "Geoffrey Kondogbia",
  "Tochukwu Nadi",
  "Neal Maupay",
  "Faris Moumbagna",
  "Tadjidine M'Madi",
  "Ibrahim Gomis",
];

describe("om-official", () => {
  it("normalizes diacritics, Nordic characters, hyphens, and apostrophes", () => {
    expect(normalizePersonName("Pierre-Emile Højbjerg")).toBe("pierre emile hojbjerg");
    expect(normalizePersonName("Pierre Emile Højbjerg")).toBe("pierre emile hojbjerg");
    expect(normalizePersonName("Tadjidine M'Madi")).toBe("tadjidine mmadi");
    expect(normalizePersonName("Igor Paixão")).toBe("igor paixao");
    expect(normalizePersonName("Bamo Meïté")).toBe("bamo meite");
  });

  it("builds cropped Sanity portrait URLs cleanly", () => {
    const raw =
      "https://cdn.sanity.io/images/2omis1jj/production/f397e896a19b9b6e17b6e6956975ec292a57f11c-700x970.jpg?w=999";
    expect(buildSanityPortraitUrl(raw)).toBe(
      "https://cdn.sanity.io/images/2omis1jj/production/f397e896a19b9b6e17b6e6956975ec292a57f11c-700x970.jpg?w=320&h=320&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.22&auto=format&q=85",
    );
  });

  it("generates stable deterministic player IDs in [900000, 989999]", () => {
    const id1 = deterministicOmPlayerId("kelyann-bezahaf");
    const id2 = deterministicOmPlayerId("kelyann-bezahaf");
    const id3 = deterministicOmPlayerId("alexi-koum");
    const id4 = deterministicOmPlayerId("nouhoum-kamissoko");
    expect(id1).toBe(id2);
    expect(id1).toBeGreaterThanOrEqual(900000);
    expect(id1).toBeLessThan(990000);
    expect(new Set([id1, id3, id4]).size).toBe(3);
  });

  it("parses OM.fr SSR HTML into deduplicated players with section positions and staff", () => {
    const encodedGomis = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/gomis-700x970.jpg",
    );
    const encodedKoum = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/koum-700x970.jpg",
    );
    const encodedGouiri = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/gouiri-700x970.jpg",
    );
    const sampleHtml = `
      <a href="/fr/equipe/hommes/calendrier">Calendrier</a>
      <section>
        <h2>Gardiens</h2>
        <a class="group" aria-label="Ibrahim Gomis, n°41" href="/fr/equipe/hommes/ibrahim-gomis">
          <img srcSet="/_next/image?url=${encodedGomis}&amp;w=750&amp;q=75 1x" />
        </a>
      </section>
      <section>
        <h2>Défenseurs</h2>
        <a class="group" aria-label="Alexi Koum, n°46" href="/fr/equipe/hommes/alexi-koum">
          <img srcSet="/_next/image?url=${encodedKoum}&amp;w=750&amp;q=75 1x" />
        </a>
      </section>
      <section>
        <h2>Attaquants</h2>
        <a class="group" aria-label="Amine Gouiri, n°9" href="/fr/equipe/hommes/amine-gouiri">
          <img srcSet="/_next/image?url=${encodedGouiri}&amp;w=750&amp;q=75 1x" />
          <h3>Amine Gouiri</h3>
        </a>
        <!-- Duplicate responsive card -->
        <a class="group" aria-label="Amine Gouiri, n°9" href="/fr/equipe/hommes/amine-gouiri">
          <img srcSet="/_next/image?url=${encodedGouiri}&amp;w=750&amp;q=75 1x" />
        </a>
      </section>
      <section>
        <h2>Staff</h2>
        <a aria-label="Bruno Genesio, n°1" href="/fr/equipe/hommes/bruno-genesio">
          <img src="https://cdn.sanity.io/images/2omis1jj/production/genesio-700x970.png" />
        </a>
      </section>
    `;

    const dir = parseOmOfficialSquadHtml(sampleHtml);
    expect(dir.players).toHaveLength(3);
    expect(dir.players[0]).toMatchObject({
      name: "Ibrahim Gomis",
      slug: "ibrahim-gomis",
      number: 41,
      role: "player",
      position: "Goalkeeper",
      positionLabel: "Gardien",
    });
    expect(dir.players[1]).toMatchObject({
      name: "Alexi Koum",
      position: "Defender",
      positionLabel: "Défenseur",
    });
    expect(dir.players[2]).toMatchObject({
      name: "Amine Gouiri",
      number: 9,
      position: "Attacker",
      positionLabel: "Attaquant",
    });

    expect(dir.staff).toHaveLength(1);
    expect(dir.staff[0]).toMatchObject({
      name: "Bruno Genesio",
      slug: "bruno-genesio",
      number: 1,
      role: "staff",
      position: null,
    });
  });

  it("parses OM.fr player bio RSC payload independently even when fields are null", () => {
    const gouiriHtml = `<script>self.__next_f.push([1,"{\\"name\\":\\"Amine Gouiri\\",\\"slug\\":\\"amine-gouiri\\",\\"number\\":9,\\"teamKey\\":\\"men\\",\\"position\\":\\"Attaquant\\",\\"positionKey\\":\\"attacker\\",\\"nationality\\":\\"Algeria\\",\\"secondNationality\\":null,\\"dateOfBirth\\":\\"$D2000-02-15T00:00:00.000Z\\",\\"placeOfBirth\\":\\"Bourgoin-Jallieu\\",\\"height\\":181,\\"weight\\":80,\\"foot\\":\\"right\\"}"])</script>`;
    expect(parseOmOfficialPlayerBioHtml(gouiriHtml, "amine-gouiri")).toEqual({
      nationality: "Algeria",
      dateOfBirth: "2000-02-15T00:00:00.000Z",
      placeOfBirth: "Bourgoin-Jallieu",
      height: "1,81 m",
      weight: "80 kg",
      preferredFoot: "Droit",
    });

    const kamissokoHtml = `<script>self.__next_f.push([1,"{\\"name\\":\\"Nouhoum Kamissoko\\",\\"slug\\":\\"nouhoum-kamissoko\\",\\"number\\":42,\\"teamKey\\":\\"men\\",\\"position\\":\\"Milieu\\",\\"positionKey\\":\\"midfielder\\",\\"nationality\\":null,\\"secondNationality\\":null,\\"dateOfBirth\\":\\"$D2004-12-27T00:00:00.000Z\\",\\"placeOfBirth\\":\\"Bamako\\",\\"height\\":null,\\"weight\\":null,\\"foot\\":\\"right\\"}"])</script>`;
    expect(parseOmOfficialPlayerBioHtml(kamissokoHtml, "nouhoum-kamissoko")).toEqual({
      nationality: null,
      dateOfBirth: "2004-12-27T00:00:00.000Z",
      placeOfBirth: "Bamako",
      height: null,
      weight: null,
      preferredFoot: "Droit",
    });
  });

  it("matches all 23 live football-data.org OM players against OM.fr entries", () => {
    for (const fdName of FOOTBALL_DATA_23_PLAYERS) {
      const matched = matchOmOfficialPerson(fdName, CANDIDATES);
      expect(matched, `Expected match for ${fdName}`).not.toBeNull();
    }

    expect(matchOmOfficialPerson("Emerson", CANDIDATES)?.name).toBe("Emerson Palmieri");
    expect(matchOmOfficialPerson("Tim Weah", CANDIDATES)?.name).toBe("Timothy Weah");
    expect(matchOmOfficialPerson("CJ Egan-Riley", CANDIDATES)?.name).toBe(
      "Conrad Jaden Egan-Riley",
    );
    expect(matchOmOfficialPerson("Tochukwu Nadi", CANDIDATES)?.name).toBe("Tochukwu Nnadi");
    expect(matchOmOfficialPerson("Tadjidine M'Madi", CANDIDATES)?.name).toBe(
      "Tadjidine Mmadi",
    );
    expect(matchOmOfficialPerson("Pierre Emile Højbjerg", CANDIDATES)?.name).toBe(
      "Pierre-Emile Højbjerg",
    );
    expect(matchOmOfficialPerson("Ibrahim Gomis", CANDIDATES)?.position).toBe(
      "Goalkeeper",
    );
  });

  it("refuses ambiguous mononym matches", () => {
    const ambiguous: OmOfficialPerson[] = [
      {
        name: "Amine Gouiri",
        slug: "amine-gouiri",
        number: 9,
        photo: "https://cdn.sanity.io/images/2omis1jj/production/a.jpg",
        role: "player",
        position: "Attacker",
        positionLabel: "Attaquant",
      },
      {
        name: "Amine Harit",
        slug: "amine-harit",
        number: 77,
        photo: "https://cdn.sanity.io/images/2omis1jj/production/b.jpg",
        role: "player",
        position: "Midfielder",
        positionLabel: "Milieu",
      },
    ];
    expect(matchOmOfficialPerson("Amine", ambiguous)).toBeNull();
  });

  it("parses Opta season totals and competition breakdown from OM.fr player pages", () => {
    const gouiriPayload = {
      name: "Amine Gouiri",
      slug: "amine-gouiri",
      teamKey: "men",
      nationality: "Algeria",
      dateOfBirth: "$D2000-02-15T00:00:00.000Z",
      placeOfBirth: "Bourgoin-Jallieu",
      height: 181,
      weight: 80,
      foot: "right",
      stats: {
        appearances: 21,
        starts: 19,
        time_played: 1660,
        goals: 15,
        goal_assists: 5,
        total_shots: 43,
        shots_on_target_inc_goals: 26,
        key_passes_attempt_assists: 19,
        yellow_cards: 2,
        total_red_cards: 0,
      },
      statsByTournament: [
        {
          tournament: { name: "Coupe de France" },
          stats: { appearances: 1, starts: 1, time_played: 90, goals: 2, goal_assists: 1 },
        },
        {
          tournament: { name: "UEFA Europa League" },
          stats: { appearances: 6, starts: 4, time_played: 355, goals: 2, yellow_cards: 1 },
        },
        {
          tournament: { name: "Ligue 1" },
          stats: { appearances: 14, starts: 14, time_played: 1215, goals: 11, goal_assists: 4 },
        },
      ],
    };

    const html = `<script>self.__next_f.push([1,${JSON.stringify(JSON.stringify(gouiriPayload))}])</script>`;
    const profile = parseOmOfficialPlayerProfileHtml(html, "amine-gouiri");

    expect(profile.totals).toEqual({
      appearances: 21,
      starts: 19,
      minutes: 1660,
      goals: 15,
      assists: 5,
      shots: 43,
      shotsOnTarget: 26,
      keyPasses: 19,
      yellowCards: 2,
      redCards: 0,
      rating: null,
      cleanSheets: null,
      saves: null,
    });
    expect(profile.byCompetition.map((c) => c.competitionKey)).toEqual([
      "ligue1",
      "europe",
      "coupe_de_france",
    ]);
    expect(profile.byCompetition[0]).toMatchObject({
      competitionName: "Ligue 1",
      appearances: 14,
      minutes: 1215,
      goals: 11,
      assists: 4,
    });

    const keeperPayload = {
      name: "Jeffrey de Lange",
      slug: "jeffrey-de-lange",
      teamKey: "men",
      stats: {
        appearances: 21,
        starts: 21,
        time_played: 1890,
        clean_sheets: 8,
        saves_made: 82,
        yellow_cards: 1,
        total_red_cards: 1,
      },
      statsByTournament: [],
    };
    const keeperHtml = `<script>self.__next_f.push([1,${JSON.stringify(JSON.stringify(keeperPayload))}])</script>`;
    const keeperProfile = parseOmOfficialPlayerProfileHtml(keeperHtml, "jeffrey-de-lange");
    expect(keeperProfile.totals).toMatchObject({
      appearances: 21,
      minutes: 1890,
      cleanSheets: 8,
      saves: 82,
      yellowCards: 1,
      redCards: 1,
    });

    const emptyPayload = {
      name: "Alexi Koum",
      slug: "alexi-koum",
      teamKey: "men",
      stats: {},
      statsByTournament: [],
    };
    const emptyHtml = `<script>self.__next_f.push([1,${JSON.stringify(JSON.stringify(emptyPayload))}])</script>`;
    const emptyProfile = parseOmOfficialPlayerProfileHtml(emptyHtml, "alexi-koum");
    expect(emptyProfile.totals).toBeNull();
    expect(emptyProfile.byCompetition).toEqual([]);
  });
});
