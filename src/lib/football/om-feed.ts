// The club splits a JSON value across several React flight scripts. Decode only JSON.
export function readClubField(html: string, marker: string): unknown {
  const chunks: string[] = [];
  for (const match of html.matchAll(/self\.__next_f\.push\((\[1,[\s\S]*?\])\)<\/script>/g)) {
    try { chunks.push(JSON.parse(match[1]!)[1]); } catch { /* unrelated script */ }
  }
  const text = chunks.join("");
  const first = text.indexOf(marker);
  if (first < 0) return null;
  const start = text.indexOf(":", first) + 1;
  let depth = 0, quoted = false;
  for (let i = start; i < text.length; i++) {
    if (quoted && text[i] === "\\") { i++; continue; }
    if (text[i] === '"') quoted = !quoted;
    if (quoted) continue;
    if (text[i] === "{" || text[i] === "[") depth++;
    if ((text[i] === "}" || text[i] === "]") && --depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}
