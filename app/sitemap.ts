import type { MetadataRoute } from "next";
import { getTopPapersForSitemap } from "@/lib/turso-papers";
import { getInstitutionsSnapshot, getTopicsSnapshot, getCorpusStats } from "@/lib/seo-snapshots";
import { getSiteUrl } from "@/lib/site-url";

export const revalidate = 86400; // Cache sitemap for 24 hours

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const stats = getCorpusStats();
  const { institutions } = getInstitutionsSnapshot();
  const { topics } = getTopicsSnapshot();
  const snapshotDate = new Date(stats.asOf);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}`,
      lastModified: snapshotDate,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/stats`,
      lastModified: snapshotDate,
      changeFrequency: "weekly",
      priority: 0.95,
    },
    {
      url: `${siteUrl}/institutions`,
      lastModified: snapshotDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/topics`,
      lastModified: snapshotDate,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/about`,
      lastModified: snapshotDate,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/submit`,
      lastModified: snapshotDate,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: snapshotDate,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: snapshotDate,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/policy`,
      lastModified: snapshotDate,
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];

  const institutionRoutes: MetadataRoute.Sitemap = institutions.map((inst) => ({
    url: `${siteUrl}/institutions/${inst.slug}`,
    lastModified: snapshotDate,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const topicRoutes: MetadataRoute.Sitemap = topics.map((topic) => ({
    url: `${siteUrl}/topics/${topic.slug}`,
    lastModified: snapshotDate,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const hubRoutes = [...staticRoutes, ...institutionRoutes, ...topicRoutes];

  try {
    const papers = await getTopPapersForSitemap(250);
    const paperRoutes: MetadataRoute.Sitemap = papers.map((paper) => {
      const identifier = paper.doi || paper.id;
      return {
        url: `${siteUrl}/paper/${encodeURIComponent(identifier)}`,
        lastModified: paper.updated_at ? new Date(paper.updated_at) : snapshotDate,
        changeFrequency: "weekly" as const,
        priority: 0.65,
      };
    });

    return [...hubRoutes, ...paperRoutes];
  } catch {
    return hubRoutes;
  }
}
