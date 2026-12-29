import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, MapPin, Search } from "lucide-react";
import {
  getInstitutionBySlug,
  getInstitutionsSnapshot,
  paperHrefFromSnapshot,
} from "@/lib/seo-snapshots";
import { escapeJsonForHtml } from "@/lib/metadata";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getInstitutionsSnapshot().institutions.map((inst) => ({ slug: inst.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const inst = getInstitutionBySlug(slug);
  if (!inst) {
    return { title: "Institution Not Found" };
  }
  const title = `${inst.name} (${inst.shortName}) Research Papers & Publications`;
  const description = `Explore ${inst.totalPapers.toLocaleString("en-US")} verified research papers from ${inst.name} (${inst.shortName}, ${inst.city}, Bangladesh), including ${inst.papers2026.toLocaleString("en-US")} publications in 2026 and top cited works in BORR.`;
  return {
    title,
    description,
    alternates: { canonical: `/institutions/${inst.slug}` },
    openGraph: {
      title: `${title} | BORR`,
      description,
      url: `/institutions/${inst.slug}`,
      type: "article",
    },
  };
}

export default async function InstitutionDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const inst = getInstitutionBySlug(slug);
  if (!inst) notFound();

  const { asOf, institutions } = getInstitutionsSnapshot();
  const siteUrl = getSiteUrl();
  const oaPct = inst.totalPapers
    ? ((inst.openAccessPapers / inst.totalPapers) * 100).toFixed(1)
    : "0.0";
  const maxYearCount = Math.max(...inst.yearly.map((y) => y.count), 1);
  const peers = institutions.filter((x) => x.slug !== inst.slug).slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": inst.category.includes("University")
          ? "CollegeOrUniversity"
          : "ResearchOrganization",
        name: inst.name,
        alternateName: inst.shortName,
        url: inst.website,
        address: {
          "@type": "PostalAddress",
          addressLocality: inst.city,
          addressCountry: "BD",
        },
      },
      {
        "@type": "CollectionPage",
        name: `${inst.name} Research Publications in BORR`,
        url: `${siteUrl}/institutions/${inst.slug}`,
        dateModified: asOf,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: inst.topPapers.length,
          itemListElement: inst.topPapers.map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: p.title,
            url: `${siteUrl}${paperHrefFromSnapshot(p)}`,
          })),
        },
      },
    ],
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: escapeJsonForHtml(jsonLd) }}
      />

      <Link
        href="/institutions"
        className="inline-flex items-center text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" /> All Bangladeshi Institutions
      </Link>

      <header className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="bg-blue-50 dark:bg-blue-950 text-borr-blue dark:text-blue-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            {inst.category}
          </span>
          <span className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {inst.city}, Bangladesh
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-borr-navy dark:text-blue-200 leading-tight">
          {inst.name}{" "}
          <span className="text-gray-500 dark:text-gray-400 font-bold">({inst.shortName})</span>
        </h1>

        <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
          BORR currently indexes{" "}
          <strong>{inst.totalPapers.toLocaleString("en-US")}</strong> verified scholarly works
          affiliated with {inst.name}, including{" "}
          <strong>{inst.papers2026.toLocaleString("en-US")}</strong> publications in 2026 and{" "}
          <strong>{oaPct}%</strong> Open Access coverage (snapshot updated {asOf}).
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href={`/search?q=${encodeURIComponent(inst.shortName.split(" / ")[0])}&institution=${encodeURIComponent(inst.name.split(" (")[0])}`}
            prefetch={false}
            className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-borr-blue hover:bg-blue-700 rounded-md transition-colors"
          >
            <Search className="w-4 h-4 mr-2" /> Search {inst.shortName} Papers
          </Link>
          {inst.website && (
            <a
              href={inst.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md transition-colors"
            >
              Official Website <ExternalLink className="w-4 h-4 ml-1.5" />
            </a>
          )}
        </div>
      </header>

      {/* Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Indexed Papers</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-gray-100 mt-1 tabular-nums">
            {inst.totalPapers.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">2026 Output</p>
          <p className="text-2xl font-extrabold text-borr-green dark:text-green-400 mt-1 tabular-nums">
            {inst.papers2026.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Open Access</p>
          <p className="text-2xl font-extrabold text-borr-blue dark:text-blue-400 mt-1 tabular-nums">
            {oaPct}%
          </p>
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4 shadow-sm">
          <p className="text-xs uppercase font-semibold text-gray-500 dark:text-gray-400">Total Citations</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-gray-100 mt-1 tabular-nums">
            {inst.totalCitations.toLocaleString("en-US")}
          </p>
        </div>
      </section>

      {/* Annual Trend 2020-2026 */}
      <section className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
          Annual Publication Trend (2020–2026)
        </h2>
        <div className="space-y-2.5">
          {inst.yearly.map((y) => (
            <div key={y.year} className="grid grid-cols-12 items-center gap-3 text-sm">
              <span className="col-span-2 font-semibold text-gray-800 dark:text-gray-200">{y.year}</span>
              <div className="col-span-7 sm:col-span-8 h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-borr-blue dark:bg-blue-500 rounded-full"
                  style={{ width: `${Math.max(2, (y.count / maxYearCount) * 100)}%` }}
                />
              </div>
              <span className="col-span-3 sm:col-span-2 text-right tabular-nums text-gray-700 dark:text-gray-300 font-medium">
                {y.count.toLocaleString("en-US")}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Top Cited Papers */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          Most-Cited Publications from {inst.shortName}
        </h2>
        <div className="space-y-3">
          {inst.topPapers.map((p) => (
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

      {/* Peer Institutions */}
      <section className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-3">
        <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
          Other Leading Bangladeshi Institutions
        </h2>
        <div className="flex flex-wrap gap-2">
          {peers.map((peer) => (
            <Link
              key={peer.slug}
              href={`/institutions/${peer.slug}`}
              className="text-xs font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue px-3 py-1.5 rounded-full text-gray-700 dark:text-gray-200"
            >
              {peer.name} ({peer.totalPapers.toLocaleString("en-US")})
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
