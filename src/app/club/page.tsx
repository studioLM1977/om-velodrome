"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Building2, Calendar, MapPin, Star, Trophy, User } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import {
  Badge,
  Card,
  ErrorState,
  Skeleton,
  TeamCrest,
} from "@/components/ui/primitives";
import type { ClubInfo, DataEnvelope } from "@/lib/football/types";
import { cn } from "@/lib/utils";

export default function ClubPage() {
  const { season, refreshTick, reportMeta } = useAppContext();
  const [envelope, setEnvelope] = useState<DataEnvelope<ClubInfo> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (forceRefresh = false) => {
      try {
        setError(null);
        const res = await fetch(
          `/api/om/club?season=${season}${forceRefresh ? "&refresh=1" : ""}`,
        );
        if (!res.ok) throw new Error(`Erreur serveur (${res.status})`);
        const json = (await res.json()) as DataEnvelope<ClubInfo>;
        setEnvelope(json);
        reportMeta({
          updatedAt: json.updatedAt,
          source: json.source,
          season: json.season,
          availableSeasons: json.availableSeasons,
          hasLiveMatch: json.hasLiveMatch,
          notice: json.notice ?? null,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erreur inconnue");
      } finally {
        setLoading(false);
      }
    },
    [season, reportMeta],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData(refreshTick > 0);
    }, 0);
    return () => window.clearTimeout(id);
  }, [season, refreshTick, loadData]);

  if (loading && !envelope) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full rounded-3xl" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      </div>
    );
  }

  if (error || !envelope?.data) {
    return (
      <ErrorState
        message={error ?? "Informations club indisponibles."}
        onRetry={() => loadData(true)}
      />
    );
  }

  const club = envelope.data;

  return (
    <div className="space-y-6">
      {/* Hero Identity */}
      <Card className="relative overflow-hidden bg-gradient-to-br from-[#0A1D36] via-[#071427] to-[#050C18] p-6 text-white sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#D4AF37]/15 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center">
          <TeamCrest team={club.team} size={84} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="gold"
                className="border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F3D778]"
              >
                <Star className="h-3 w-3 fill-current" />À jamais les premiers · 1993
              </Badge>
              <span className="text-xs text-slate-300">
                Fondé en {club.founded}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">
              {club.team.name}
            </h1>
            <p className="text-sm text-slate-300">
              Devise : <span className="font-semibold text-white">{club.motto}</span> ·{" "}
              {club.colors}
            </p>
          </div>
        </div>
      </Card>

      {/* Dynamic Club Details */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-bright)]">
            <Building2 className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            {club.stadium.name}
          </h2>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent-bright)]">
            {club.stadium.capacity.toLocaleString("fr-FR")} places
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {club.stadium.address}
          </p>
        </Card>

        <Card className="p-5">
          {club.coach.photo ? (
            <img
              src={club.coach.photo}
              alt={club.coach.name}
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="mb-3 h-12 w-12 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] object-cover object-top"
            />
          ) : (
            <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-bright)]">
              <User className="h-4 w-4" />
            </div>
          )}
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Entraîneur principal
          </h2>
          <p className="mt-1 font-display text-xl font-bold text-[var(--text)]">
            {club.coach.name}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            {club.coach.nationality} · En poste depuis {club.coach.since}
          </p>
        </Card>

        <Card className="p-5">
          <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-bright)]">
            <Calendar className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Saison {season}-{season + 1}
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs text-[var(--text-muted)]">
            <li className="flex justify-between">
              <span>Ligue 1</span>
              <span className="font-semibold tabular-nums text-[var(--text)]">
                {club.seasonSnapshot.rankLigue1
                  ? `${club.seasonSnapshot.rankLigue1}${club.seasonSnapshot.rankLigue1 === 1 ? "er" : "e"}`
                  : "—"}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span>Europe</span>
              <span className="truncate font-semibold text-[var(--text)]">
                {club.seasonSnapshot.europeStatus ?? "—"}
              </span>
            </li>
            <li className="flex justify-between gap-2">
              <span>Coupe de France</span>
              <span className="truncate font-semibold text-[var(--text)]">
                {club.seasonSnapshot.cupStatus ?? "—"}
              </span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Palmarès */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[var(--gold)]" />
          <h2 className="font-display text-xl font-bold text-[var(--text)]">
            Palmarès majeur
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {club.trophies.map((t) => (
            <Card
              key={t.id}
              className={cn(
                "p-5",
                t.highlight &&
                  "border-[var(--gold)]/45 bg-gradient-to-br from-[var(--gold-soft)] to-[var(--surface)]",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[var(--text)]">
                    {t.title}
                  </h3>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wider text-[var(--text-subtle)]">
                    {t.category === "europe"
                      ? "Trophée européen"
                      : t.category === "national"
                        ? "Compétition nationale"
                        : "Coupe nationale"}
                  </p>
                </div>
                <span
                  className={cn(
                    "font-display text-3xl font-extrabold tabular-nums",
                    t.highlight ? "text-[var(--gold)]" : "text-[var(--accent-bright)]",
                  )}
                >
                  {t.count}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {t.years.map((yr) => (
                  <span
                    key={yr}
                    className={cn(
                      "rounded-md border px-2 py-0.5 text-[11px] font-medium tabular-nums",
                      t.highlight
                        ? "border-[var(--gold)]/35 bg-[var(--gold-soft)] text-[var(--gold)]"
                        : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-muted)]",
                    )}
                  >
                    {yr}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
