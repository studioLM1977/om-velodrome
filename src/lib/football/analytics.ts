import type {
  CompetitionKey,
  CompetitionRecord,
  GoalTimingBucket,
  HeroMatchContext,
  MatchDetail,
  MatchOutcome,
  MatchSummary,
  RankEvolutionPoint,
  StandingRow,
  StandingsBundle,
  VenueSplitStat,
} from "./types";

export function sortStandings(rows: StandingRow[]): StandingRow[] {
  const sorted = [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.team.name.localeCompare(b.team.name, "fr");
  });

  return sorted.map((row, index) => ({
    ...row,
    rank: index + 1,
  }));
}

export function computeOmOutcome(match: MatchSummary): MatchOutcome | null {
  if (match.status.code !== "FINISHED") return null;
  const home = match.score.home;
  const away = match.score.away;
  if (home === null || away === null) return null;

  const omScore = match.isHome ? home : away;
  const oppScore = match.isHome ? away : home;

  if (omScore > oppScore) return "W";
  if (omScore < oppScore) return "L";

  // Check shootout winner for cup games
  if (
    match.score.penaltiesHome !== null &&
    match.score.penaltiesHome !== undefined &&
    match.score.penaltiesAway !== null &&
    match.score.penaltiesAway !== undefined
  ) {
    const omPen = match.isHome
      ? match.score.penaltiesHome
      : match.score.penaltiesAway;
    const oppPen = match.isHome
      ? match.score.penaltiesAway
      : match.score.penaltiesHome;
    if (omPen > oppPen) return "W";
    if (omPen < oppPen) return "L";
  }

  return "D";
}

export function computeForm(
  matches: MatchSummary[],
  limit = 5,
  competition?: CompetitionKey | "all",
): MatchSummary[] {
  const filtered = matches.filter((m) => {
    if (m.status.code !== "FINISHED") return false;
    if (competition && competition !== "all" && m.competition.key !== competition) {
      return false;
    }
    return true;
  });

  return filtered
    .sort((a, b) => new Date(b.dateUtc).getTime() - new Date(a.dateUtc).getTime())
    .slice(0, limit)
    .reverse();
}

// Keep enough history for every competition filter without sending the full season.
export function overviewForm(matches: MatchSummary[]): MatchSummary[] {
  const counts = new Map<CompetitionKey, number>();
  return computeForm(matches, matches.length).reverse().filter(({ competition }) => {
    const n = counts.get(competition.key) ?? 0;
    counts.set(competition.key, n + 1);
    return n < 10;
  }).reverse();
}

// Only OM results are available. Reconstructing the table needs every club's results.
export function leagueProgress(matches: MatchSummary[]): RankEvolutionPoint[] {
  let points = 0;
  return computeForm(matches, matches.length, "ligue1").flatMap(match => {
    const outcome = computeOmOutcome(match);
    if (!outcome) return [];
    points += outcome === "W" ? 3 : outcome === "D" ? 1 : 0;
    return [{
      round: match.round,
      roundNumber: match.roundNumber ?? 0,
      rank: null,
      points,
      opponent: match.isHome ? match.awayTeam.shortName : match.homeTeam.shortName,
      result: `${match.score.home}-${match.score.away}`,
    }];
  });
}

export function computeRecordFromMatches(
  matches: MatchSummary[],
  competitionKey: CompetitionKey | "all",
  competitionName: string,
): CompetitionRecord {
  const finished = matches.filter((m) => {
    if (m.status.code !== "FINISHED") return false;
    if (competitionKey !== "all" && m.competition.key !== competitionKey) {
      return false;
    }
    return m.score.home !== null && m.score.away !== null;
  });

  let won = 0;
  let drawn = 0;
  let lost = 0;
  let cleanSheets = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  for (const m of finished) {
    const omScore = m.isHome ? (m.score.home ?? 0) : (m.score.away ?? 0);
    const oppScore = m.isHome ? (m.score.away ?? 0) : (m.score.home ?? 0);
    goalsFor += omScore;
    goalsAgainst += oppScore;
    if (oppScore === 0) cleanSheets += 1;

    const outcome = m.omOutcome ?? computeOmOutcome(m);
    if (outcome === "W") won += 1;
    else if (outcome === "D") drawn += 1;
    else if (outcome === "L") lost += 1;
  }

  const played = finished.length;
  return {
    competitionKey,
    competitionName,
    played,
    won,
    drawn,
    lost,
    winRate: played > 0 ? Math.round((won / played) * 100) : 0,
    cleanSheets,
    goalsFor,
    goalsAgainst,
    goalsPerMatch: played > 0 ? Number((goalsFor / played).toFixed(2)) : 0,
    concededPerMatch: played > 0 ? Number((goalsAgainst / played).toFixed(2)) : 0,
  };
}

export function computeCompetitionRecords(
  matches: MatchSummary[],
): CompetitionRecord[] {
  const records: CompetitionRecord[] = [
    computeRecordFromMatches(matches, "all", "Toutes compétitions"),
  ];

  const byKey = new Map<CompetitionKey, string>();
  for (const m of matches) {
    if (!byKey.has(m.competition.key)) {
      byKey.set(m.competition.key, m.competition.name);
    }
  }

  const order: CompetitionKey[] = ["ligue1", "europe", "coupe_de_france", "other"];
  for (const key of order) {
    const name = byKey.get(key);
    if (!name) continue;
    const rec = computeRecordFromMatches(matches, key, name);
    if (rec.played > 0) records.push(rec);
  }

  return records;
}

export function computeVenueSplit(matches: MatchSummary[]): VenueSplitStat[] {
  const finished = matches.filter(
    (m) =>
      m.status.code === "FINISHED" &&
      m.score.home !== null &&
      m.score.away !== null,
  );

  const calc = (isHome: boolean, venueKey: "home" | "away", label: string): VenueSplitStat => {
    const subset = finished.filter((m) => m.isHome === isHome);
    let won = 0;
    let drawn = 0;
    let lost = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    let cleanSheets = 0;

    for (const m of subset) {
      const omScore = isHome ? (m.score.home ?? 0) : (m.score.away ?? 0);
      const oppScore = isHome ? (m.score.away ?? 0) : (m.score.home ?? 0);
      goalsFor += omScore;
      goalsAgainst += oppScore;
      if (oppScore === 0) cleanSheets += 1;
      const outcome = m.omOutcome ?? computeOmOutcome(m);
      if (outcome === "W") won += 1;
      else if (outcome === "D") drawn += 1;
      else if (outcome === "L") lost += 1;
    }

    const played = subset.length;
    const pts = won * 3 + drawn;
    return {
      venueKey,
      label,
      played,
      won,
      drawn,
      lost,
      winRate: played > 0 ? Math.round((won / played) * 100) : 0,
      goalsFor,
      goalsAgainst,
      cleanSheets,
      pointsPerMatch: played > 0 ? Number((pts / played).toFixed(2)) : 0,
    };
  };

  return [
    calc(true, "home", "CEPAC Vélodrome"),
    calc(false, "away", "Extérieur"),
  ];
}

const BUCKET_LABELS = ["0-15'", "16-30'", "31-45'+", "46-60'", "61-75'", "76-90'+"] as const;

export function computeGoalTimingBuckets(
  matches: Array<Pick<MatchDetail, "events">>,
): GoalTimingBucket[] {
  const buckets: GoalTimingBucket[] = BUCKET_LABELS.map((bucket) => ({
    bucket,
    scored: 0,
    conceded: 0,
  }));

  for (const match of matches) {
    for (const ev of match.events) {
      if (ev.type !== "goal" && ev.type !== "penalty" && ev.type !== "own_goal") {
        continue;
      }
      const m = ev.minute;
      let idx = 5;
      if (m <= 15) idx = 0;
      else if (m <= 30) idx = 1;
      else if (m <= 45) idx = 2;
      else if (m <= 60) idx = 3;
      else if (m <= 75) idx = 4;
      else idx = 5;

      const target = buckets[idx];
      if (!target) continue;
      if (ev.isOm) {
        target.scored += 1;
      } else {
        target.conceded += 1;
      }
    }
  }

  return buckets;
}

export function computeHalftimeGoalBuckets(
  matches: MatchSummary[],
): GoalTimingBucket[] {
  let firstScored = 0;
  let firstConceded = 0;
  let secondScored = 0;
  let secondConceded = 0;

  for (const m of matches) {
    if (m.status.code !== "FINISHED") continue;
    const ftHome = m.score.home;
    const ftAway = m.score.away;
    const htHome = m.score.halftimeHome;
    const htAway = m.score.halftimeAway;
    if (
      ftHome === null ||
      ftHome === undefined ||
      ftAway === null ||
      ftAway === undefined ||
      htHome === null ||
      htHome === undefined ||
      htAway === null ||
      htAway === undefined
    ) {
      continue;
    }

    const omFt = m.isHome ? ftHome : ftAway;
    const oppFt = m.isHome ? ftAway : ftHome;
    const omHt = m.isHome ? htHome : htAway;
    const oppHt = m.isHome ? htAway : htHome;

    firstScored += Math.max(0, omHt);
    firstConceded += Math.max(0, oppHt);
    secondScored += Math.max(0, omFt - omHt);
    secondConceded += Math.max(0, oppFt - oppHt);
  }

  return [
    { bucket: "1re MT (0-45')", scored: firstScored, conceded: firstConceded },
    { bucket: "2e MT (46-90')", scored: secondScored, conceded: secondConceded },
  ];
}

export function buildHeroMatchContext(
  heroMatch: MatchSummary | null,
  standings: StandingsBundle,
): HeroMatchContext | null {
  if (!heroMatch || !["ligue1", "europe"].includes(heroMatch.competition.key)) return null;

  const table =
    heroMatch.competition.key === "europe"
      ? (standings.europe?.table ?? [])
      : (standings.ligue1?.split.all ?? []);

  if (table.length === 0) return null;

  const homeRow = table.find((r) => r.team.id === heroMatch.homeTeam.id);
  const awayRow = table.find((r) => r.team.id === heroMatch.awayTeam.id);

  if (!homeRow && !awayRow) return null;

  return {
    home: {
      rank: homeRow?.rank ?? null,
      points: homeRow?.points ?? null,
      form: (homeRow?.form ?? []).slice(-5),
    },
    away: {
      rank: awayRow?.rank ?? null,
      points: awayRow?.points ?? null,
      form: (awayRow?.form ?? []).slice(-5),
    },
  };
}

export function getHeroAndSurroundingMatches(matches: MatchSummary[]): {
  heroMatch: MatchSummary | null;
  lastResult: MatchSummary | null;
  upcomingMatches: MatchSummary[];
} {
  const live = matches.find((m) => m.status.isLive);
  const sortedAsc = [...matches].sort(
    (a, b) => new Date(a.dateUtc).getTime() - new Date(b.dateUtc).getTime(),
  );
  const upcoming = sortedAsc.filter(
    (m) => m.status.code === "UPCOMING",
  );
  const finishedDesc = [...matches]
    .filter((m) => m.status.code === "FINISHED")
    .sort((a, b) => new Date(b.dateUtc).getTime() - new Date(a.dateUtc).getTime());

  const heroMatch = live ?? upcoming[0] ?? finishedDesc[0] ?? null;
  const lastResult = finishedDesc[0] ?? null;
  const upcomingMatches = upcoming
    .filter((m) => !heroMatch || m.id !== heroMatch.id)
    .slice(0, 3);

  return { heroMatch, lastResult, upcomingMatches };
}
