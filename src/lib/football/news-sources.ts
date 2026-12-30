export const newsSources = {
  om: { label: "OM.fr", url: "https://www.om.fr/fr/actualites" },
  phoceen: { label: "Le Phocéen", url: "https://www.lephoceen.fr/" },
  fcm: { label: "Football Club de Marseille", url: "https://www.footballclubdemarseille.fr/" },
} as const;

export type NewsSource = keyof typeof newsSources;
export const sourceIds = Object.keys(newsSources) as NewsSource[];

export interface NewsItem {
  source: NewsSource;
  slug: string;
  title: string;
  category: string;
  image: string | null;
  url: string;
  publishedAt?: string;
}

export interface NewsFeed {
  items: NewsItem[];
  updatedAt: string;
  unavailable: NewsSource[];
  staleSources: NewsSource[];
  stale?: boolean;
  notice?: string;
}
