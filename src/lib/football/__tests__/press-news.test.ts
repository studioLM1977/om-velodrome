import { afterEach, describe, expect, it, vi } from "vitest";
import { clearCache } from "../cache";
import { getOmNews, mixNews, parsePressRss } from "../om-news";

const phoceen = `<rss><channel>
  <item><title>Le groupe de l'OM &amp; le point médical</title>
  <link>https://www.lephoceen.fr/infos-om/saison/groupe</link>
  <pubDate>Wed, 30 Dec 2026 00:00:58 GMT</pubDate>
  <media:content url="https://static.lephoceen.net/images/une/a.jpg?v=1" medium="image" />
  <category>Saison</category></item>
  <item><title>Doublon</title><link>https://www.lephoceen.fr/infos-om/saison/groupe?utm_source=x</link></item>
  <item><title>Les résultats du tennis</title><category>Vu de Marseille</category>
  <link>https://www.lephoceen.fr/infos-om/vdm/tennis</link></item>
  </channel></rss>`;
const fcm = `<rss><channel><item>
  <title>Brest &#8211; OM</title><link>https://www.footballclubdemarseille.fr/mercato-om/news.html</link>
  <pubDate>Wed, 30 Dec 2026 07:01:51 +0000</pubDate>
  <category><![CDATA[Mercato OM]]></category>
  <enclosure url="https://www.footballclubdemarseille.fr/wp-content/uploads/om.jpg" type="image/jpeg"/>
</item></channel></rss>`;
const om = '<a href="/fr/actualites/entrainement"><p>Les photos de la reprise</p></a>';

afterEach(() => {
  vi.unstubAllGlobals();
  clearCache();
});

describe("Presse marseillaise", () => {
  it("filtre les doublons, les sujets hors OM et lit les images des deux flux", () => {
    const first = parsePressRss(phoceen, "phoceen");
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      title: "Le groupe de l'OM & le point médical", category: "Saison",
      publishedAt: "2026-12-30T00:00:58.000Z", image: "https://static.lephoceen.net/images/une/a.jpg?v=1",
    });
    expect(parsePressRss(fcm, "fcm")[0]).toMatchObject({
      title: "Brest – OM", category: "Mercato OM", source: "fcm",
      image: "https://www.footballclubdemarseille.fr/wp-content/uploads/om.jpg",
    });
  });
  it("refuse les liens et images extérieurs aux éditeurs", () => {
    expect(parsePressRss(fcm, "phoceen")).toEqual([]);
    expect(parsePressRss(fcm.replace(".fr/mercato", ".fr.example.org/mercato"), "fcm")).toEqual([]);
    expect(parsePressRss(phoceen.replace("static.lephoceen.net", "example.org"), "phoceen")[0]?.image).toBeNull();
    expect(parsePressRss("<!DOCTYPE rss>" + phoceen, "phoceen")).toEqual([]);
  });
  it("répartit les places entre les médias même si leurs rythmes de publication diffèrent", () => {
    const a = parsePressRss(fcm, "fcm")[0]!;
    const b = parsePressRss(phoceen, "phoceen")[0]!;
    expect(mixNews([[b], [], [a, a]], 2)).toEqual([a,b]);
    expect(mixNews([[b], [], [a, a]], 5)).toEqual([a,b,a]);
  });
  it("isole les pannes et conserve la dernière réponse valide lors d’une actualisation", async () => {
    let unavailable = false;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("lephoceen")) throw new Error("offline");
      if (url.endsWith("/feed")) return new Response(unavailable ? "<rss/>" : fcm);
      return new Response(om);
    }));
    const first = await getOmNews();
    expect(first.unavailable).toEqual(["phoceen"]);
    expect(first.items.map(item => item.source)).toEqual(["fcm", "om"]);
    unavailable = true;
    const second = await getOmNews(6, true);
    expect(second.staleSources).toEqual(["fcm"]);
    expect(second.items).toEqual(first.items);
  });
});
