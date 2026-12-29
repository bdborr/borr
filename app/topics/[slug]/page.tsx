import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Compass, Search } from "lucide-react";
import {
  getTopicBySlug,
  getTopicsSnapshot,
  paperHrefFromSnapshot,
} from "@/lib/seo-snapshots";
import { escapeJsonForHtml } from "@/lib/metadata";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getTopicsSnapshot().topics.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) return { title: "Topic Not Found" };

  const title = `${topic.name} Research in Bangladesh — Papers & Trends`;
  const description = `Browse ${topic.totalPapers.toLocaleString("en-US")} indexed research papers on ${topic.name} in Bangladesh (${topic.papers2026.toLocaleString("en-US")} published in 2026), including annual trends and most-cited studies in BORR.`;
  return {
    title,
    description,
    alternates: { canonical: `/topics/${topic.slug}` },
    openGraph: {
      title: `${title} | BORR`,
      description,
      url: `/topics/${topic.slug}`,
      type: "article",
    },
  };
}

export default async function TopicDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const topic = getTopicBySlug(slug);
  if (!topic) notFound();

  const { asOf, topics } = getTopicsSnapshot();
  const siteUrl = getSiteUrl();
  const oaPct = topic.totalPapers
    ? ((topic.openAccessPapers / topic.totalPapers) * 100).toFixed(1)
    : "0.0";
  const maxYearCount = Math.max(...topic.yearly.map((y) => y.count), 1);
  const related = topics.filter((t) => t.slug !== topic.slug).slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${topic.name} Research in Bangladesh`,
    description: topic.summary,
    url: `${siteUrl}/topics/${topic.slug}`,
    dateModified: asOf,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: topic.topPapers.length,
      itemListElement: topic.topPapers.map((p, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: p.title,
        url: `${siteUrl}${paperHrefFromSnapshot(p)}`,
      })),
    },
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonForHtml(jsonLd) }}
      />

      <Link
        href="/topics"
        className="inline-flex items-center text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" /> All Bangladesh Research Topics
      </Link>

      <header className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-borr-green dark:text-green-400 bg-green-50 dark:bg-green-950 px-2.5 py-1 rounded-full">
          <Compass className="w-3.5 h-3.5" />
          {topic.category}
        </span>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-borr-navy dark:text-blue-200 leading-tight">
          {topic.name} Research in Bangladesh
        </h1>

        <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{topic.summary}</p>

        <div className="pt-2">
          <Link
            href={`/search?q=${encodeURIComponent(topic.searchQuery)}`}
            prefetch={false}
            className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-borr-blue hover:bg-blue-700 rounded-md transition-colors"
          >
            <Search className="w-4 h-4 mr-2" /> Search All {topic.totalPapers.toLocaleString("en-US")} Papers
          </Link>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Indexed Papers</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-gray-100 mt-1 tabular-nums">
            {topic.totalPapers.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Published in 2026</p>
          <p className="text-2xl font-extrabold text-borr-green dark:text-green-400 mt-1 tabular-nums">
            {topic.papers2026.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Open Access Share</p>
          <p className="text-2xl font-extrabold text-borr-blue dark:text-blue-400 mt-1 tabular-nums">
            {oaPct}%
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
          Publication Trend (2020–2026)
        </h2>
        <div className="space-y-2.5">
          {topic.yearly.map((y) => (
            <div key={y.year} className="grid grid-cols-12 items-center gap-3 text-sm">
              <span className="col-span-2 font-semibold text-gray-800 dark:text-gray-200">{y.year}</span>
              <div className="col-span-7 sm:col-span-8 h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-borr-green dark:bg-emerald-500 rounded-full"
                  style={{ width: `${Math.max(2, (y.count / maxYearCount) * 100)}%` }}
                />
              </div>
              <span className="col-span-3 sm:col-span-2 text-right tabular-nums text-gray-700 dark:text-gray-300 font-medium">
                {y.count.toLocaleString("en-US")}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Verified snapshot from BORR (updated {asOf}).
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Landmark &amp; Most-Cited Studies
        </h2>
        <div className="space-y-3">
          {topic.topPapers.map((p) => (
            <article
              key={p.id}
              className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm"
            >
              <h3 className="text-lg font-bold text-borr-navy dark:text-blue-300 hover:text-borr-blue">
                <Link href={paperHrefFromSnapshot(p)} prefetch={false}>
                  {p.title}
                </Link>
              </h3>
              {p.authors.length > 0 && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  {p.authors.join(", ")}
                </p>
              )}
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400 mt-2">
                {p.journal && <span>{p.journal}</span>}
                {p.year && <span>Year: {p.year}</span>}
                <span className="font-semibold text-gray-700 dark:text-gray-200">
                  Citations: {p.citations.toLocaleString("en-US")}
                </span>
                {p.accessType === "Open Access" && (
                  <span className="text-borr-green dark:text-green-400 font-medium">Open Access</span>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
          More Bangladesh Research Topics
        </h2>
        <div className="flex flex-wrap gap-2">
          {related.map((rel) => (
            <Link
              key={rel.slug}
              href={`/topics/${rel.slug}`}
              className="text-xs font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue px-3 py-1.5 rounded-full text-gray-700 dark:text-gray-200"
            >
              {rel.name} ({rel.totalPapers.toLocaleString("en-US")})
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
