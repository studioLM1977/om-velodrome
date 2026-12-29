import { describe, expect, it } from "vitest";
import { buildSanityNewsImageUrl, parseOmNewsHtml } from "../om-news";

describe("om-news", () => {
  it("formats Sanity CDN news image URLs to 16:9 640x360", () => {
    const raw =
      "https://cdn.sanity.io/images/2omis1jj/production/abc123-1920x1080.jpg?rect=528,0,864,1080";
    expect(buildSanityNewsImageUrl(raw)).toBe(
      "https://cdn.sanity.io/images/2omis1jj/production/abc123-1920x1080.jpg?w=640&h=360&fit=crop&auto=format&q=80",
    );
  });

  it("parses hero card, grid cards, decodes HTML entities, deduplicates, and applies limit", () => {
    const heroImg = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/hero-1920x1080.jpg?w=1920",
    );
    const card1Img = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/card1-1920x1080.jpg?w=640",
    );
    const card2Img = encodeURIComponent(
      "https://cdn.sanity.io/images/2omis1jj/production/card2-1920x1080.jpg",
    );

    const html = `
      <section class="hero-section">
        <a aria-label="L&#x27;HIVER SERA BRÛLANT" href="/fr/actualites/l-hiver-sera-brulant"></a>
        <picture><img src="/_next/image?url=${heroImg}&amp;w=1920&amp;q=75" /></picture>
      </section>
      <div>
        <a href="/fr/actualites/brest-om-les-arbitres">
          <img alt="Willy Delajod" srcSet="/_next/image?url=${card1Img}&amp;w=640&amp;q=75 640w" />
          <span>Équipe 1ère</span>
          <p>Brest - OM : Les arbitres</p>
        </a>
        <!-- Duplicate slug should be ignored -->
        <a href="/fr/actualites/brest-om-les-arbitres">
          <span>Équipe 1ère</span>
          <p>Brest - OM : Les arbitres</p>
        </a>
        <a href="/fr/actualites/fada-noel-2026">
          <img alt="Fada Noël" src="/_next/image?url=${card2Img}&amp;w=640&amp;q=75" />
          <span>Treizième Homme</span>
          <p>Fada Noël : l&#x27;OM à la Timone</p>
        </a>
      </div>
    `;

    const all = parseOmNewsHtml(html, 8);
    expect(all).toHaveLength(3);
    expect(all[0]).toEqual({
      slug: "l-hiver-sera-brulant",
      title: "L'HIVER SERA BRÛLANT",
      category: "OM.fr",
      image:
        "https://cdn.sanity.io/images/2omis1jj/production/hero-1920x1080.jpg?w=640&h=360&fit=crop&auto=format&q=80",
      url: "https://www.om.fr/fr/actualites/l-hiver-sera-brulant",
    });
    expect(all[1]).toEqual({
      slug: "brest-om-les-arbitres",
      title: "Brest - OM : Les arbitres",
      category: "Équipe 1ère",
      image:
        "https://cdn.sanity.io/images/2omis1jj/production/card1-1920x1080.jpg?w=640&h=360&fit=crop&auto=format&q=80",
      url: "https://www.om.fr/fr/actualites/brest-om-les-arbitres",
    });
    expect(all[2]).toMatchObject({
      slug: "fada-noel-2026",
      title: "Fada Noël : l'OM à la Timone",
      category: "Treizième Homme",
    });

    expect(parseOmNewsHtml(html, 2)).toHaveLength(2);
  });
});
