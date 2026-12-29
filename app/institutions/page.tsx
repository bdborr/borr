import type { Metadata } from "next";
import Link from "next/link";
import { Building2, MapPin, ArrowRight } from "lucide-react";
import { getInstitutionsSnapshot } from "@/lib/seo-snapshots";
import { escapeJsonForHtml } from "@/lib/metadata";
import { getSiteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Bangladeshi Universities & Research Institutes — Publications Directory",
  description:
    "Explore research publications, 2026 output, Open Access rates, and top cited papers across leading Bangladeshi universities and research institutes including DU, BUET, BAU, RU, JU, icddr,b, NSU, BRACU, and SUST.",
  alternates: {
    canonical: "/institutions",
  },
  openGraph: {
    title: "Bangladeshi Universities & Research Institutes | BORR",
    description:
      "Compare indexed scholarly publications and top cited research papers across top universities and research institutes in Bangladesh.",
    url: "/institutions",
    type: "website",
  },
};

export default function InstitutionsIndexPage() {
  const { asOf, institutions } = getInstitutionsSnapshot();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Bangladeshi Universities and Research Institutes in BORR",
    description:
      "Directory of leading universities and research organizations in Bangladesh ranked by indexed research publications in BORR.",
    url: `${siteUrl}/institutions`,
    dateModified: asOf,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: institutions.length,
      itemListElement: institutions.map((inst, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: inst.name,
        url: `${siteUrl}/institutions/${inst.slug}`,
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
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-borr-blue dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-3 py-1 rounded-full">
          <Building2 className="w-3.5 h-3.5" />
          Institutional Research Directory · Updated {asOf}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-borr-navy dark:text-blue-200 tracking-tight">
          Bangladeshi Universities &amp; Research Institutes
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-300 max-w-3xl">
          Browse verified scholarly output, 2020–2026 publication trends, Open Access shares, and
          highly cited papers across <strong>{institutions.length}</strong> leading Bangladeshi universities
          and national research institutes.
        </p>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {institutions.map((inst, idx) => {
          const oaPct = inst.totalPapers
            ? ((inst.openAccessPapers / inst.totalPapers) * 100).toFixed(0)
            : "0";
          return (
            <Link
              key={inst.slug}
              href={`/institutions/${inst.slug}`}
              className="group bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 hover:border-borr-blue p-5 shadow-sm transition-colors flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                    <span className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 px-2 py-0.5 rounded">
                      #{idx + 1}
                    </span>
                    <span>{inst.category}</span>
                  </div>
                  <span className="inline-flex items-center text-xs text-gray-500 dark:text-gray-400">
                    <MapPin className="w-3 h-3 mr-1" />
                    {inst.city}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue mt-2 leading-snug">
                  {inst.name}
                </h2>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs sm:text-sm">
                <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums text-gray-600 dark:text-gray-400">
                  <span>
                    <strong className="text-gray-900 dark:text-gray-100">
                      {inst.totalPapers.toLocaleString("en-US")}
                    </strong>{" "}
                    papers
                  </span>
                  <span>
                    <strong className="text-borr-green dark:text-green-400">
                      {inst.papers2026.toLocaleString("en-US")}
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
