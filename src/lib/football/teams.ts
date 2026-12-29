// Map provider and club spellings to the same opponent without relying on ambiguous initials.
const aliases: Record<string, string> = {
  "olympique de marseille":"Marseille", "marseille":"Marseille", "rc strasbourg alsace":"Strasbourg",
  "as monaco fc":"Monaco", "stade rennais fc 1901":"Rennes", "stade rennais fc":"Rennes",
  "paris saint germain fc":"Paris Saint-Germain", "paris sg":"Paris Saint-Germain", "psg":"Paris Saint-Germain",
  "es troyes ac":"Troyes", "estac troyes":"Troyes", "esperance sportive troyes aube champagne":"Troyes",
  "angers sco":"Angers", "angers sporting club de l ouest":"Angers", "le havre ac":"Le Havre",
  "toulouse fc":"Toulouse", "racing club de lens":"Lens", "le mans fc":"Le Mans",
  "aj auxerre":"Auxerre", "association jeunesse auxerroise":"Auxerre", "ogc nice":"Nice",
  "ogc nice cote d azur":"Nice", "olympique lyonnais":"Lyon", "stade brestois 29":"Brest",
  "lille osc":"Lille", "fc lorient":"Lorient", "besiktas jk":"Beşiktaş",
  "olympiakos fc":"Olympiakos", "sk sturm graz":"Sturm Graz", "bayer 04 leverkusen":"Bayer Leverkusen",
  "pfk levski sofia":"Levski Sofia", "real club celta de vigo":"Celta de Vigo", "rc celta de vigo":"Celta de Vigo", "celtic fc":"Celtic",
};
function key(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
export function clubName(name: string) {
  return aliases[key(name)] ?? name.trim();
}
export function clubId(name: string) {
  const label = key(clubName(name));
  if (label === "marseille") return 516;
  let hash = 0;
  for (const char of label) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return hash + 100000;
}
