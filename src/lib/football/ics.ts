import type { MatchSummary } from "./types";

function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n")
    .replaceAll("\r", "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}

function toIcsUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function buildEventLines(match: MatchSummary, dtStamp: Date): string[] {
  const start = new Date(match.dateUtc);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000); // 2h default duration

  const hasScore = match.score.home !== null && match.score.away !== null;
  const summaryBase = hasScore
    ? `${match.homeTeam.name} ${match.score.home} - ${match.score.away} ${match.awayTeam.name}`
    : `${match.homeTeam.name} vs ${match.awayTeam.name}`;

  const summary = `${summaryBase} (${match.competition.shortName})`;
  const locationParts = [match.venue, match.city].filter(
    (v): v is string => Boolean(v && v.trim().length > 0),
  );
  const description = [
    `Compétition : ${match.competition.name}`,
    `Journée / Tour : ${match.round}`,
    `Statut : ${match.status.label}`,
    match.referee ? `Arbitre : ${match.referee}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const statusLine =
    match.status.code === "CANCELLED"
      ? "STATUS:CANCELLED"
      : match.status.code === "POSTPONED"
        ? "STATUS:TENTATIVE"
        : "STATUS:CONFIRMED";

  return [
    "BEGIN:VEVENT",
    `UID:om-match-${match.id}@velodrome.app`,
    `DTSTAMP:${toIcsUtcStamp(dtStamp)}`,
    `DTSTART:${toIcsUtcStamp(start)}`,
    `DTEND:${toIcsUtcStamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `LOCATION:${escapeIcsText(locationParts.join(", "))}`,
    statusLine,
    "END:VEVENT",
  ];
}

export function generateCalendarIcs(
  matches: MatchSummary[],
  calendarName = "Olympique de Marseille — Calendrier",
  dtStamp: Date = new Date(),
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OM Velodrome PWA//Nuit du Velodrome//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    "X-WR-TIMEZONE:Europe/Paris",
  ];

  for (const match of matches) {
    if (match.status.shortApiCode === "TBD" || match.status.code === "POSTPONED") continue;
    lines.push(...buildEventLines(match, dtStamp));
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function generateMatchIcs(
  match: MatchSummary,
  dtStamp: Date = new Date(),
): string {
  return generateCalendarIcs(
    [match],
    `OM — ${match.homeTeam.shortName} vs ${match.awayTeam.shortName}`,
    dtStamp,
  );
}
