#!/usr/bin/env python3
"""
BORR Incremental Harvester (OpenAlex → Turso)
=============================================
Fetches newly published Bangladesh-related papers from OpenAlex within a strict
publication-date window (checkpoint date through today), deduplicates against
Turso across both OpenAlex ID formats and DOIs, and inserts only net-new rows.

Key design:
- Two OpenAlex filters matching BORR's original corpus definition:
  1) Bangladesh institutional affiliation (`authorships.institutions.country_code:BD`)
  2) "Bangladesh" in title or abstract (`title_and_abstract.search:Bangladesh`)
- Strict quality & date bounds: `is_retracted:false`, `from_publication_date`,
  and `to_publication_date` (defaults to today) so future-dated or retracted
  works are excluded.
- Index-backed pre-insert deduplication against `borr-v2` on BOTH:
  - normalized short OpenAlex ID (`replace(openalex_id, 'https://openalex.org/', '')`)
    so legacy full-URL rows (`https://openalex.org/W...`) and short rows (`W...`)
    never duplicate each other
  - normalized lowercase DOI (`lower(doi)`)
- Cursor pagination (`per_page=200`) with `select=` projection for speed and
  low OpenAlex credit cost; supports optional `OPENALEX_API_KEY`.
- Checkpoint file (`~/.hermes/data/borr_last_harvest.txt`) advances only after
  all batches succeed.

Usage:
    .venv/bin/python scripts/harvest_incremental.py
    .venv/bin/python scripts/harvest_incremental.py --dry-run
    .venv/bin/python scripts/harvest_incremental.py --since 2026-10-25 --until 2026-12-29
    .venv/bin/python scripts/harvest_incremental.py --max-pages 5 --dry-run

Authentication:
    Log in once with `~/.turso/turso auth login`. The scheduled job uses the
    Turso CLI credential store; it does not read Vercel's encrypted secrets.
"""

from __future__ import annotations

import argparse
import json
import os
import shlex
import subprocess
import sys
import tempfile
import time
import uuid
from datetime import date, datetime, timedelta
from pathlib import Path

import requests

# ─── Configuration ────────────────────────────────────────────────────────

OPENALEX_API = "https://api.openalex.org/works"
PER_PAGE = 200
SLEEP_BETWEEN_FILTER = 0.25
SLEEP_BETWEEN_SEARCH_ANON = 2.0
MAX_RETRIES = 12
REQUEST_TIMEOUT = 45
USER_AGENT = "BORR-Harvester/1.1 (mailto:bdborr@gmail.com)"

SELECT_FIELDS = ",".join([
    "id",
    "doi",
    "title",
    "publication_year",
    "publication_date",
    "type",
    "open_access",
    "cited_by_count",
    "authorships",
    "primary_location",
    "concepts",
    "abstract_inverted_index",
])

# Checkpoint file
CHECKPOINT_DIR = Path.home() / ".hermes" / "data"
CHECKPOINT_FILE = CHECKPOINT_DIR / "borr_last_harvest.txt"

# Turso CLI
TURSO_CLI = Path.home() / ".turso" / "turso"

# Batch sizing
DEDUP_BATCH_SIZE = 400
INSERT_BATCH_SIZE = 200

# ─── Filters ────────────────────────────────────────────────────────────

FILTER_INSTITUTION = "authorships.institutions.country_code:BD"
FILTER_BANGLADESH = "title_and_abstract.search:Bangladesh"

# ─── Type mapping ────────────────────────────────────────────────────────

TYPE_MAP = {
    "article": "Journal Article",
    "review": "Review",
    "proceedings-article": "Conference",
    "posted-content": "Preprint",
    "preprint": "Preprint",
    "dissertation": "Thesis",
    "book-chapter": "Book Chapter",
}


# ─── Helpers ─────────────────────────────────────────────────────────────

def log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def load_checkpoint() -> date:
    """Load the last harvest date from checkpoint file."""
    if CHECKPOINT_FILE.exists():
        text = CHECKPOINT_FILE.read_text().strip()
        try:
            return date.fromisoformat(text)
        except ValueError:
            log(f"WARNING: Invalid checkpoint date '{text}', using 30 days ago")
    return date.today() - timedelta(days=30)


def save_checkpoint(d: date) -> None:
    """Save the harvest date checkpoint."""
    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    CHECKPOINT_FILE.write_text(d.isoformat())


def reconstruct_abstract(inverted_index: dict | None) -> str | None:
    """Reconstruct abstract from OpenAlex inverted index."""
    if not inverted_index:
        return None
    positions = []
    for word, pos_list in inverted_index.items():
        for p in pos_list:
            positions.append((p, word))
    positions.sort()
    result = " ".join(w for _, w in positions).strip()
    return result if result else None


def clean_doi(raw: str | None) -> str | None:
    """Normalize DOI string."""
    if not raw:
        return None
    val = raw.strip().lower()
    for prefix in ("https://doi.org/", "http://doi.org/", "doi:"):
        if val.startswith(prefix):
            val = val[len(prefix):].strip()
    return val or None


def normalize_short_openalex_id(raw: str | None) -> str | None:
    """Normalize an OpenAlex work ID to short form (e.g. 'W123456789')."""
    if not raw:
        return None
    val = raw.strip().replace("https://openalex.org/", "").replace("http://openalex.org/", "")
    return val or None


def generate_uuid(seed: str) -> str:
    """Generate deterministic UUID v5 from seed string."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, seed))


def sql_value(val) -> str:
    """Convert a Python value to a safe SQL literal."""
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "1" if val else "0"
    if isinstance(val, int):
        return str(val)
    cleaned = str(val).replace("\x00", "").replace("'", "''")
    return "'" + cleaned + "'"


# ─── OpenAlex API Fetch ────────────────────────────────────────────────

def load_openalex_api_key() -> str:
    """Load OPENALEX_API_KEY from environment or local .env.local/.env if present."""
    env_val = (os.environ.get("OPENALEX_API_KEY") or "").strip()
    if env_val:
        return env_val
    repo_root = Path(__file__).resolve().parent.parent
    for name in (".env.local", ".env"):
        p = repo_root / name
        if not p.exists():
            continue
        for raw_line in p.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#"):
                continue
            if line.startswith("export "):
                line = line[len("export "):].strip()
            if line.startswith("OPENALEX_API_KEY="):
                val = line.split("=", 1)[1].strip().strip("\"'")
                if val:
                    return val
    return ""


def fetch_papers(
    filter_str: str,
    since: date,
    until: date,
    max_pages: int | None = None,
    is_search: bool = False,
) -> list[dict]:
    """
    Fetch non-retracted papers from OpenAlex matching `filter_str`, published
    between `since` and `until` (inclusive).
    Uses cursor pagination when OPENALEX_API_KEY is configured, and page-based
    pagination (splitting long date ranges automatically if > 9,800 results)
    when running anonymously because OpenAlex requires an API key past page 1
    for `cursor=`.
    """
    papers: list[dict] = []
    page = 1
    filter_with_date = (
        f"{filter_str},is_retracted:false,"
        f"from_publication_date:{since.isoformat()},"
        f"to_publication_date:{until.isoformat()}"
    )

    api_key = load_openalex_api_key()
    headers = {"User-Agent": USER_AGENT}
    use_cursor = bool(api_key)
    cursor = "*" if use_cursor else None
    sleep_delay = SLEEP_BETWEEN_SEARCH_ANON if (is_search and not api_key) else SLEEP_BETWEEN_FILTER
    retries = 0

    while True:
        if max_pages and page > max_pages:
            log(f"  Reached max_pages={max_pages}, stopping")
            break

        params: dict[str, str | int] = {
            "filter": filter_with_date,
            "per_page": PER_PAGE,
            "select": SELECT_FIELDS,
        }
        if use_cursor and cursor:
            params["cursor"] = cursor
            params["api_key"] = api_key
        else:
            params["page"] = page

        try:
            resp = requests.get(
                OPENALEX_API,
                params=params,
                headers=headers,
                timeout=REQUEST_TIMEOUT,
            )

            if resp.status_code == 429:
                retries += 1
                if retries > MAX_RETRIES:
                    raise RuntimeError(
                        f"OpenAlex fetch aborted on page {page} after {MAX_RETRIES} rate-limit retries (HTTP 429): {resp.text[:300]}"
                    )
                retry_after_raw = resp.headers.get("Retry-After")
                wait = int(retry_after_raw) + 2 if (retry_after_raw and retry_after_raw.isdigit()) else min(15 * retries, 90)
                log(f"  Rate limited (HTTP 429), retry {retries}/{MAX_RETRIES} after waiting {wait}s...")
                time.sleep(wait)
                continue

            if resp.status_code in (500, 502, 503, 504, 524):
                retries += 1
                if retries > MAX_RETRIES:
                    raise RuntimeError(
                        f"OpenAlex fetch aborted on page {page} after {MAX_RETRIES} retries with HTTP {resp.status_code}: {resp.text[:300]}"
                    )
                wait = min(15 * retries, 60)
                log(f"  Transient server error (HTTP {resp.status_code}), retry {retries}/{MAX_RETRIES} in {wait}s...")
                time.sleep(wait)
                continue

            if resp.status_code != 200:
                log(f"  ERROR: HTTP {resp.status_code}")
                log(f"  {resp.text[:300]}")
                raise RuntimeError(f"OpenAlex fetch aborted on page {page} with HTTP {resp.status_code}")

            data = resp.json()
        except (requests.RequestException, ValueError) as e:
            retries += 1
            if retries > MAX_RETRIES:
                raise RuntimeError(f"OpenAlex fetch failed after {MAX_RETRIES} retries: {e}") from e
            wait = min(10 * retries, 60)
            log(f"  RETRY {retries}/{MAX_RETRIES} on network/JSON error in {wait}s: {e}")
            time.sleep(wait)
            continue

        retries = 0
        meta = data.get("meta") or {}
        total_available = meta.get("count", 0)

        # Anonymous page-based pagination caps at 10,000 results per query.
        # Split the date range in half automatically if a window exceeds 9,800.
        if not use_cursor and page == 1 and total_available > 9800 and since < until and not max_pages:
            mid = since + timedelta(days=(until - since).days // 2)
            log(f"  Window [{since}..{until}] has {total_available:,} works (>9,800 anonymous page cap); splitting at {mid}")
            left = fetch_papers(filter_str, since, mid, max_pages=None, is_search=is_search)
            right = fetch_papers(filter_str, mid + timedelta(days=1), until, max_pages=None, is_search=is_search)
            return left + right

        results = data.get("results", [])

        if not results:
            log("  No more results")
            break

        papers.extend(results)

        remaining_credits = resp.headers.get("X-RateLimit-Remaining")
        credit_note = f" | credits_rem={remaining_credits}" if remaining_credits else ""
        if page == 1 or page % 5 == 0 or len(results) < PER_PAGE or len(papers) >= total_available:
            log(f"  Page {page}: {len(papers):,} papers collected (of ~{total_available:,} available{credit_note})")

        if use_cursor:
            next_cursor = meta.get("next_cursor")
            if not next_cursor or len(results) < PER_PAGE:
                log("  All available results retrieved")
                break
            cursor = next_cursor
        else:
            if len(results) < PER_PAGE or len(papers) >= total_available or page >= 50:
                log("  All available results retrieved")
                break

        page += 1
        time.sleep(sleep_delay)

    return papers


# ─── Transform ────────────────────────────────────────────────────────────

def is_within_date_window(work: dict, since: date, until: date) -> bool:
    """Verify publication_date falls strictly inside [since, until]."""
    pub_date_raw = work.get("publication_date")
    if not pub_date_raw:
        return False
    try:
        pub_d = date.fromisoformat(str(pub_date_raw)[:10])
    except ValueError:
        return False
    return since <= pub_d <= until


def transform_work(work: dict, harvested_on: date) -> dict | None:
    """Convert an OpenAlex work to BORR Turso schema row."""
    openalex_id = work.get("id", "")
    short_id = normalize_short_openalex_id(openalex_id)
    if not short_id:
        return None

    raw_title = (work.get("title") or "").strip()
    if not raw_title:
        return None

    doi = clean_doi(work.get("doi"))

    primary_location = work.get("primary_location") or {}
    source = primary_location.get("source") or {}
    landing_url = primary_location.get("landing_page_url")

    authors = []
    for auth in work.get("authorships", []) or []:
        name = (auth.get("author") or {}).get("display_name")
        if name:
            authors.append(name)

    institutions = set()
    for auth in work.get("authorships", []) or []:
        for inst in auth.get("institutions", []) or []:
            n = inst.get("display_name")
            if n:
                institutions.add(n)

    fields = []
    for concept in (work.get("concepts") or [])[:5]:
        f = concept.get("display_name")
        if f:
            fields.append(f)

    raw_type = work.get("type", "other")
    paper_type = TYPE_MAP.get(raw_type, "Other")

    oa_info = work.get("open_access") or {}
    is_oa = oa_info.get("is_oa", False)
    access_type = "Open Access" if is_oa else "Unknown"

    year = work.get("publication_year")
    abstract = reconstruct_abstract(work.get("abstract_inverted_index"))
    url = landing_url or (f"https://doi.org/{doi}" if doi else None)
    journal = source.get("display_name")

    row_id = generate_uuid(f"openalex:{short_id}")

    sorted_institutions = sorted(institutions)
    authors_json = json.dumps(authors, ensure_ascii=False)
    institution_json = json.dumps(sorted_institutions, ensure_ascii=False)
    fields_json = json.dumps(fields, ensure_ascii=False)

    authors_text = " ".join(authors)
    institution_text = " ".join(sorted_institutions)

    return {
        "id": row_id,
        "openalex_id": short_id,
        "title": raw_title,
        "authors": authors_json,
        "abstract": abstract,
        "doi": doi,
        "url": url,
        "journal": journal,
        "year": year,
        "institution": institution_json,
        "fields": fields_json,
        "paper_type": paper_type,
        "access_type": access_type,
        "source": "OpenAlex",
        "verified": 1,
        "citation_count": work.get("cited_by_count", 0) or 0,
        "authors_text": authors_text,
        "institution_text": institution_text,
        "external_ids": json.dumps({"openalex": f"https://openalex.org/{short_id}"}),
        "sources": json.dumps(["OpenAlex"]),
        "last_harvested_at": harvested_on.isoformat(),
    }


# ─── Turso CLI Execution & Deduplication ──────────────────────────────────

def check_turso_cli_auth() -> None:
    """Fail before harvesting when the Turso CLI cannot access the account."""
    if not TURSO_CLI.exists():
        raise RuntimeError(f"Turso CLI not found: {TURSO_CLI}")

    result = subprocess.run(
        [str(TURSO_CLI), "auth", "whoami"],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    detail = (result.stderr or result.stdout).strip()
    if result.returncode != 0 or "not logged in" in detail.lower():
        raise RuntimeError(
            "Turso CLI is not authenticated. Run '~/.turso/turso auth login'. "
            f"Details: {detail[:300]}"
        )


def run_turso_sql_file(sql: str, turso_db: str, timeout: int = 300, max_attempts: int = 3) -> str:
    """Run SQL via Turso CLI using a private temporary file with transient retry."""
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            prefix="borr_turso_",
            suffix=".sql",
            delete=False,
        ) as fh:
            fh.write(sql)
            tmp_path = Path(fh.name)
        os.chmod(tmp_path, 0o600)

        command = (
            f"{shlex.quote(str(TURSO_CLI))} db shell {shlex.quote(turso_db)} "
            f"< {shlex.quote(str(tmp_path))}"
        )
        last_err = ""
        for attempt in range(1, max_attempts + 1):
            try:
                result = subprocess.run(
                    ["sh", "-c", command],
                    capture_output=True,
                    text=True,
                    timeout=timeout,
                    check=False,
                )
            except subprocess.TimeoutExpired as e:
                last_err = f"timeout after {timeout}s ({e})"
                if attempt < max_attempts:
                    wait = 5 * attempt
                    log(f"  Turso command timed out (attempt {attempt}/{max_attempts}), retrying in {wait}s...")
                    time.sleep(wait)
                    continue
                raise RuntimeError(f"Turso SQL command failed after {max_attempts} attempts: {last_err}") from e

            if result.returncode == 0:
                return result.stdout

            last_err = (result.stderr or result.stdout).strip()[:500]
            if attempt < max_attempts:
                wait = 5 * attempt
                log(f"  Turso command failed (exit {result.returncode}, attempt {attempt}/{max_attempts}), retrying in {wait}s: {last_err[:160]}")
                time.sleep(wait)
                continue
            raise RuntimeError(
                f"Turso SQL command failed after {max_attempts} attempts (exit {result.returncode}): {last_err}"
            )
        raise RuntimeError(f"Turso SQL command failed: {last_err}")
    finally:
        if tmp_path and tmp_path.exists():
            tmp_path.unlink()


def parse_single_col_values(stdout: str, header: str) -> set[str]:
    """Parse single-column tabular output returned by `turso db shell`."""
    values: set[str] = set()
    header_upper = header.upper()
    for line in stdout.splitlines():
        val = line.strip()
        if not val:
            continue
        if val.upper() == header_upper:
            continue
        values.add(val)
    return values


def filter_against_turso(rows: list[dict], turso_db: str) -> tuple[list[dict], int, int]:
    """
    Remove rows that already exist in Turso by normalized short OpenAlex ID
    (matching both legacy `https://openalex.org/W...` and short `W...`) OR
    by normalized lowercase DOI. Uses `papers_openalex_short_idx` and
    `papers_doi_lower_idx` so every lookup is an index probe.
    """
    if not rows:
        return [], 0, 0

    existing_short_ids: set[str] = set()
    short_ids = [r["openalex_id"] for r in rows if r.get("openalex_id")]
    for i in range(0, len(short_ids), DEDUP_BATCH_SIZE):
        chunk = short_ids[i:i + DEDUP_BATCH_SIZE]
        in_list = ", ".join(sql_value(s) for s in chunk)
        sql = (
            "SELECT replace(openalex_id, 'https://openalex.org/', '') AS sid "
            "FROM papers "
            f"WHERE openalex_id IS NOT NULL AND replace(openalex_id, 'https://openalex.org/', '') IN ({in_list});\n"
        )
        out = run_turso_sql_file(sql, turso_db, timeout=120)
        existing_short_ids.update(parse_single_col_values(out, "SID"))

    after_oa_dedup = [r for r in rows if r["openalex_id"] not in existing_short_ids]
    dup_by_oa = len(rows) - len(after_oa_dedup)

    existing_dois: set[str] = set()
    dois = sorted({r["doi"] for r in after_oa_dedup if r.get("doi")})
    for i in range(0, len(dois), DEDUP_BATCH_SIZE):
        chunk = dois[i:i + DEDUP_BATCH_SIZE]
        in_list = ", ".join(sql_value(d) for d in chunk)
        sql = (
            "SELECT lower(doi) AS ldoi "
            "FROM papers "
            f"WHERE doi IS NOT NULL AND lower(doi) IN ({in_list});\n"
        )
        out = run_turso_sql_file(sql, turso_db, timeout=120)
        existing_dois.update(parse_single_col_values(out, "LDOI"))

    net_new: list[dict] = []
    seen_new_dois: set[str] = set()
    dup_by_doi = 0
    for r in after_oa_dedup:
        d = r.get("doi")
        if d and (d in existing_dois or d in seen_new_dois):
            dup_by_doi += 1
            continue
        if d:
            seen_new_dois.add(d)
        net_new.append(r)

    return net_new, dup_by_oa, dup_by_doi


def get_turso_total_count(turso_db: str) -> int | None:
    """Read total verified paper count from `paper_stats`."""
    out = run_turso_sql_file("SELECT SUM(total_count) AS total FROM paper_stats;\n", turso_db, timeout=60)
    for line in out.splitlines():
        val = line.strip()
        if val.isdigit():
            return int(val)
    return None


def upsert_to_turso(rows: list[dict], turso_db: str = "borr-v2") -> int:
    """
    Batch insert net-new papers into Turso using INSERT OR IGNORE.
    `papers_ai` and `update_stats_after_insert` triggers keep FTS and
    `paper_stats` synchronized automatically.
    """
    if not rows:
        return 0

    columns = [
        "id", "openalex_id", "title", "authors", "abstract", "doi",
        "url", "journal", "year", "institution", "fields",
        "paper_type", "access_type", "source", "verified",
        "citation_count", "authors_text", "institution_text",
        "external_ids", "sources", "last_harvested_at",
    ]

    total_batches = (len(rows) + INSERT_BATCH_SIZE - 1) // INSERT_BATCH_SIZE
    processed = 0

    for batch_idx in range(total_batches):
        chunk = rows[batch_idx * INSERT_BATCH_SIZE:(batch_idx + 1) * INSERT_BATCH_SIZE]
        values = [
            "(" + ", ".join(sql_value(row.get(col)) for col in columns) + ")"
            for row in chunk
        ]
        sql = (
            "INSERT OR IGNORE INTO papers ("
            + ", ".join(columns)
            + ") VALUES\n"
            + ",\n".join(values)
            + ";\n"
        )
        run_turso_sql_file(sql, turso_db, timeout=300)
        processed += len(chunk)
        if batch_idx == 0 or (batch_idx + 1) % 5 == 0 or (batch_idx + 1) == total_batches:
            log(f"  Batch {batch_idx + 1}/{total_batches}: submitted {processed:,}/{len(rows):,} rows")

    return processed


# ─── Main ─────────────────────────────────────────────────────────────────

def main() -> int:
    parser = argparse.ArgumentParser(
        description="BORR Incremental Harvester — OpenAlex → Turso"
    )
    parser.add_argument("--dry-run", action="store_true",
                        help="Fetch, transform, and check duplicates against Turso without writing")
    parser.add_argument("--since", type=str, default=None,
                        help="Override harvest start date (YYYY-MM-DD, inclusive)")
    parser.add_argument("--until", type=str, default=None,
                        help="Override harvest end date (YYYY-MM-DD, inclusive; default: today)")
    parser.add_argument("--max-pages", type=int, default=None,
                        help="Max pages per filter (default: unlimited)")
    parser.add_argument("--turso-db", type=str, default="borr-v2",
                        help="Turso database name (default: borr-v2)")
    parser.add_argument("--skip-turso-dedup", action="store_true",
                        help="Skip pre-insert Turso existence check (only for offline dry-run)")
    args = parser.parse_args()

    if not args.dry_run or not args.skip_turso_dedup:
        check_turso_cli_auth()

    since = date.fromisoformat(args.since) if args.since else load_checkpoint()
    until = date.fromisoformat(args.until) if args.until else date.today()
    if since > until:
        raise ValueError(f"--since ({since}) cannot be after --until ({until})")

    log(f"Harvest window: {since.isoformat()} through {until.isoformat()} (inclusive, is_retracted:false)")
    if args.since:
        log(f"  (using --since override; checkpoint file is {CHECKPOINT_FILE})")
    else:
        log(f"  (loaded from checkpoint file {CHECKPOINT_FILE})")

    days_window = (until - since).days
    if days_window > 90 and not args.since:
        log(f"WARNING: Window spans {days_window} days; this may pull a large number of papers.")

    before_total = get_turso_total_count(args.turso_db) if not args.skip_turso_dedup else None
    if before_total is not None:
        log(f"Current Turso ({args.turso_db}) verified paper total: {before_total:,}")

    # ── Fetch from both filters ──
    log("═" * 60)
    log("FILTER 1: Bangladesh institutional affiliation")
    log(f"  {FILTER_INSTITUTION}")
    papers_inst = fetch_papers(FILTER_INSTITUTION, since, until, args.max_pages, is_search=False)
    log(f"  Got {len(papers_inst):,} papers")

    log("")
    log("FILTER 2: 'Bangladesh' in title/abstract")
    log(f"  {FILTER_BANGLADESH}")
    papers_search = fetch_papers(FILTER_BANGLADESH, since, until, args.max_pages, is_search=True)
    log(f"  Got {len(papers_search):,} papers")

    # ── Deduplicate by normalized short openalex_id + verify date window ──
    log("")
    log("═" * 60)
    log("DEDUPLICATING FETCHED RESULTS...")
    merged: dict[str, dict] = {}
    outside_window = 0

    for work in papers_inst + papers_search:
        short_id = normalize_short_openalex_id(work.get("id"))
        if not short_id:
            continue
        if not is_within_date_window(work, since, until):
            outside_window += 1
            continue
        if short_id not in merged:
            merged[short_id] = work

    log(f"  Unique in-window OpenAlex works: {len(merged):,}")
    log(f"  Overlap between Filter 1 & Filter 2: {len(papers_inst) + len(papers_search) - outside_window - len(merged):,}")
    if outside_window:
        log(f"  Excluded outside [{since}..{until}]: {outside_window:,}")

    # ── Transform ──
    log("")
    log("TRANSFORMING to BORR schema...")
    rows = []
    skipped_untitled = 0
    transform_errors = 0
    for oa_id, work in merged.items():
        try:
            row = transform_work(work, harvested_on=until)
            if row:
                rows.append(row)
            else:
                skipped_untitled += 1
        except Exception as e:
            transform_errors += 1
            log(f"  ERROR transforming {oa_id}: {e}")

    log(f"  Transformed: {len(rows):,} papers (skipped empty-title: {skipped_untitled}, errors: {transform_errors})")

    # ── Deduplicate against Turso borr-v2 ──
    if not args.skip_turso_dedup:
        log("")
        log("CHECKING EXISTING RECORDS IN TURSO (by short/full openalex_id and DOI)...")
        net_new_rows, dup_by_oa, dup_by_doi = filter_against_turso(rows, args.turso_db)
        log(f"  Already in {args.turso_db} by OpenAlex ID: {dup_by_oa:,}")
        log(f"  Already in {args.turso_db} (or batch) by DOI: {dup_by_doi:,}")
        log(f"  Net-new papers to insert: {len(net_new_rows):,}")
    else:
        net_new_rows = rows

    # ── Sample ──
    if net_new_rows:
        log("")
        log("SAMPLE NET-NEW (first 5):")
        for i, r in enumerate(net_new_rows[:5], 1):
            log(f"  {i}. [{r['year']} | {r['paper_type']}] {r['title'][:78]}")
            log(f"     openalex:{r['openalex_id']}  doi:{r.get('doi')}  oa:{r['access_type']}")

    if args.dry_run:
        log("")
        log("═══ DRY RUN — not pushing to Turso ═══")
        log(f"Would insert {len(net_new_rows):,} net-new papers into {args.turso_db}")
        return 0

    if not net_new_rows:
        log("")
        log("No net-new papers to push. Database is up to date.")
        if not args.max_pages and not args.until:
            save_checkpoint(until)
            log(f"Checkpoint saved: {until}")
        return 0

    # ── Push net-new rows to Turso ──
    log("")
    log("═" * 60)
    log(f"INSERTING {len(net_new_rows):,} net-new papers into Turso ({args.turso_db})...")
    processed = upsert_to_turso(net_new_rows, args.turso_db)

    # ── Save checkpoint only for full, unbounded runs ──
    if not args.max_pages:
        save_checkpoint(until)
        log(f"Checkpoint saved: {until}")

    after_total = get_turso_total_count(args.turso_db)
    log("")
    log("═" * 60)
    log("RESULTS:")
    log(f"  Submitted net-new rows: {processed:,}")
    if before_total is not None and after_total is not None:
        log(f"  Turso total before:     {before_total:,}")
        log(f"  Turso total after:      {after_total:,}")
        log(f"  Verified delta added:   +{after_total - before_total:,}")
    elif after_total is not None:
        log(f"  Turso papers total:     {after_total:,}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
