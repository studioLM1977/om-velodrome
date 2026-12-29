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
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIsoUtc]);

  const items = [
    { label: "Jours", value: parts ? String(parts.days).padStart(2, "0") : "--" },
    { label: "Heures", value: parts ? String(parts.hours).padStart(2, "0") : "--" },
    { label: "Min", value: parts ? String(parts.minutes).padStart(2, "0") : "--" },
    { label: "Sec", value: parts ? String(parts.seconds).padStart(2, "0") : "--" },
  ];

  if (parts?.isPast) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-sm">
        Coup d&apos;envoi imminent
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3" aria-label="Compte à rebours avant le match">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex flex-col items-center rounded-xl border border-white/12 bg-[#060D1A]/55 px-2.5 py-2 backdrop-blur-md sm:min-w-[68px] sm:px-3"
        >
          <span className="font-display text-xl font-bold tabular-nums leading-none text-white sm:text-2xl">
            {item.value}
          </span>
          <span className="mt-1 text-[10px] font-medium tracking-wider text-slate-300 uppercase">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
