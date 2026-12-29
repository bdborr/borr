import statsData from "@/lib/seo-data/stats.json";
import institutionsData from "@/lib/seo-data/institutions.json";
import topicsData from "@/lib/seo-data/topics.json";

export type FiveYearBin = {
  label: string;
  start: number;
  end: number;
  count: number;
  adjusted: number;
  partial: boolean;
};

export type Post2020Row = {
  year: number;
  total: number;
  articles: number;
  oa: number;
  abstract: number;
};

export type TypeCountRow = {
  type: string;
  count: number;
};

export type AnnualPoint = {
  year: number;
  total: number;
};

export type CorpusStatsSnapshot = {
  asOf: string;
  totalCorpus: number;
  distinctYears: number;
  pre1950: number;
  future2027Plus: number;
  epoch1970Count: number;
  fiveYearBins: FiveYearBin[];
  post2020: Post2020Row[];
  annual1971To2026: AnnualPoint[];
  typesAll: TypeCountRow[];
  types2026: TypeCountRow[];
};

export type SnapshotPaper = {
  id: string;
  doi: string | null;
  title: string;
  authors: string[];
  year: number | null;
  journal: string | null;
  citations: number;
  accessType: string | null;
};

export type InstitutionSnapshot = {
  slug: string;
  name: string;
  shortName: string;
  city: string;
  category: string;
  website: string;
  totalPapers: number;
  papers2026: number;
  openAccessPapers: number;
  totalCitations: number;
  yearly: { year: number; count: number }[];
  topPapers: SnapshotPaper[];
};

export type TopicSnapshot = {
  slug: string;
  name: string;
  category: string;
  searchQuery: string;
  summary: string;
  totalPapers: number;
  papers2026: number;
  openAccessPapers: number;
  yearly: { year: number; count: number }[];
  topPapers: SnapshotPaper[];
};

export function getCorpusStats(): CorpusStatsSnapshot {
  return statsData as CorpusStatsSnapshot;
}

export function getInstitutionsSnapshot(): { asOf: string; institutions: InstitutionSnapshot[] } {
  return institutionsData as { asOf: string; institutions: InstitutionSnapshot[] };
}

export function getInstitutionBySlug(slug: string): InstitutionSnapshot | undefined {
  return getInstitutionsSnapshot().institutions.find((inst) => inst.slug === slug);
}

export function getTopicsSnapshot(): { asOf: string; topics: TopicSnapshot[] } {
  return topicsData as { asOf: string; topics: TopicSnapshot[] };
}

export function getTopicBySlug(slug: string): TopicSnapshot | undefined {
  return getTopicsSnapshot().topics.find((t) => t.slug === slug);
}

export function paperHrefFromSnapshot(paper: SnapshotPaper): string {
  return `/paper/${encodeURIComponent(paper.doi || paper.id)}`;
}
