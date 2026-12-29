import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Building2, Compass, ArrowRight, BookOpen } from "lucide-react";
import { getCorpusStats } from "@/lib/seo-snapshots";
import { escapeJsonForHtml } from "@/lib/metadata";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Bangladesh Research Output Statistics & Growth Report (1950–2026)",
  description:
    "Verified bibliometric statistics on 470,000+ research publications from and about Bangladesh (1950–2026), including 2026 output (57,161 papers), post-2020 growth, 5-year trends, Open Access rates, and publication types.",
  alternates: {
    canonical: "/stats",
  },
  openGraph: {
    title: "Bangladesh Research Output Statistics (1950–2026) | BORR",
    description:
      "Explore verified publication trends across 470,000+ Bangladeshi scholarly works, including 57,161 papers in 2026 (+106.1% growth since 2020).",
    url: "/stats",
    type: "article",
  },
};

export default function StatsPage() {
  const stats = getCorpusStats();
  const siteUrl = getSiteUrl();

  const row2020 = stats.post2020.find((r) => r.year === 2020);
  const row2025 = stats.post2020.find((r) => r.year === 2025);
  const row2026 = stats.post2020.find((r) => r.year === 2026);
  const post2020Total = stats.post2020
    .filter((r) => r.year >= 2021)
    .reduce((acc, r) => acc + r.total, 0);
  const post2020Share = ((post2020Total / stats.totalCorpus) * 100).toFixed(1);
  const growth2020To2026 =
    row2020 && row2026
      ? (((row2026.total - row2020.total) / row2020.total) * 100).toFixed(1)
      : "0.0";
  const yoy2026 =
    row2025 && row2026
      ? (((row2026.total - row2025.total) / row2025.total) * 100).toFixed(1)
      : "0.0";
  const oaShare2026 =
    row2026 && row2026.total > 0
      ? ((row2026.oa / row2026.total) * 100).toFixed(1)
      : "0.0";

  const maxFiveYr = Math.max(...stats.fiveYearBins.map((b) => b.adjusted), 1);
  const maxPost2020 = Math.max(...stats.post2020.map((r) => r.total), 1);
  const total2026Types = stats.types2026.reduce((s, r) => s + r.count, 0) || 1;

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Dataset",
        name: "Bangladesh Research Output Statistics (1950–2026)",
        description:
          "Aggregated annual and 5-year publication counts, Open Access rates, and document-type statistics for scholarly literature by Bangladeshi institutions or about Bangladesh, indexed in the Bangladesh Open Research Repository (BORR).",
        url: `${siteUrl}/stats`,
        license: "https://creativecommons.org/publicdomain/zero/1.0/",
        temporalCoverage: "1950/2026",
        spatialCoverage: {
          "@type": "Country",
          name: "Bangladesh",
        },
        dateModified: stats.asOf,
        creator: {
          "@type": "Organization",
          name: "Bangladesh Open Research Repository (BORR)",
          url: siteUrl,
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How many research papers were published from Bangladesh in 2026?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `As of ${stats.asOf}, BORR indexes ${(row2026?.total ?? 0).toLocaleString("en-US")} verified scholarly works published in 2026 by Bangladeshi institutions or concerning Bangladesh, representing ${yoy2026}% year-over-year growth over 2025.`,
            },
          },
          {
            "@type": "Question",
            name: "How fast has Bangladesh's research output grown since 2020?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `Annual indexed publications grew by ${growth2020To2026}% between 2020 (${(row2020?.total ?? 0).toLocaleString("en-US")}) and 2026 (${(row2026?.total ?? 0).toLocaleString("en-US")}). Over half (${post2020Share}%) of the entire ${stats.totalCorpus.toLocaleString("en-US")}-paper repository was published between 2021 and 2026.`,
            },
          },
          {
            "@type": "Question",
            name: "What share of Bangladesh research papers in 2026 are Open Access?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `${oaShare2026}% (${(row2026?.oa ?? 0).toLocaleString("en-US")} of ${(row2026?.total ?? 0).toLocaleString("en-US")}) of verified 2026 works in BORR are classified as Open Access.`,
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonForHtml(structuredData) }}
      />

      {/* Header */}
      <header className="space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-borr-green dark:text-green-400 bg-green-50 dark:bg-green-950 px-3 py-1 rounded-full">
          <BarChart3 className="w-3.5 h-3.5" />
          Verified Bibliometric Report · Updated {stats.asOf}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-borr-navy dark:text-blue-200 tracking-tight">
          Bangladesh Research Output Statistics (1950–2026)
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 max-w-3xl leading-relaxed">
          A transparent, open-data snapshot of{" "}
          <strong>{stats.totalCorpus.toLocaleString("en-US")}</strong> verified scholarly works
          authored by Bangladeshi institutions or investigating Bangladesh — spanning{" "}
          {stats.distinctYears} distinct publication years.
        </p>
      </header>

      {/* KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Key Statistics">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Total Verified Corpus
          </p>
          <p className="text-3xl font-extrabold text-gray-900 dark:text-gray-100 mt-1">
            {stats.totalCorpus.toLocaleString("en-US")}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            CC0 open metadata index
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            2026 Publications
          </p>
          <p className="text-3xl font-extrabold text-borr-green dark:text-green-400 mt-1">
            {(row2026?.total ?? 0).toLocaleString("en-US")}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            +{yoy2026}% YoY vs. 2025
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Published After 2020
          </p>
          <p className="text-3xl font-extrabold text-borr-blue dark:text-blue-400 mt-1">
            {post2020Total.toLocaleString("en-US")}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {post2020Share}% of all-time output (2021–2026)
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            2020 → 2026 Expansion
          </p>
          <p className="text-3xl font-extrabold text-gray-900 dark:text-gray-100 mt-1">
            +{growth2020To2026}%
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            {oaShare2026}% Open Access in 2026
          </p>
        </div>
      </section>

      {/* Post-2020 Annual Growth */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Annual Publication Growth (2020–2026)
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Annual verified output more than doubled between 2020 and 2026, accompanied by rising Open Access adoption.
          </p>
        </div>

        <div className="space-y-3" aria-label="2020 to 2026 publication bar chart">
          {stats.post2020.map((row, idx) => {
            const prev = idx > 0 ? stats.post2020[idx - 1].total : null;
            const yoy = prev ? (((row.total - prev) / prev) * 100).toFixed(1) : null;
            const widthPct = Math.max(4, (row.total / maxPost2020) * 100);
            const oaPct = ((row.oa / row.total) * 100).toFixed(1);
            return (
              <div key={row.year} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-gray-900 dark:text-gray-100">{row.year}</span>
                  <span className="text-gray-700 dark:text-gray-300 tabular-nums">
                    <strong>{row.total.toLocaleString("en-US")}</strong> papers
                    {yoy && (
                      <span className="ml-2 text-xs font-semibold text-borr-green dark:text-green-400">
                        (+{yoy}% YoY)
                      </span>
                    )}
                    <span className="ml-2 text-xs text-gray-500 dark:text-gray-400">
                      · {oaPct}% OA
                    </span>
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-borr-blue dark:bg-blue-500 rounded-full"
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto border border-gray-200 dark:border-gray-800 rounded-lg">
          <table className="w-full text-sm text-right tabular-nums">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-600 dark:text-gray-300">
              <tr>
                <th className="py-2.5 px-3 text-left">Year</th>
                <th className="py-2.5 px-3">Total</th>
                <th className="py-2.5 px-3">YoY Growth</th>
                <th className="py-2.5 px-3">Journal Articles</th>
                <th className="py-2.5 px-3">Open Access</th>
                <th className="py-2.5 px-3">With Abstract</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {stats.post2020.map((row, idx) => {
                const prev = idx > 0 ? stats.post2020[idx - 1].total : null;
                const yoy = prev ? `+${(((row.total - prev) / prev) * 100).toFixed(1)}%` : "Baseline";
                return (
                  <tr key={row.year} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="py-2.5 px-3 text-left font-semibold text-gray-900 dark:text-gray-100">
                      {row.year}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">{row.total.toLocaleString("en-US")}</td>
                    <td className="py-2.5 px-3 text-borr-green dark:text-green-400 font-medium">{yoy}</td>
                    <td className="py-2.5 px-3">
                      {row.articles.toLocaleString("en-US")} ({((row.articles / row.total) * 100).toFixed(1)}%)
                    </td>
                    <td className="py-2.5 px-3">
                      {row.oa.toLocaleString("en-US")} ({((row.oa / row.total) * 100).toFixed(1)}%)
                    </td>
                    <td className="py-2.5 px-3">
                      {row.abstract.toLocaleString("en-US")} ({((row.abstract / row.total) * 100).toFixed(1)}%)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5-Year Historical Increments */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Five-Year Research Output (1950–2026)
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Long-term acceleration of Bangladeshi scholarship across 5-year blocks. Note that 2025–2026 covers only 2 years so far and already exceeds the entire 2015–2019 block.
          </p>
        </div>

        <div className="space-y-2.5">
          {stats.fiveYearBins.map((bin) => {
            const w = Math.max(1.5, (bin.adjusted / maxFiveYr) * 100);
            return (
              <div key={bin.label} className="grid grid-cols-12 items-center gap-3 text-sm">
                <span className="col-span-3 sm:col-span-2 font-semibold text-gray-800 dark:text-gray-200">
                  {bin.label}
                </span>
                <div className="col-span-6 sm:col-span-7 h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      bin.partial ? "bg-amber-500" : "bg-borr-green dark:bg-emerald-500"
                    }`}
                    style={{ width: `${w}%` }}
                  />
                </div>
                <span className="col-span-3 text-right tabular-nums text-gray-700 dark:text-gray-300 font-medium">
                  {bin.adjusted.toLocaleString("en-US")}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          <strong>Methodology &amp; data-quality note:</strong> Pre-1950 records ({stats.pre1950.toLocaleString("en-US")})
          and future-dated upstream records ({stats.future2027Plus}) are included in the{" "}
          {stats.totalCorpus.toLocaleString("en-US")} corpus total. The 1970–1974 bar above excludes{" "}
          {stats.epoch1970Count.toLocaleString("en-US")} upstream Unix-epoch (<code>1970-01-01</code>)
          placeholder dates so historical growth remains accurate (raw 1970–1974 count is{" "}
          {(stats.fiveYearBins.find((b) => b.start === 1970)?.count ?? 0).toLocaleString("en-US")}).
        </p>
      </section>

      {/* 2026 Paper Types */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            2026 Publications by Type ({total2026Types.toLocaleString("en-US")})
          </h2>
          <div className="space-y-3">
            {stats.types2026.map((t) => {
              const pct = (t.count / total2026Types) * 100;
              return (
                <div key={t.type} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-gray-800 dark:text-gray-200">{t.type}</span>
                    <span className="tabular-nums text-gray-600 dark:text-gray-400">
                      {t.count.toLocaleString("en-US")} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-borr-blue dark:bg-blue-500 rounded-full"
                      style={{ width: `${Math.max(pct, 1)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            All-Time Corpus by Type ({stats.totalCorpus.toLocaleString("en-US")})
          </h2>
          <div className="space-y-3">
            {stats.typesAll.map((t) => {
              const pct = (t.count / stats.totalCorpus) * 100;
              return (
                <div key={t.type} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-gray-800 dark:text-gray-200">{t.type}</span>
                    <span className="tabular-nums text-gray-600 dark:text-gray-400">
                      {t.count.toLocaleString("en-US")} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-borr-green dark:bg-emerald-500 rounded-full"
                      style={{ width: `${Math.max(pct, 1)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Explore Hubs CTA */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/institutions"
          className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors flex flex-col justify-between"
        >
          <div>
            <Building2 className="w-6 h-6 text-borr-blue mb-3" />
            <h3 className="font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue">
              Explore Top Institutions
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Compare publication output and top cited papers across 45 Bangladeshi universities and research institutes.
            </p>
          </div>
          <span className="inline-flex items-center text-sm font-semibold text-borr-blue mt-4">
            Browse institutions <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        </Link>

        <Link
          href="/topics"
          className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors flex flex-col justify-between"
        >
          <div>
            <Compass className="w-6 h-6 text-borr-green dark:text-emerald-400 mb-3" />
            <h3 className="font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue">
              Explore Research Topics
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Discover curated hubs on AMR, Dengue, Climate Change, Rice Science, AI, Sundarbans, and more.
            </p>
          </div>
          <span className="inline-flex items-center text-sm font-semibold text-borr-blue mt-4">
            Browse 20 topics <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        </Link>

        <Link
          href="/search"
          prefetch={false}
          className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors flex flex-col justify-between"
        >
          <div>
            <BookOpen className="w-6 h-6 text-borr-navy dark:text-blue-300 mb-3" />
            <h3 className="font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue">
              Search All 470,000+ Papers
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Filter by keyword, publication year, Open Access status, or Bangladeshi affiliation.
            </p>
          </div>
          <span className="inline-flex items-center text-sm font-semibold text-borr-blue mt-4">
            Open full search <ArrowRight className="w-4 h-4 ml-1" />
          </span>
        </Link>
      </section>
    </div>
  );
}
