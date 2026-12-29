# AGENTS.md — OM : Nuit du Vélodrome

Application web PWA dédiée à l'Olympique de Marseille (Next.js App Router, TypeScript strict, Tailwind CSS v4, Recharts, Framer Motion, Lucide).

## Architecture

- `src/app/` : Pages App Router (`/`, `/matchs`, `/matchs/[id]`, `/classements`, `/effectif`, `/effectif/[id]`, `/stats`, `/club`), `manifest.ts` et Route Handlers serveur `/api/om/*`.
- `src/lib/football/` : Couche d'abstraction fournisseur strictement côté serveur :
  - `types.ts` — schéma canonique indépendant de l'API externe (`DataSource = "football-data" | "api-football" | "demo"`).
  - `config.ts` — résolution dynamique de la saison, des compétitions et du fournisseur actif (`FOOTBALL_PROVIDER=auto`).
  - `cache.ts` — cache mémoire TTL adaptatif (`60s` live, `30min` matchs, `1h` classements, `6h` effectif/stats/club), déduplication des appels en vol et cooldown de rafraîchissement manuel.
  - `http-cache.ts` — en-têtes `Cache-Control` Edge CDN Vercel (`s-maxage` + `stale-while-revalidate`).
  - `dates.ts` — stockage UTC ISO 8601, affichage fuseau local (`Europe/Paris` par défaut), normalisation des statuts de match.
  - `ics.ts` — génération iCalendar (RFC 5545) unitaire ou saison.
  - `analytics.ts` — tri de classements, forme récente, split CEPAC Vélodrome vs Extérieur, buts par tranche de 15 min.
  - `football-data.ts` — adaptateur **football-data.org v4** (recommandé pour la saison en cours `2026-2027` gratuitement : Ligue 1 + Ligue des Champions, `OM_FOOTBALL_DATA_TEAM_ID=516`).
  - `api-football.ts` — adaptateur **API-Football v3** (détection dynamique de la plage de saisons du plan gratuit, `OM_TEAM_ID=81`).
  - `mock-provider.ts` — mode démo réaliste complet activé automatiquement si aucune clé API n'est renseignée.
  - `index.ts` — façade serveur unifiée.
- `src/components/` : primitives UI (`ui/`), shell responsive (`layout/`), et modules fonctionnels (`match/`, `standings/`, `squad/`, `stats/`).
- `public/sw.js` & `public/icons/` : Service Worker *network-first / cache-fallback* et icônes PWA.

## Commandes

```bash
npm run dev        # Serveur de développement
npm run typecheck  # Vérification TypeScript (tsc --noEmit)
npm run lint       # Lint ESLint
npm test           # Tests unitaires Vitest
npm run build      # Build de production (fonctionne sans clé API)
npm run start      # Serveur de production
```

## Règles de sécurité

- `FOOTBALL_DATA_API_KEY` et `FOOTBALL_API_KEY` sont lues **exclusivement** côté serveur (`src/lib/football/` et `/api/om/*`).
- Ne jamais utiliser de préfixe `NEXT_PUBLIC_` pour une clé API ou un secret.
- Ne jamais committer `.env.local` (garder `.env.example` documenté et versionné).
- Les composants client ne consomment que `/api/om/*` et ne contactent jamais directement les APIs externes.
