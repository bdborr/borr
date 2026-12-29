import type { Metadata } from "next";
import { isTursoDatabaseConfigured, searchLocalPapers, type LocalPaperRow } from "@/lib/turso-papers";
import { Search as SearchIcon, X } from "lucide-react";
import PaperCard from "@/components/PaperCard";
import PaperSearchForm from "@/components/PaperSearchForm";
import { TOP_FIELDS, PAPER_TYPES } from "@/lib/fields";

// Rendered per-request (reads searchParams), but NOT force-dynamic: that emitted
// `no-store` and defeated the CDN cache configured in vercel.json. Without it, the
// edge caches each search URL (s-maxage=600), so repeat/crawler hits to the same
// query are served from the CDN instead of re-scanning Turso.
export const revalidate = 600;

const SORTS = new Set(["relevance", "newest", "cited"]);
const TOP_FIELDS_SET = new Set<string>(TOP_FIELDS);

function cleanParam(value: string | undefined, maxLength: number): string {
  return (typeof value === "string" ? value : "").normalize("NFKC").trim().slice(0, maxLength);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; field?: string }>;
}): Promise<Metadata> {
  const resolved = await searchParams;
  const q = cleanParam(resolved.q, 100);
  const field = cleanParam(resolved.field, 60);

  const title = q
    ? `"${q}" — Search Results`
    : field
    ? `${field} — Research Papers`
    : "Search Research Papers";

  const description = q
    ? `Browse Bangladeshi research papers matching "${q}" in the Bangladesh Open Research Repository.`
    : field
    ? `Discover scholarly publications and research affiliated with ${field} in Bangladesh.`
    : "Search over 450,000 research papers by Bangladeshi authors, institutions, or about Bangladesh.";

  return {
    title,
    description,
    alternates: {
      canonical: "/search",
    },
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title: `${title} | BORR`,
      description,
      url: "/search",
      type: "website",
    },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    page?: string;
    field?: string;
    year?: string;
    yearFrom?: string;
    yearTo?: string;
    type?: string;
    access?: string;
    institution?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;
  const query = cleanParam(resolvedSearchParams.q, 120);
  const defaultSort = query ? "relevance" : "cited";
  const requestedSort = cleanParam(resolvedSearchParams.sort, 16);
  const sort = SORTS.has(requestedSort) ? requestedSort : defaultSort;
  const requestedPage = Math.max(parseInt(resolvedSearchParams.page || "1", 10) || 1, 1);
  const page = Math.min(requestedPage, 20);
  const requestedField = cleanParam(resolvedSearchParams.field, 80);
  const filterField = TOP_FIELDS_SET.has(requestedField) ? requestedField : "";
  const filterYearFrom = cleanParam(resolvedSearchParams.yearFrom, 10);
  const filterYearTo = cleanParam(resolvedSearchParams.yearTo, 10);
  const filterYear = filterYearFrom || filterYearTo ? "" : cleanParam(resolvedSearchParams.year, 10);
  const invalidYears = [filterYear, filterYearFrom, filterYearTo].some(y => y && (!/^\d{4}$/.test(y) || Number(y) < 1000 || Number(y) > 2100))
    || Boolean(filterYearFrom && filterYearTo && filterYearFrom > filterYearTo);
  const requestedType = cleanParam(resolvedSearchParams.type, 32);
  const filterType = PAPER_TYPES.includes(requestedType) ? requestedType : "";
  const requestedAccess = cleanParam(resolvedSearchParams.access, 24);
  const filterAccess = requestedAccess === "Open Access" ? requestedAccess : "";
  const filterInstitution = cleanParam(resolvedSearchParams.institution, 100);
  const limit = 15;  // reduced from 20 — faster page loads

  let papers: LocalPaperRow[] | null = [];
  let count: number | null = 0;
  let countMode: "exact" | "estimated" | "lower-bound" = "exact";
  let hasNextPage = false;
  let error: { message: string } | null = null;
  const hasAnyFilter = Boolean(filterField || filterYear || filterYearFrom || filterYearTo || filterType || filterAccess || filterInstitution);
  const searchEnabled = process.env.BORR_SEARCH_ENABLED === "1";
  const queryIsValid = query.length >= 2;
  const queryIsTooShort = query.length > 0 && !queryIsValid;
  // json_each(fields) and %LIKE% affiliation filters are not indexable. They are
  // allowed only after FTS has reduced the candidate set to a hard maximum.
  const filterNeedsTextQuery = Boolean(filterField || filterInstitution) && !queryIsValid;
  const hasSafeStandaloneFilter = Boolean(filterYear || filterYearFrom || filterYearTo || filterType || filterAccess);
  const hasSearchIntent = queryIsValid || hasSafeStandaloneFilter;
  // A naked /search page is UI-only. It must never browse/query Turso merely
  // because Next.js, a browser, or a crawler requested the route.
  const canQueryDatabase = searchEnabled && !invalidYears && hasSearchIntent && !queryIsTooShort && !filterNeedsTextQuery;

  if (isTursoDatabaseConfigured && canQueryDatabase) {
    try {
      const result = await searchLocalPapers({
        query,
        sort,
        page,
        field: filterField,
        year: filterYear,
        yearFrom: filterYearFrom,
        yearTo: filterYearTo,
        type: filterType,
        access: filterAccess,
        institution: filterInstitution,
        limit,
      });
      papers = result.papers;
      count = result.count;
      countMode = result.countMode;
      hasNextPage = result.hasNextPage;
    } catch (err) {
      error = { message: err instanceof Error ? err.message : "Turso database query failed" };
    }
  } else if (!isTursoDatabaseConfigured) {
    error = { message: "No database is configured. Add TURSO_DATABASE_URL to connect to the database." };
  }

  function buildQs(overrides: Record<string, string>) {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (sort !== defaultSort) params.set("sort", sort);
    if (filterField) params.set("field", filterField);
    if (filterYear) params.set("year", filterYear);
    if (filterYearFrom) params.set("yearFrom", filterYearFrom);
    if (filterYearTo) params.set("yearTo", filterYearTo);
    if (filterType) params.set("type", filterType);
    if (filterAccess) params.set("access", filterAccess);
    if (filterInstitution) params.set("institution", filterInstitution);
    for (const [k, v] of Object.entries(overrides)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    return params.toString();
  }

  function buildUrl(overrides: Record<string, string>) {
    return `/search?${buildQs(overrides)}`;
  }

  const currentQs = buildQs({});

  const activeFilters: { label: string; clear: Record<string, string> }[] = [];
  if (filterField) activeFilters.push({ label: `Field: ${filterField}`, clear: { field: "", page: "1" } });
  if (filterInstitution) activeFilters.push({ label: `Affiliation: ${filterInstitution}`, clear: { institution: "", page: "1" } });
  if (filterYearFrom || filterYearTo) activeFilters.push({ label: `Year: ${filterYearFrom || "…"}–${filterYearTo || "…"}`, clear: { yearFrom: "", yearTo: "", page: "1" } });
  if (filterYear && !filterYearFrom && !filterYearTo) activeFilters.push({ label: `Year: ${filterYear}`, clear: { year: "", page: "1" } });
  if (filterType) activeFilters.push({ label: `Type: ${filterType}`, clear: { type: "", page: "1" } });
  if (filterAccess) activeFilters.push({ label: filterAccess, clear: { access: "", page: "1" } });

  function formatResultCount(n: number | null): string {
    const value = (n ?? 0).toLocaleString();
    if (countMode === "estimated") return `~${value}`;
    if (countMode === "lower-bound") return `${value}+`;
    return value;
  }

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / limit));
  const totalPagesLabel = countMode === "exact" ? totalPages.toLocaleString() : countMode === "estimated" ? `~${totalPages.toLocaleString()}` : `${totalPages.toLocaleString()}+`;
  const hasPrevPage = page > 1;

  const searched = canQueryDatabase && !error;
  const exactYear = !filterYearFrom && !filterYearTo ? filterYear : "";
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
      <PaperSearchForm key={currentQs} initial={{
        q: query, field: filterField, institution: filterInstitution, type: filterType,
        yearFrom: filterYearFrom || exactYear, yearTo: filterYearTo || exactYear,
        access: filterAccess, sort: requestedSort === "newest" || requestedSort === "cited" ? requestedSort : "",
      }} />
      <section>
        {searched ? <div className="mb-4 flex flex-wrap gap-2 justify-between items-end border-b border-gray-200 dark:border-gray-800 pb-4">
          <h1 className="text-2xl font-bold break-words min-w-0">{query ? <>Results for &ldquo;{query}&rdquo;</> : "Filtered papers"}</h1>
          <span className="text-gray-600 dark:text-gray-300 text-sm">{countMode === "lower-bound" ? `Showing ${papers?.length ?? 0} on this page` : `${formatResultCount(count)} ${count === 1 ? "result" : "results"}`}</span>
        </div> : <h1 className="sr-only">Search papers</h1>}
        {searched && query && <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">Filters and sorting apply to up to 128 keyword matches. Use more specific keywords to narrow the search.</p>}

        {activeFilters.length > 0 && (
          <div className="mb-6 flex flex-wrap gap-2">
            {activeFilters.map((filter) => (
              <a
                key={filter.label}
                href={buildUrl(filter.clear)}
                className="inline-flex items-center gap-1.5 text-xs font-medium bg-blue-50 dark:bg-blue-950 text-borr-navy dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-900 px-3 py-1.5 rounded-full transition-colors"
                title={`Remove filter: ${filter.label}`}
              >
                {filter.label}
                <X className="w-3 h-3" />
              </a>
            ))}
            <a className="text-sm underline self-center" href={buildUrl({ field: "", institution: "", year: "", yearFrom: "", yearTo: "", type: "", access: "", page: "" })}>Clear all filters</a>
          </div>
        )}

        {error ? (
          <div className="bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 p-4 rounded-md border border-red-200 dark:border-red-900"><p>Error loading results: {error.message}</p></div>
        ) : !searchEnabled ? (
          <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"><SearchIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" /><h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-1">Search temporarily protected</h3><p className="text-gray-500 dark:text-gray-400">BORR public search is paused while database-read quota recovers. This prevents crawler traffic from consuming more Turso reads. Set BORR_SEARCH_ENABLED=1 in production when you are ready to re-enable it.</p>{(query || hasAnyFilter) && <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">No database query was run for this request.</p>}</div>
        ) : invalidYears ? (
          <p role="alert">Enter a valid year range from 1000 to 2100, with the start year first.</p>
        ) : queryIsTooShort ? (
          <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"><SearchIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" /><h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-1">Enter at least 2 characters</h3><p className="text-gray-500 dark:text-gray-400">No database query was run.</p></div>
        ) : filterNeedsTextQuery ? (
          <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"><SearchIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" /><h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-1">Add a search keyword</h3><p className="text-gray-500 dark:text-gray-400">Enter at least two characters to use field or author affiliation.</p></div>
        ) : !hasSearchIntent ? null : !papers || papers.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800"><SearchIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" /><h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-1">No matches in this search</h3><p className="text-gray-500 dark:text-gray-400">Try adjusting your search terms or filters.</p></div>
        ) : (
          <div className="space-y-4">
            {papers.map((paper) => (
              <PaperCard key={paper.id} paper={paper} query={query} backQs={currentQs} />
            ))}

            <nav className="mt-8 flex justify-between items-center py-4" aria-label="Pagination">
              <a
                href={hasPrevPage ? buildUrl({ page: String(page - 1) }) : undefined}
                aria-disabled={!hasPrevPage}
                className={`px-4 py-2 border rounded-md text-sm font-medium transition-colors ${hasPrevPage ? "text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800" : "text-gray-400 dark:text-gray-600 border-gray-200 dark:border-gray-800 opacity-50 pointer-events-none"}`}
              >
                Previous
              </a>
              <span className="text-sm text-gray-600 dark:text-gray-400">Page {page.toLocaleString()} {countMode !== "lower-bound" && `of ${totalPagesLabel}`}</span>
              <a
                href={hasNextPage ? buildUrl({ page: String(page + 1) }) : undefined}
                aria-disabled={!hasNextPage}
                className={`px-4 py-2 border rounded-md text-sm font-medium transition-colors ${hasNextPage ? "text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800" : "text-gray-400 dark:text-gray-600 border-gray-200 dark:border-gray-800 opacity-50 pointer-events-none"}`}
              >
                Next
              </a>
            </nav>
          </div>
        )}
      </section>
    </div>
  );
}