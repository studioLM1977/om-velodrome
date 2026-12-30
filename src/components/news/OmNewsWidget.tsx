"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ExternalLink, Newspaper } from "lucide-react";
import { useAppContext } from "@/components/layout/AppProvider";
import { Card, Skeleton } from "@/components/ui/primitives";
import { newsSources, sourceIds, type NewsFeed, type NewsItem, type NewsSource } from "@/lib/football/news-sources";

const mercato = /mercato|transfert|prêté|recrue|signe\b|rejoint|prolonge|bienvenue|quitte|arrivée|départ/i;
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

function Article({ item }: { item: NewsItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 rounded-2xl">
      <Card className="flex h-full items-center gap-3 p-3 hover:border-[var(--accent)]/45 sm:p-4">
        <div className="grid size-[76px] shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--accent-soft)] min-[375px]:size-[88px]">
          {item.image && !failed ? (
            <img src={item.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
          ) : <Newspaper className="size-7 text-[var(--accent-bright)]" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1 text-xs font-semibold text-[var(--accent-bright)]">
            <span>{newsSources[item.source].label}</span>
            <ExternalLink size={13} className="shrink-0" />
          </div>
          <h3 className="text-sm leading-snug font-semibold text-[var(--text)] group-hover:text-[var(--accent-bright)]">
            {item.title}
          </h3>
          <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)]">
            {item.category !== newsSources[item.source].label && <span>{item.category}</span>}
            {item.publishedAt && <time dateTime={item.publishedAt}>{dateFormat.format(new Date(item.publishedAt))}</time>}
          </div>
        </div>
      </Card>
    </a>
  );
}

export function OmNewsWidget() {
  const { refreshTick } = useAppContext();
  const lastRefresh = useRef(refreshTick);
  const [transfers, setTransfers] = useState(false);
  const [source, setSource] = useState<NewsSource | "all">("all");
  const [limit, setLimit] = useState(6);
  const [feed, setFeed] = useState<NewsFeed>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const force = lastRefresh.current !== refreshTick;
    lastRefresh.current = refreshTick;
    let lastLoad = 0;
    async function load(refresh = false) {
      lastLoad = Date.now();
      try {
        const res = await fetch("/api/om/news?limit=36" + (refresh ? "&refresh=1" : ""), {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const data: NewsFeed = await res.json();
        if (!data.items?.length) throw new Error();
        if (controller.signal.aborted) return;
        setFeed(data);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    const resume = () => {
      if (!document.hidden && navigator.onLine && Date.now() - lastLoad >= 300_000) void load();
    };
    const reconnect = () => void load();
    void load(force);
    const timer = window.setInterval(resume, 60_000);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", reconnect);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", reconnect);
    };
  }, [refreshTick]);

  const selected = (feed?.items ?? []).filter(item =>
    (source === "all" || source === item.source) &&
    (!transfers || mercato.test(item.category + " " + item.title)));
  const loading = !feed && !failed;
  const labels = (ids: NewsSource[]) => ids.map(id => newsSources[id].label).join(", ");
  return (
    <section id="actualites" aria-labelledby="news-title" className="scroll-mt-24 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="news-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Newspaper size={20} className="text-[var(--accent-bright)]" />
          Actualités de l’OM
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-[var(--surface-elevated)] p-1">
            {["À la une", "Mercato"].map((label, index) => (
              <button type="button" key={label} onClick={() => { setTransfers(index === 1); setLimit(6); }}
                aria-pressed={transfers === (index === 1)}
                className="min-h-9 rounded-lg px-3 text-xs font-semibold aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent-bright)]">
                {label}
              </button>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            <select aria-label="Source des actualités" value={source}
              onChange={event => { setSource(event.target.value as typeof source); setLimit(6); }}
              className="h-11 w-full min-w-32 appearance-none rounded-xl border border-[var(--border)] bg-[var(--surface)] pr-7 pl-3 text-xs font-semibold sm:w-52">
              <option value="all">Tous les médias</option>
              {sourceIds.map(id => <option key={id} value={id}>{newsSources[id].label}</option>)}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute top-3.5 right-2" />
          </div>
        </div>
      </div>
      <div role="status" className="space-y-1 text-sm text-[var(--text-muted)] empty:hidden">
        {failed && <p>{feed ? "Actualisation impossible. Derniers articles disponibles." : "Fil temporairement indisponible."}</p>}
        {feed?.notice && <p>{feed.notice}</p>}
        {!!feed?.unavailable.length && <p>Source indisponible · {labels(feed.unavailable)}</p>}
        {!!feed?.staleSources.length && <p>Actualisation en attente · {labels(feed.staleSources)}</p>}
        {feed && transfers && !selected.length && <p>Aucun article mercato pour cette sélection.</p>}
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {loading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)
          : selected.slice(0, limit).map(item => <Article key={item.url} item={item} />)}
      </div>
      {selected.length > limit && (
        <button type="button" onClick={() => setLimit(current => current + 6)}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-soft)] text-sm font-semibold text-[var(--accent-bright)]">
          Voir plus d’articles <ChevronDown size={16} />
        </button>
      )}
      <div className="flex flex-wrap gap-x-4 text-xs text-[var(--text-muted)]">
        {sourceIds.map(id => <a key={id} href={newsSources[id].url} target="_blank" rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1 hover:underline">
          {newsSources[id].label} <ExternalLink size={12} />
        </a>)}
      </div>
    </section>
  );
}
