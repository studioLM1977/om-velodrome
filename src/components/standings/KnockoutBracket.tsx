"use client";

import React from "react";
import Link from "next/link";
import { TeamCrest } from "@/components/ui/primitives";
import type { KnockoutRound } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export function KnockoutBracket({ rounds }: { rounds: KnockoutRound[] }) {
  if (rounds.length === 0) return null;

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex min-w-[640px] gap-5">
        {rounds.map((round) => (
          <div key={round.key} className="flex min-w-[230px] flex-1 flex-col gap-3">
            <h3 className="font-display border-b border-[var(--border)] pb-2 text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              {round.name}
            </h3>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {round.ties.map((tie) => {
                const body = (
                  <div
                    className={cn(
                      "velodrome-card rounded-xl p-3 transition-colors",
                      tie.matchId && "hover:border-[var(--accent)]/45",
                    )}
                  >
                    <div className="space-y-2">
                      {[tie.homeTeam, tie.awayTeam].map((team, idx) => {
                        const isWinner =
                          tie.winnerId !== null &&
                          tie.winnerId !== undefined &&
                          tie.winnerId === team.id;
                        return (
                          <div
                            key={`${tie.id}-${team.id}-${idx}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <TeamCrest team={team} size={20} />
                              <span
                                className={cn(
                                  "truncate",
                                  team.isOm
                                    ? "font-bold text-[var(--accent-bright)]"
                                    : isWinner
                                      ? "font-semibold text-[var(--text)]"
                                      : "text-[var(--text-muted)]",
                                )}
                              >
                                {team.name}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)] pt-2 text-[11px]">
                      <span className="text-[var(--text-subtle)]">{tie.round}</span>
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                        {tie.aggregateScore ?? tie.scoreText ?? "À venir"}
                      </span>
                    </div>
                  </div>
                );

                return tie.matchId ? (
                  <Link key={tie.id} href={`/matchs/${tie.matchId}`}>
                    {body}
                  </Link>
                ) : (
                  <div key={tie.id}>{body}</div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
