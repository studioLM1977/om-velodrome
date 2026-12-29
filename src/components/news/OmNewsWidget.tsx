"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Newspaper } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { Badge, Card, Skeleton } from "@/components/ui/primitives";
import type { OmNewsItem } from "@/lib/football/om-news";

interface OmNewsResponse {
  items: OmNewsItem[];
  updatedAt: string;
  source: string;
}

export function OmNewsWidget() {
  const { refreshTick } = useAppContext();
  const lastRefresh = useRef(refreshTick);
  const [transfers, setTransfers] = useState(false);
  const [items, setItems] = useState<OmNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    const force = lastRefresh.current !== refreshTick;
    lastRefresh.current = refreshTick;
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/om/news?limit=12${force ? "&refresh=1" : ""}`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as OmNewsResponse;
        if (active && Array.isArray(json.items)) {
          setItems(json.items);
        }
      } catch {
        // Non-fatal: keep page clean when offline or OM.fr unavailable
      } finally {
        if (active) setLoading(false);
      }
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [refreshTick]);

  const selected = transfers
    ? items.filter(item => /mercato|transfert|prêté|recrue|signe|rejoint|prolonge|bienvenue|quitte|arrivée|départ/i.test(item.category + " " + item.title))
    : items.slice(0, 6);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-[var(--text)]">
          <Newspaper className="h-5 w-5 text-[var(--accent-bright)]" />
          Actualités officielles OM
        </h2>
        <a
          href="https://www.om.fr/fr/actualites"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-bright)] hover:underline"
        >
          Tout voir sur OM.fr
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="flex gap-2">
        {["À la une", "Mercato"].map((label, index) => (
          <button key={label} onClick={() => setTransfers(!!index)} aria-pressed={transfers === !!index}
            className="min-h-10 rounded-xl px-4 text-sm font-semibold aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent-bright)]">
            {label}
          </button>
        ))}
      </div>
      {!loading && !selected.length && <p className="text-sm text-[var(--text-muted)]">
        {!items.length ? "Le fil OM.fr est temporairement indisponible." : "Aucune annonce mercato parmi les dernières actualités du club."}
      </p>}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {selected.map((item) => {
            const imgBroken = !item.image || failedImages[item.slug];
            return (
              <a
                key={item.slug}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block h-full"
              >
                <Card className="flex h-full flex-col overflow-hidden transition-all hover:border-[var(--accent)]/45">
                  <div className="relative aspect-video w-full overflow-hidden bg-[var(--surface-elevated)]">
                    {!imgBroken && item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [item.slug]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A1D36] to-[#050C18] text-[#2FAEE0]">
                        <Newspaper className="h-8 w-8 opacity-60" />
                      </div>
                    )}
                    <div className="absolute top-2.5 left-2.5">
                      <Badge
                        variant="azure"
                        className="border-white/15 bg-[#060D1A]/80 text-[#7DD3FC] backdrop-blur-sm"
                      >
                        {item.category}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug text-[var(--text)] transition-colors group-hover:text-[var(--accent-bright)]">
                      {item.title}
                    </h3>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
                      <span>OM.fr</span>
                      <ExternalLink className="h-3.5 w-3.5 opacity-60 transition-opacity group-hover:opacity-100" />
                    </div>
                  </div>
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}
