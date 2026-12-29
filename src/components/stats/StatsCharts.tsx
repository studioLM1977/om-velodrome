"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  GoalTimingBucket,
  RankEvolutionPoint,
  VenueSplitStat,
} from "@/lib/football/types";

const tooltipStyle = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--border-strong)",
  borderRadius: "12px",
  color: "var(--text)",
  fontSize: "12px",
};

export function VenueComparisonChart({ data }: { data: VenueSplitStat[] }) {
  const chartData = data.map((d) => ({
    name: d.label,
    "Victoires (%)": d.winRate,
    "Buts marqués": d.goalsFor,
    "Buts encaissés": d.goalsAgainst,
  }));

  return (
    <div className="h-[270px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis dataKey="name" tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
          <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="Buts marqués" fill="#009FE3" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="Buts encaissés" fill="#64748B" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GoalTimingChart({ data }: { data: GoalTimingBucket[] }) {
  return (
    <div className="h-[270px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis dataKey="bucket" tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar name="Buts marqués" dataKey="scored" fill="#009FE3" radius={[6, 6, 0, 0]} isAnimationActive={false} />
          <Bar name="Buts encaissés" dataKey="conceded" fill="#EF4444" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RankEvolutionChart({ data }: { data: RankEvolutionPoint[] }) {
  return (
    <div className="h-[280px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
          <XAxis dataKey="round" tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
          <YAxis
            reversed
            domain={[1, 18]}
            ticks={[1, 3, 6, 10, 14, 18]}
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value) => [`${String(value ?? "")}e place`, "Classement"]}
          />
          <Line
            type="monotone"
            dataKey="rank"
            stroke="#009FE3"
            strokeWidth={3}
            dot={{ r: 4, fill: "#009FE3", stroke: "#F8FAFC", strokeWidth: 1.5 }}
            activeDot={{ r: 6 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
