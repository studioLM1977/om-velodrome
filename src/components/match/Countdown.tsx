"use client";

import React, { useEffect, useState } from "react";
import { getCountdownParts } from "@/lib/football/dates";

export function Countdown({ targetIsoUtc }: { targetIsoUtc: string }) {
  const [parts, setParts] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
  } | null>(null);

  useEffect(() => {
    const update = () => setParts(getCountdownParts(targetIsoUtc));
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, [targetIsoUtc]);

  if (parts?.isPast) {
    return <span className="max-w-28 text-xs text-sky-200">En attente du score</span>;
  }

  return (
    <span role="timer" className="text-[11px] font-semibold whitespace-nowrap text-sky-200 tabular-nums sm:text-sm">
      {parts ? `${parts.days ? parts.days + " j " : ""}${parts.hours} h ${String(parts.minutes).padStart(2, "0")} min` : "…"}
    </span>
  );
}
