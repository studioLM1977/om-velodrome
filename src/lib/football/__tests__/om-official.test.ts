import { describe, expect, it } from "vitest";
import {
  buildSanityPortraitUrl,
  matchOmOfficialPerson,
  normalizePersonName,
  parseOmOfficialSquadHtml,
  type OmOfficialPerson,
} from "../om-official";

const REAL_OM_FR_ENTRIES: Array<{ name: string; slug: string; number: number }> = [
  { name: "Jeffrey de Lange", slug: "jeffrey-de-lange", number: 1 },
  { name: "Jelle Van Neck", slug: "jelle-van-neck", number: 40 },
  { name: "Ibrahim Gomis", slug: "ibrahim-gomis", number: 41 },
  { name: "Théo Vermot", slug: "theo-vermot", number: 92 },
  { name: "Conrad Jaden Egan-Riley", slug: "conrad-jaden-egan-riley", number: 4 },
  { name: "Derek Cornelius", slug: "derek-cornelius", number: 13 },
  { name: "Bamo Meïté", slug: "bamo-meite", number: 18 },
  { name: "Nayef Aguerd", slug: "nayef-aguerd", number: 21 },
  { name: "Timothy Weah", slug: "timothy-weah", number: 22 },
  { name: "Ulisses Garcia", slug: "ulisses-garcia", number: 25 },
  { name: "Emerson Palmieri", slug: "emerson-palmieri", number: 33 },
  { name: "Kelyann Bezahaf", slug: "kelyann-bezahaf", number: 42 },
  { name: "Alexi Koum", slug: "alexi-koum", number: 46 },
  { name: "Tochukwu Nnadi", slug: "tochukwu-nnadi", number: 6 },
  { name: "Angel Gomes", slug: "angel-gomes", number: 7 },
  { name: "Himad Abdelli", slug: "himad-abdelli", number: 8 },
  { name: "Geoffrey Kondogbia", slug: "geoffrey-kondogbia", number: 19 },
  { name: "Pierre-Emile Højbjerg", slug: "pierre-emile-h-jbjerg", number: 23 },
  { name: "Nouhoum Kamissoko", slug: "nouhoum-kamissoko", number: 42 },
  { name: "Amine Harit", slug: "amine-harit", number: 77 },
  { name: "Amine Gouiri", slug: "amine-gouiri", number: 9 },
  { name: "Neal Maupay", slug: "neal-maupay", number: 11 },
  { name: "Igor Paixão", slug: "igor-paixao", number: 14 },
  { name: "Faris Moumbagna", slug: "faris-moumbagna", number: 29 },
  { name: "Tadjidine Mmadi", slug: "tadjidine-mmadi", number: 43 },
  { name: "Keyliane Abdallah", slug: "keyliane-abdallah", number: 48 },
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

  it("parses OM.fr SSR HTML into deduplicated players and staff", () => {
    const encodedGouiri = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/gouiri-700x970.jpg",
    );
    const sampleHtml = `
      <a href="/fr/equipe/hommes/calendrier">Calendrier</a>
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
    expect(dir.players).toHaveLength(1);
    expect(dir.players[0]).toMatchObject({
      name: "Amine Gouiri",
      slug: "amine-gouiri",
      number: 9,
      role: "player",
    });
    expect(dir.players[0]?.photo).toContain(
      "https://cdn.sanity.io/images/2omis1jj/production/gouiri-700x970.jpg?w=320&h=320",
    );

    expect(dir.staff).toHaveLength(1);
    expect(dir.staff[0]).toMatchObject({
      name: "Bruno Genesio",
      slug: "bruno-genesio",
      number: 1,
      role: "staff",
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
  });

  it("refuses ambiguous mononym matches", () => {
    const ambiguous: OmOfficialPerson[] = [
      {
        name: "Amine Gouiri",
        slug: "amine-gouiri",
        number: 9,
        photo: "https://cdn.sanity.io/images/2omis1jj/production/a.jpg",
        role: "player",
      },
      {
        name: "Amine Harit",
        slug: "amine-harit",
        number: 77,
        photo: "https://cdn.sanity.io/images/2omis1jj/production/b.jpg",
        role: "player",
      },
    ];
    expect(matchOmOfficialPerson("Amine", ambiguous)).toBeNull();
  });
});
