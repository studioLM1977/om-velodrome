"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Search, User, ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAppContext } from "./AppProvider";
import type { SearchResultItem } from "@/lib/football/types";

export function CommandSearch() {
  const { searchOpen, setSearchOpen, season } = useAppContext();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!searchOpen) {
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/om/search?q=${encodeURIComponent(query)}&season=${season}`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as { results?: SearchResultItem[] };
        if (!cancelled) {
          setResults(json.results ?? []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, searchOpen, season]);

  const closeModal = () => {
    setQuery("");
    setSearchOpen(false);
  };

  const navigate = (href: string) => {
    closeModal();
    router.push(href);
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-16 backdrop-blur-sm sm:pt-24"
          onClick={closeModal}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="velodrome-card w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un match, un joueur, une page..."
                className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
              />
              <button
                type="button"
                onClick={closeModal}
                aria-label="Fermer la recherche"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {loading && results.length === 0 ? (
                <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
                  Recherche en cours...
                </div>
              ) : results.length === 0 ? (
                <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
                  Aucun résultat pour « {query} ».
                </div>
              ) : (
                <ul className="space-y-1">
                  {results.map((item) => {
                    const Icon =
                      item.type === "player"
                        ? User
                        : item.type === "match"
                          ? Calendar
                          : ArrowRight;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => navigate(item.href)}
                          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)] cursor-pointer"
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-bright)]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[var(--text)]">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-[var(--text-muted)]">
                              {item.subtitle}
                            </p>
                          </div>
                          {item.badge && (
                            <span className="tabular-nums shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-2 text-[11px] text-[var(--text-subtle)]">
              <span>Navigation rapide</span>
              <span>Échap pour fermer</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
