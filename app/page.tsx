import type { Metadata } from "next";
import Link from "next/link";
import HomeSearch from "@/components/HomeSearch";
import { getLocalPaperCount, isTursoDatabaseConfigured } from "@/lib/turso-papers";

export const metadata: Metadata = {
  title: "BORR — Bangladesh Open Research Repository",
  description:
    "The largest open-source repository of over 470,000 research papers by Bangladeshi authors, institutions, and about Bangladesh. Explore 2026 statistics, university publications, and research topics.",
  alternates: {
    canonical: "/",
  },
};

// The monthly harvest updates paper_stats through database triggers. Refresh the
// homepage hourly so the displayed corpus size follows the database automatically.
export const revalidate = 3600;

export default async function Home() {
  let paperCount = 0;
  if (isTursoDatabaseConfigured) {
    try {
      paperCount = await getLocalPaperCount();
    } catch {
      // DB unreachable; omit the count rather than failing the page.
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <HomeSearch>
        Search {paperCount > 0 && (
          <span title="Updated automatically after each database harvest">{paperCount.toLocaleString("en-US")} </span>
        )}papers by Bangladeshi authors and institutions, or about Bangladesh.
      </HomeSearch>

      {!isTursoDatabaseConfigured && (
        <div className="mx-auto mt-4 max-w-2xl rounded-lg bg-yellow-50 p-4 text-sm text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-200">
          No database is configured in this local environment. Add TURSO_DATABASE_URL to connect to the database.
        </div>
      )}

      <section className="py-10 md:py-20 bg-gray-50 dark:bg-gray-950 flex-1">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-6">Our Mission</h2>
          <p className="text-lg text-gray-600 dark:text-gray-400 leading-relaxed mb-8">
            BORR exists to make all research from Bangladesh and about Bangladesh discoverable, accessible, and free for anyone in the world to find. We aggregate all research metadata from global publishers into a single, searchable, open platform maintained by and for the people of Bangladesh.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/about" className="inline-flex items-center justify-center px-6 py-3 border border-gray-300 dark:border-gray-700 shadow-sm text-base font-medium rounded-md text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
              Read Our Vision
            </Link>
            <Link href="/submit" className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-borr-navy dark:text-blue-200 bg-blue-100 dark:bg-blue-950 hover:bg-blue-200 dark:hover:bg-blue-900 transition-colors">
              Submit a Paper
            </Link>
          </div>

          <div className="mt-14 pt-10 border-t border-gray-200 dark:border-gray-800 grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
            <Link href="/stats" className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors">
              <p className="text-xs font-semibold uppercase tracking-wider text-borr-green dark:text-green-400">2026 Report</p>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue mt-1">Bangladesh Research Statistics</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1.5">
                Explore 5-year trends (1950–2026), 57,000+ papers published in 2026, and Open Access growth.
              </p>
            </Link>
            <Link href="/institutions" className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors">
              <p className="text-xs font-semibold uppercase tracking-wider text-borr-blue dark:text-blue-400">45 Institutions</p>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue mt-1">Universities &amp; Institutes</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1.5">
                Browse output and top cited works from DU, BUET, BAU, RU, JU, icddr,b, NSU, BRACU, SAU, and more.
              </p>
            </Link>
            <Link href="/topics" className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 hover:border-borr-blue rounded-xl p-5 shadow-sm transition-colors">
              <p className="text-xs font-semibold uppercase tracking-wider text-borr-navy dark:text-blue-300">20 Subject Hubs</p>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 group-hover:text-borr-blue mt-1">Research Topics</h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1.5">
                Explore curated hubs on AMR, Dengue, Climate Change, Rice Science, AI, Bangla NLP, and RMG.
              </p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}