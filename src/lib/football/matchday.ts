import type { MatchDetail, MatchSummary } from "./types";

export function matchChanges(before: MatchSummary | MatchDetail, after: MatchSummary | MatchDetail) {
  const changes: Array<{ kind: "kickoff" | "lineup" | "goals"; text: string }> = [];
  if (before.id !== after.id || before.season !== after.season) return changes;
  const side = after.isHome ? "home" : "away";
  if ("lineups" in before && "lineups" in after &&
    !before.lineups[side]?.startXI.length && after.lineups[side]?.startXI.length) {
    changes.push({ kind: "lineup", text: "Le onze de l’OM est disponible" });
  }
  if (before.status.code === "UPCOMING" && after.status.isLive) {
    changes.push({ kind: "kickoff", text: "Coup d’envoi" });
  }
  const { home, away } = after.score;
  if ((before.status.isLive || after.status.isLive) && home !== null && away !== null &&
    (home > (before.score.home ?? 0) || away > (before.score.away ?? 0))) {
    changes.push({ kind: "goals", text: `But ! ${after.homeTeam.shortName} ${home} – ${away} ${after.awayTeam.shortName}` });
  }
  return changes;
}

export function highlights(match: MatchDetail) {
  const events = [...match.events].sort((a,b) => a.minute - b.minute || (a.extraMinute ?? 0) - (b.extraMinute ?? 0));
  let home = 0;
  let away = 0;
  const moments = events.map(event => {
    const goal = ["goal", "penalty", "own_goal"].includes(event.type);
    if (goal) {
      if (event.teamId === match.homeTeam.id) home++;
      if (event.teamId === match.awayTeam.id) away++;
    }
    return { event, home, away, goal };
  });
  // Incomplete feeds or a different attribution of own goals cannot reconstruct the score.
  return { moments, complete: home === match.score.home && away === match.score.away };
}
