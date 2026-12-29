import type { Metadata } from "next";
import Link from "next/link";
import { Compass, ArrowRight } from "lucide-react";
import { getTopicsSnapshot } from "@/lib/seo-snapshots";
import { escapeJsonForHtml } from "@/lib/metadata";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Bangladesh Research Topics & Subject Hubs",
  description:
    "Explore curated Bangladesh research topic hubs including Antimicrobial Resistance (AMR), Dengue, Climate Change, Maternal Health, Agriculture & Rice, Arsenic, Sundarbans, Machine Learning, Bangla NLP, and RMG.",
  alternates: {
    canonical: "/topics",
  },
  openGraph: {
    title: "Bangladesh Research Topics & Subject Hubs | BORR",
    description:
      "Curated subject hubs covering 20 major areas of scientific and scholarly research in Bangladesh.",
    url: "/topics",
    type: "website",
  },
};

export default function TopicsIndexPage() {
  const { asOf, topics } = getTopicsSnapshot();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Bangladesh Research Topic Hubs in BORR",
    url: `${siteUrl}/topics`,
    dateModified: asOf,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: topics.length,
      itemListElement: topics.map((t, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: `${t.name} Research in Bangladesh`,
        url: `${siteUrl}/topics/${t.slug}`,
      })),
    },
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonForHtml(jsonLd) }}
      />

      <header className="space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-borr-green dark:text-green-400 bg-green-50 dark:bg-green-950 px-3 py-1 rounded-full">
          <Compass className="w-3.5 h-3.5" />
          Curated Subject Hubs · Updated {asOf}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-borr-navy dark:text-blue-200 tracking-tight">
          Bangladesh Research Topics
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 max-w-3xl">
          Discover publication volume, recent growth trends, and landmark studies across{" "}
          <strong>{topics.length}</strong> major research themes in Bangladesh.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {topics.map((t) => {
          const oaPct = t.totalPapers
            ? ((t.openAccessPapers / t.totalPapers) * 100).toFixed(0)
            : "0";
          return (
            <Link
              key={t.slug}
              href={`/topics/${t.slug}`}
              className="group bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 hover:border-borr-blue p-5 shadow-sm transition-colors flex flex-col justify-between"
            >
              <div>
                <span className="text-xs font-semibold text-borr-blue dark:text-blue-300">
                  {t.category}
                </span>
                <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue mt-1">
                  {t.name}
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-2">
                  {t.summary}
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs sm:text-sm">
                <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums text-gray-600 dark:text-gray-400">
                  <span>
                    <strong className="text-gray-900 dark:text-gray-100">
                      {t.totalPapers.toLocaleString("en-US")}
                    </strong>{" "}
                    papers
                  </span>
                  <span>
                    <strong className="text-borr-green dark:text-green-400">
                      {t.papers2026.toLocaleString("en-US")}
                    </strong>{" "}
                    in 2026
                  </span>
                  <span>{oaPct}% OA</span>
                </div>
                <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-borr-blue shrink-0" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
