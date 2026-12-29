"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Search, User, ArrowRight, X } from "lucide-react";
import { useFan } from "@/components/fan/FanProvider";
import { useAppContext } from "./AppProvider";
import type { SearchResultItem } from "@/lib/football/types";

export function CommandSearch() {
  const { searchOpen, season } = useAppContext();
  return searchOpen ? <SearchDialog key={season} season={season} /> : null;
}

function SearchDialog({ season }: { season: number }) {
  const { prefs } = useFan();
  const { setSearchOpen } = useAppContext();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    input.current?.focus();
    return () => modal.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const handle = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/om/search?q=${encodeURIComponent(query)}&season=${season}`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { results?: SearchResultItem[] };
        if (!controller.signal.aborted) setResults(json.results ?? []);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 140);
    return () => {
      controller.abort();
      window.clearTimeout(handle);
    };
  }, [query, season]);

  const closeModal = () => setSearchOpen(false);

  const navigate = (href: string) => {
    closeModal();
    router.push(href);
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Recherche rapide"
      onCancel={closeModal}
      onClick={e => { if (e.target === e.currentTarget) closeModal(); }}
      className="velodrome-card mx-auto mt-[8dvh] w-[94vw] max-w-xl rounded-2xl text-[var(--text)] backdrop:bg-black/65 backdrop:backdrop-blur-sm"
    >
      <div>
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={input}
            aria-label="Rechercher un match, un joueur ou une page"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="search-results"
            aria-activedescendant={results[active]?.id}
            onKeyDown={(e) => {
              if (!results.length || e.nativeEvent.isComposing) return;
              if (e.key === "Enter" && results[active]) navigate(results[active].href);
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              e.preventDefault();
              const next = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length;
              setActive(next);
              document.getElementById(results[next]!.id)?.scrollIntoView({ block: "nearest" });
            }}
            value={query}
            onChange={(e) => {
              setResults([]);
              setError(false);
              setLoading(true);
              setActive(0);
              setQuery(e.target.value);
            }}
            placeholder="Rechercher un match, un joueur, une page..."
            className="min-w-0 flex-1 bg-transparent text-base text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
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

        <div className="max-h-[56dvh] overflow-y-auto p-2">
          {error ? (
            <p role="alert" className="p-5 text-sm">Recherche indisponible. Vérifiez votre connexion et réessayez.</p>
          ) : loading ? (
            <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
              Recherche en cours...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
              Aucun résultat pour « {query} ».
            </div>
          ) : (
            <ul id="search-results" role="listbox" aria-label="Résultats" className="space-y-1">
              {results.map((item, index) => {
                const Icon =
                  item.type === "player"
                    ? User
                    : item.type === "match"
                      ? Calendar
                      : ArrowRight;
                return (
                  <li key={item.id} role="presentation">
                    <button
                      type="button"
                      id={item.id}
                      role="option"
                      aria-selected={index === active}
                      tabIndex={-1}
                      onClick={() => navigate(item.href)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors aria-selected:bg-[var(--accent-soft)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-bright)]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[var(--text)]">
                          {item.title}
                        </p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {prefs.hidden && item.type === "player" ? item.badge : item.subtitle}
                        </p>
                      </div>
                      {item.badge && !prefs.hidden && (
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
          <span>↑ ↓ Choisir · Entrée pour ouvrir</span>
          <span>Échap pour fermer</span>
        </div>
      </div>
    </dialog>
  );
}
