#!/usr/bin/env python3
"""
Generate static SEO snapshot JSON files under lib/seo-data/ directly from Turso `borr-v2`.

Outputs (committed to git so Next.js pre-renders all SEO hub pages statically at
0ms Vercel Fluid Active CPU and 0 runtime Turso reads):
  - lib/seo-data/stats.json
  - lib/seo-data/institutions.json
  - lib/seo-data/topics.json

Usage:
  .venv/bin/python scripts/generate_seo_snapshots.py
"""

from __future__ import annotations

import json
import os
import shlex
import subprocess
import sys
import tempfile
from collections import defaultdict
from datetime import date
from pathlib import Path

TURSO_CLI = Path.home() / ".turso" / "turso"
TURSO_DB = "borr-v2"
REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "lib" / "seo-data"

# Authoritative unambiguous Bangladeshi universities & research institutes.
# Aliases merge official institutional renames so counts are complete.
INSTITUTIONS = [
    {
        "slug": "university-of-dhaka",
        "name": "University of Dhaka",
        "shortName": "DU",
        "city": "Dhaka",
        "category": "Public University",
        "website": "https://www.du.ac.bd/",
        "aliases": ["University of Dhaka"],
    },
    {
        "slug": "buet",
        "name": "Bangladesh University of Engineering and Technology",
        "shortName": "BUET",
        "city": "Dhaka",
        "category": "Public Engineering University",
        "website": "https://www.buet.ac.bd/",
        "aliases": ["Bangladesh University of Engineering and Technology"],
    },
    {
        "slug": "brac-university",
        "name": "BRAC University",
        "shortName": "BRACU",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.bracu.ac.bd/",
        "aliases": ["BRAC University"],
    },
    {
        "slug": "bangladesh-agricultural-university",
        "name": "Bangladesh Agricultural University",
        "shortName": "BAU",
        "city": "Mymensingh",
        "category": "Public Agricultural University",
        "website": "https://www.bau.edu.bd/",
        "aliases": ["Bangladesh Agricultural University"],
    },
    {
        "slug": "university-of-rajshahi",
        "name": "University of Rajshahi",
        "shortName": "RU",
        "city": "Rajshahi",
        "category": "Public University",
        "website": "https://www.ru.ac.bd/",
        "aliases": ["University of Rajshahi"],
    },
    {
        "slug": "bangladesh-medical-university-bsmmu",
        "name": "Bangladesh Medical University (formerly BSMMU)",
        "shortName": "BMU / BSMMU",
        "city": "Dhaka",
        "category": "Public Medical University",
        "website": "https://bmu.ac.bd/",
        "aliases": [
            "Bangladesh Medical University",
            "Bangabandhu Sheikh Mujib Medical University",
        ],
    },
    {
        "slug": "jahangirnagar-university",
        "name": "Jahangirnagar University",
        "shortName": "JU",
        "city": "Savar, Dhaka",
        "category": "Public University",
        "website": "https://juniv.edu/",
        "aliases": ["Jahangirnagar University"],
    },
    {
        "slug": "icddrb",
        "name": "International Centre for Diarrhoeal Disease Research, Bangladesh",
        "shortName": "icddr,b",
        "city": "Dhaka",
        "category": "International Health Research Institute",
        "website": "https://www.icddrb.org/",
        "aliases": [
            "International Centre for Diarrhoeal Disease Research",
            "International Centre for Diarrhoeal Disease Research, Bangladesh",
        ],
    },
    {
        "slug": "daffodil-international-university",
        "name": "Daffodil International University",
        "shortName": "DIU",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.daffodilvarsity.edu.bd/",
        "aliases": ["Daffodil International University"],
    },
    {
        "slug": "university-of-chittagong",
        "name": "University of Chittagong",
        "shortName": "CU",
        "city": "Chattogram",
        "category": "Public University",
        "website": "https://cu.ac.bd/",
        "aliases": ["University of Chittagong"],
    },
    {
        "slug": "north-south-university",
        "name": "North South University",
        "shortName": "NSU",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.northsouth.edu/",
        "aliases": ["North South University"],
    },
    {
        "slug": "kuet",
        "name": "Khulna University of Engineering and Technology",
        "shortName": "KUET",
        "city": "Khulna",
        "category": "Public Engineering University",
        "website": "https://kuet.ac.bd/",
        "aliases": ["Khulna University of Engineering and Technology"],
    },
    {
        "slug": "khulna-university",
        "name": "Khulna University",
        "shortName": "KU",
        "city": "Khulna",
        "category": "Public University",
        "website": "https://ku.ac.bd/",
        "aliases": ["Khulna University"],
    },
    {
        "slug": "sust",
        "name": "Shahjalal University of Science and Technology",
        "shortName": "SUST",
        "city": "Sylhet",
        "category": "Public Science & Technology University",
        "website": "https://www.sust.edu/",
        "aliases": ["Shahjalal University of Science and Technology"],
    },
    {
        "slug": "dhaka-medical-college",
        "name": "Dhaka Medical College and Hospital",
        "shortName": "DMC",
        "city": "Dhaka",
        "category": "Public Medical College",
        "website": "http://dmc.edu.bd/",
        "aliases": ["Dhaka Medical College and Hospital", "Dhaka Medical College"],
    },
    {
        "slug": "sher-e-bangla-agricultural-university",
        "name": "Sher-e-Bangla Agricultural University",
        "shortName": "SAU",
        "city": "Dhaka",
        "category": "Public Agricultural University",
        "website": "https://www.sau.edu.bd/",
        "aliases": ["Sher-e-Bangla Agricultural University"],
    },
    {
        "slug": "ruet",
        "name": "Rajshahi University of Engineering and Technology",
        "shortName": "RUET",
        "city": "Rajshahi",
        "category": "Public Engineering University",
        "website": "https://www.ruet.ac.bd/",
        "aliases": ["Rajshahi University of Engineering and Technology"],
    },
    {
        "slug": "cuet",
        "name": "Chittagong University of Engineering & Technology",
        "shortName": "CUET",
        "city": "Chattogram",
        "category": "Public Engineering University",
        "website": "https://www.cuet.ac.bd/",
        "aliases": [
            "Chittagong University of Engineering & Technology",
            "Chittagong University of Engineering and Technology",
        ],
    },
    {
        "slug": "aiub",
        "name": "American International University-Bangladesh",
        "shortName": "AIUB",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.aiub.edu/",
        "aliases": ["American International University-Bangladesh"],
    },
    {
        "slug": "nstu",
        "name": "Noakhali Science and Technology University",
        "shortName": "NSTU",
        "city": "Noakhali",
        "category": "Public Science & Technology University",
        "website": "https://www.nstu.edu.bd/",
        "aliases": ["Noakhali Science and Technology University"],
    },
    {
        "slug": "jagannath-university",
        "name": "Jagannath University",
        "shortName": "JnU",
        "city": "Dhaka",
        "category": "Public University",
        "website": "https://www.jnu.ac.bd/",
        "aliases": ["Jagannath University"],
    },
    {
        "slug": "bcsir",
        "name": "Bangladesh Council of Scientific and Industrial Research",
        "shortName": "BCSIR",
        "city": "Dhaka",
        "category": "National Research Council",
        "website": "https://bcsir.gov.bd/",
        "aliases": ["Bangladesh Council of Scientific and Industrial Research"],
    },
    {
        "slug": "just",
        "name": "Jashore University of Science and Technology",
        "shortName": "JUST",
        "city": "Jashore",
        "category": "Public Science & Technology University",
        "website": "https://just.edu.bd/",
        "aliases": [
            "Jashore University of Science and Technology",
            "Jessore University of Science and Technology",
        ],
    },
    {
        "slug": "gazipur-agricultural-university",
        "name": "Gazipur Agricultural University (formerly BSMRAU)",
        "shortName": "GAU / BSMRAU",
        "city": "Gazipur",
        "category": "Public Agricultural University",
        "website": "https://gau.edu.bd/",
        "aliases": [
            "Gazipur Agricultural University",
            "Bangabandhu Sheikh Mujibur Rahman Agricultural University",
        ],
    },
    {
        "slug": "aust",
        "name": "Ahsanullah University of Science and Technology",
        "shortName": "AUST",
        "city": "Dhaka",
        "category": "Private Engineering University",
        "website": "https://www.aust.edu/",
        "aliases": ["Ahsanullah University of Science and Technology"],
    },
    {
        "slug": "east-west-university",
        "name": "East West University",
        "shortName": "EWU",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.ewubd.edu/",
        "aliases": ["East West University"],
    },
    {
        "slug": "mbstu",
        "name": "Mawlana Bhashani Science and Technology University",
        "shortName": "MBSTU",
        "city": "Tangail",
        "category": "Public Science & Technology University",
        "website": "https://www.mbstu.ac.bd/",
        "aliases": ["Mawlana Bhashani Science and Technology University"],
    },
    {
        "slug": "independent-university-bangladesh",
        "name": "Independent University, Bangladesh",
        "shortName": "IUB",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://iub.ac.bd/",
        "aliases": ["Independent University, Bangladesh"],
    },
    {
        "slug": "hstu",
        "name": "Hajee Mohammad Danesh Science and Technology University",
        "shortName": "HSTU",
        "city": "Dinajpur",
        "category": "Public Science & Technology University",
        "website": "https://www.hstu.ac.bd/",
        "aliases": ["Hajee Mohammad Danesh Science and Technology University"],
    },
    {
        "slug": "bari",
        "name": "Bangladesh Agricultural Research Institute",
        "shortName": "BARI",
        "city": "Gazipur",
        "category": "National Research Institute",
        "website": "https://bari.gov.bd/",
        "aliases": ["Bangladesh Agricultural Research Institute"],
    },
    {
        "slug": "mist",
        "name": "Military Institute of Science and Technology",
        "shortName": "MIST",
        "city": "Dhaka",
        "category": "Public Engineering Institute",
        "website": "https://www.mist.ac.bd/",
        "aliases": ["Military Institute of Science and Technology"],
    },
    {
        "slug": "baec",
        "name": "Bangladesh Atomic Energy Commission",
        "shortName": "BAEC",
        "city": "Dhaka",
        "category": "National Research Commission",
        "website": "https://baec.gov.bd/",
        "aliases": ["Bangladesh Atomic Energy Commission"],
    },
    {
        "slug": "uiu",
        "name": "United International University",
        "shortName": "UIU",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.uiu.ac.bd/",
        "aliases": ["United International University"],
    },
    {
        "slug": "pstu",
        "name": "Patuakhali Science and Technology University",
        "shortName": "PSTU",
        "city": "Patuakhali",
        "category": "Public Science & Technology University",
        "website": "https://www.pstu.ac.bd/",
        "aliases": ["Patuakhali Science and Technology University"],
    },
    {
        "slug": "sylhet-agricultural-university",
        "name": "Sylhet Agricultural University",
        "shortName": "SAU Sylhet",
        "city": "Sylhet",
        "category": "Public Agricultural University",
        "website": "https://www.sau.ac.bd/",
        "aliases": ["Sylhet Agricultural University"],
    },
    {
        "slug": "iut",
        "name": "Islamic University of Technology",
        "shortName": "IUT",
        "city": "Gazipur",
        "category": "International University",
        "website": "https://www.iutoic-dhaka.edu/",
        "aliases": ["Islamic University of Technology"],
    },
    {
        "slug": "iiuc",
        "name": "International Islamic University Chittagong",
        "shortName": "IIUC",
        "city": "Chattogram",
        "category": "Private University",
        "website": "https://www.iiuc.ac.bd/",
        "aliases": ["International Islamic University Chittagong"],
    },
    {
        "slug": "bup",
        "name": "Bangladesh University of Professionals",
        "shortName": "BUP",
        "city": "Dhaka",
        "category": "Public University",
        "website": "https://bup.edu.bd/",
        "aliases": ["Bangladesh University of Professionals"],
    },
    {
        "slug": "duet",
        "name": "Dhaka University of Engineering & Technology",
        "shortName": "DUET",
        "city": "Gazipur",
        "category": "Public Engineering University",
        "website": "https://www.duet.ac.bd/",
        "aliases": [
            "Dhaka University of Engineering & Technology",
            "Dhaka University of Engineering and Technology",
        ],
    },
    {
        "slug": "cvasu",
        "name": "Chittagong Veterinary and Animal Sciences University",
        "shortName": "CVASU",
        "city": "Chattogram",
        "category": "Public Veterinary University",
        "website": "https://cvasu.ac.bd/",
        "aliases": [
            "Chittagong Veterinary and Animal Sciences University",
            "Chattogram Veterinary and Animal Sciences University",
        ],
    },
    {
        "slug": "iubat",
        "name": "International University of Business Agriculture and Technology",
        "shortName": "IUBAT",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://iubat.edu/",
        "aliases": ["International University of Business Agriculture and Technology"],
    },
    {
        "slug": "pust",
        "name": "Pabna University of Science and Technology",
        "shortName": "PUST",
        "city": "Pabna",
        "category": "Public Science & Technology University",
        "website": "https://www.pust.ac.bd/",
        "aliases": ["Pabna University of Science and Technology"],
    },
    {
        "slug": "comilla-university",
        "name": "Comilla University",
        "shortName": "CoU",
        "city": "Cumilla",
        "category": "Public University",
        "website": "https://www.cou.ac.bd/",
        "aliases": ["Comilla University"],
    },
    {
        "slug": "university-of-asia-pacific",
        "name": "University of Asia Pacific",
        "shortName": "UAP",
        "city": "Dhaka",
        "category": "Private University",
        "website": "https://www.uap-bd.edu/",
        "aliases": ["University of Asia Pacific"],
    },
    {
        "slug": "brri",
        "name": "Bangladesh Rice Research Institute",
        "shortName": "BRRI",
        "city": "Gazipur",
        "category": "National Research Institute",
        "website": "https://brri.gov.bd/",
        "aliases": ["Bangladesh Rice Research Institute"],
    },
]

TOPICS = [
    {
        "slug": "antimicrobial-resistance-bangladesh",
        "name": "Antimicrobial Resistance (AMR)",
        "category": "Public Health & Microbiology",
        "searchQuery": "antimicrobial resistance",
        "fts": '"antimicrobial resistance" OR "antibiotic resistance" OR "multidrug-resistant" OR "ESBL" OR "MRSA"',
        "summary": "Research on antibiotic resistance, multidrug-resistant pathogens, clinical and veterinary stewardship, and One Health AMR surveillance across Bangladesh.",
    },
    {
        "slug": "dengue-vector-borne-diseases-bangladesh",
        "name": "Dengue & Vector-Borne Diseases",
        "category": "Infectious Diseases",
        "searchQuery": "dengue",
        "fts": '"dengue" OR "Aedes aegypti" OR "chikungunya"',
        "summary": "Epidemiological, clinical, entomological, and genomic studies of dengue outbreaks, Aedes vectors, and arboviral transmission in Bangladesh.",
    },
    {
        "slug": "climate-change-coastal-resilience-bangladesh",
        "name": "Climate Change & Coastal Resilience",
        "category": "Environment & Climate",
        "searchQuery": "climate change",
        "fts": '"climate change" OR "sea level rise" OR "coastal salinity" OR "cyclone adaptation"',
        "summary": "Studies on climate vulnerability, deltaic flooding, cyclones, salinity intrusion, and community-led adaptation across Bangladesh.",
    },
    {
        "slug": "maternal-child-health-nutrition-bangladesh",
        "name": "Maternal & Child Health",
        "category": "Public Health",
        "searchQuery": "maternal child health",
        "fts": '"maternal mortality" OR "maternal health" OR "child malnutrition" OR "neonatal mortality" OR "stunting"',
        "summary": "Public health research covering maternal care, neonatal survival, childhood nutrition, stunting, and health-system equity in Bangladesh.",
    },
    {
        "slug": "agriculture-rice-food-security-bangladesh",
        "name": "Agriculture, Rice & Food Security",
        "category": "Agriculture & Food Systems",
        "searchQuery": "rice yield agriculture",
        "fts": '"Oryza sativa" OR "rice yield" OR "rice production" OR "food security" OR "boro rice"',
        "summary": "Agronomy, crop genetics, stress-tolerant rice cultivars, soil health, and national food security studies from Bangladesh.",
    },
    {
        "slug": "arsenic-groundwater-water-quality-bangladesh",
        "name": "Arsenic & Safe Drinking Water",
        "category": "Environmental Health",
        "searchQuery": "arsenic groundwater",
        "fts": '"arsenic" AND ("groundwater" OR "drinking water" OR "tubewell" OR "contamination")',
        "summary": "Hydrogeology, toxicology, remediation technologies, and population health impacts of groundwater arsenic contamination in Bangladesh.",
    },
    {
        "slug": "sundarbans-biodiversity-ecology-bangladesh",
        "name": "Sundarbans & Mangrove Ecology",
        "category": "Ecology & Conservation",
        "searchQuery": "Sundarbans",
        "fts": '"Sundarbans" OR "Sundarban"',
        "summary": "Biodiversity conservation, mangrove carbon dynamics, Royal Bengal Tiger habitat, and coastal livelihoods in the Sundarbans.",
    },
    {
        "slug": "machine-learning-artificial-intelligence-bangladesh",
        "name": "Machine Learning & Artificial Intelligence",
        "category": "Computer Science & AI",
        "searchQuery": "machine learning deep learning",
        "fts": '"machine learning" OR "deep learning" OR "neural network" OR "large language model"',
        "summary": "Computer vision, Bangla NLP, biomedical AI, and applied deep learning research authored by Bangladeshi scientists and engineers.",
    },
    {
        "slug": "bangla-natural-language-processing",
        "name": "Bangla NLP & Speech Technology",
        "category": "Computer Science & AI",
        "searchQuery": "Bengali NLP",
        "fts": '("Bangla" OR "Bengali") AND ("natural language" OR "sentiment analysis" OR "speech recognition" OR "OCR" OR "transformer")',
        "summary": "Computational linguistics, Bangla speech recognition, optical character recognition, sentiment analysis, and low-resource LLM benchmarks.",
    },
    {
        "slug": "garment-textile-industry-rmg-bangladesh",
        "name": "Garment & Textile Industry (RMG)",
        "category": "Economics & Industrial Engineering",
        "searchQuery": "ready-made garment textile",
        "fts": '"ready-made garment" OR "garment industry" OR "RMG sector" OR "textile wastewater" OR "apparel supply chain"',
        "summary": "Supply chain sustainability, occupational safety, textile dye wastewater treatment, and labor economics in Bangladesh's RMG sector.",
    },
    {
        "slug": "diabetes-non-communicable-diseases-bangladesh",
        "name": "Diabetes & Non-Communicable Diseases",
        "category": "Clinical Medicine",
        "searchQuery": "diabetes hypertension",
        "fts": '"type 2 diabetes" OR "diabetes mellitus" OR "hypertension" OR "cardiovascular disease"',
        "summary": "Prevalence, risk factors, clinical management, and health-system readiness for diabetes, hypertension, and cardiovascular diseases.",
    },
    {
        "slug": "one-health-zoonotic-diseases-bangladesh",
        "name": "One Health & Zoonotic Diseases",
        "category": "One Health & Veterinary Medicine",
        "searchQuery": "One Health zoonotic",
        "fts": '"One Health" OR "zoonotic" OR "Nipah virus" OR "avian influenza" OR "anthrax"',
        "summary": "Human–animal–environment disease surveillance including Nipah virus, avian influenza, livestock biosecurity, and zoonotic spillover in Bangladesh.",
    },
    {
        "slug": "aquaculture-fisheries-bangladesh",
        "name": "Aquaculture & Fisheries",
        "category": "Fisheries & Marine Science",
        "searchQuery": "aquaculture fisheries",
        "fts": '"aquaculture" OR "hilsa" OR "pangasius" OR "shrimp farming" OR "inland fisheries"',
        "summary": "Freshwater and coastal aquaculture, hilsa conservation, fish nutrition, disease management, and blue-economy research in Bangladesh.",
    },
    {
        "slug": "renewable-energy-power-systems-bangladesh",
        "name": "Renewable Energy & Smart Grids",
        "category": "Energy & Electrical Engineering",
        "searchQuery": "renewable energy solar",
        "fts": '"renewable energy" OR "solar photovoltaic" OR "microgrid" OR "smart grid" OR "biogas"',
        "summary": "Solar PV deployment, rural microgrids, power system stability, and clean energy transition engineering in Bangladesh.",
    },
    {
        "slug": "mental-health-bangladesh",
        "name": "Mental Health & Wellbeing",
        "category": "Public Health & Psychology",
        "searchQuery": "mental health depression",
        "fts": '"mental health" OR "depression" OR "anxiety" OR "psychological distress"',
        "summary": "Population mental health, university student wellbeing, depression and anxiety epidemiology, and community mental health services.",
    },
    {
        "slug": "cancer-oncology-bangladesh",
        "name": "Cancer & Oncology",
        "category": "Clinical Medicine",
        "searchQuery": "cancer oncology",
        "fts": '"breast cancer" OR "cervical cancer" OR "lung cancer" OR "oral cancer" OR "carcinoma"',
        "summary": "Cancer epidemiology, molecular oncology, early screening, and clinical outcomes across Bangladesh's oncology centers.",
    },
    {
        "slug": "air-pollution-urban-environment-bangladesh",
        "name": "Air Pollution & Urban Environment",
        "category": "Environmental Science",
        "searchQuery": "air pollution PM2.5",
        "fts": '"air pollution" OR "PM2.5" OR "brick kiln" OR "urban heat island"',
        "summary": "Particulate matter (PM2.5) exposure, brick kiln emissions, urban heat islands, and air-quality modeling in Dhaka and major cities.",
    },
    {
        "slug": "microfinance-financial-inclusion-bangladesh",
        "name": "Microfinance & Development Economics",
        "category": "Economics & Finance",
        "searchQuery": "microfinance financial inclusion",
        "fts": '"microfinance" OR "microcredit" OR "financial inclusion" OR "mobile financial services" OR "Grameen"',
        "summary": "Microfinance impact, women's empowerment, mobile financial services (MFS), remittances, and poverty reduction research.",
    },
    {
        "slug": "rohingya-refugee-health-humanitarian-bangladesh",
        "name": "Rohingya Health & Humanitarian Studies",
        "category": "Global Health & Social Science",
        "searchQuery": "Rohingya Cox's Bazar",
        "fts": '"Rohingya" OR "Forcibly Displaced Myanmar Nationals"',
        "summary": "Public health, infectious disease outbreak response, mental health, education, and environmental impacts in Cox's Bazar camps.",
    },
    {
        "slug": "covid-19-pandemic-bangladesh",
        "name": "COVID-19 & Pandemic Preparedness",
        "category": "Infectious Diseases & Public Health",
        "searchQuery": "COVID-19 SARS-CoV-2",
        "fts": '"COVID-19" OR "SARS-CoV-2"',
        "summary": "Epidemiology, vaccination, genomic surveillance, clinical management, and socioeconomic impacts of COVID-19 in Bangladesh.",
    },
]


def sql_str(val: str) -> str:
    return "'" + val.replace("'", "''") + "'"


def run_turso_json(sql: str, timeout: int = 180) -> list[dict]:
    """Execute SQL via Turso CLI using JSON output mode (or tab-delimited JSON)."""
    # Wrap query to output one JSON object per row via SQLite json_object(),
    # avoiding table wrapping/truncation in turso db shell.
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".sql", delete=False) as fh:
            fh.write(sql)
            tmp_path = Path(fh.name)
        os.chmod(tmp_path, 0o600)
        cmd = f"{shlex.quote(str(TURSO_CLI))} db shell {shlex.quote(TURSO_DB)} < {shlex.quote(str(tmp_path))}"
        res = subprocess.run(["sh", "-c", cmd], capture_output=True, text=True, timeout=timeout, check=False)
        if res.returncode != 0:
            raise RuntimeError(f"Turso query failed: {(res.stderr or res.stdout)[:500]}")
        rows = []
        for line in res.stdout.splitlines():
            s = line.strip()
            if not s or not s.startswith("{"):
                continue
            rows.append(json.loads(s))
        return rows
    finally:
        if tmp_path and tmp_path.exists():
            tmp_path.unlink()


def build_stats() -> dict:
    print("[1/3] Querying corpus statistics...", flush=True)
    year_rows = run_turso_json(
        "SELECT json_object('year', year, 'cnt', COUNT(*)) FROM papers "
        "WHERE verified = 1 AND year IS NOT NULL GROUP BY year ORDER BY year ASC;\n"
    )
    years_map = {int(r["year"]): int(r["cnt"]) for r in year_rows}
    total_corpus = sum(years_map.values())

    post2020_rows = run_turso_json(
        "SELECT json_object("
        "'year', year, "
        "'total', COUNT(*), "
        "'articles', SUM(CASE WHEN paper_type = 'Journal Article' THEN 1 ELSE 0 END), "
        "'oa', SUM(CASE WHEN access_type = 'Open Access' THEN 1 ELSE 0 END), "
        "'abstract', SUM(CASE WHEN abstract IS NOT NULL AND length(abstract) > 0 THEN 1 ELSE 0 END)"
        ") FROM papers WHERE verified = 1 AND year BETWEEN 2020 AND 2026 "
        "GROUP BY year ORDER BY year ASC;\n"
    )

    types_all_rows = run_turso_json(
        "SELECT json_object('type', paper_type, 'count', total_count) "
        "FROM paper_stats ORDER BY total_count DESC;\n"
    )

    types_2026_rows = run_turso_json(
        "SELECT json_object('type', paper_type, 'count', COUNT(*)) "
        "FROM papers WHERE verified = 1 AND year = 2026 "
        "GROUP BY paper_type ORDER BY COUNT(*) DESC;\n"
    )

    pre_1950 = sum(c for y, c in years_map.items() if y < 1950)
    future_2027_plus = sum(c for y, c in years_map.items() if y >= 2027)
    five_year_bins = []
    for start in range(1950, 2025, 5):
        end = start + 4
        cnt = sum(years_map.get(y, 0) for y in range(start, end + 1))
        adj = cnt - (years_map.get(1970, 0) if start == 1970 else 0)
        five_year_bins.append({
            "label": f"{start}–{end}",
            "start": start,
            "end": end,
            "count": cnt,
            "adjusted": adj,
            "partial": False,
        })
    five_year_bins.append({
        "label": "2025–2026*",
        "start": 2025,
        "end": 2026,
        "count": years_map.get(2025, 0) + years_map.get(2026, 0),
        "adjusted": years_map.get(2025, 0) + years_map.get(2026, 0),
        "partial": True,
    })

    annual_1971_2026 = [{"year": y, "total": years_map.get(y, 0)} for y in range(1971, 2027)]

    print(f"  Total verified corpus: {total_corpus:,} (2026: {years_map.get(2026, 0):,})", flush=True)
    return {
        "asOf": date.today().isoformat(),
        "totalCorpus": total_corpus,
        "distinctYears": len(years_map),
        "pre1950": pre_1950,
        "future2027Plus": future_2027_plus,
        "epoch1970Count": years_map.get(1970, 0),
        "fiveYearBins": five_year_bins,
        "post2020": post2020_rows,
        "annual1971To2026": annual_1971_2026,
        "typesAll": types_all_rows,
        "types2026": types_2026_rows,
    }


def build_institutions() -> dict:
    print(f"[2/3] Aggregating top {len(INSTITUTIONS)} Bangladesh institutions in single-pass SQL...", flush=True)
    alias_to_slug = {}
    for inst in INSTITUTIONS:
        for a in inst["aliases"]:
            alias_to_slug[a] = inst["slug"]
    all_aliases_sql = ", ".join(sql_str(a) for a in alias_to_slug.keys())
    case_when_sql = "CASE je.value " + " ".join(
        f"WHEN {sql_str(a)} THEN {sql_str(s)}" for a, s in alias_to_slug.items()
    ) + " END"

    # Single-pass exact deduplicated metrics + yearly counts (2020-2026) per institution slug
    agg_rows = run_turso_json(
        f"""
        WITH matched AS (
          SELECT DISTINCT
            {case_when_sql} AS slug,
            p.id,
            p.year,
            p.access_type,
            COALESCE(p.citation_count, 0) AS citation_count
          FROM papers p, json_each(p.institution) je
          WHERE p.verified = 1 AND je.value IN ({all_aliases_sql})
        )
        SELECT json_object(
          'slug', slug,
          'total', COUNT(*),
          'y2020', SUM(CASE WHEN year = 2020 THEN 1 ELSE 0 END),
          'y2021', SUM(CASE WHEN year = 2021 THEN 1 ELSE 0 END),
          'y2022', SUM(CASE WHEN year = 2022 THEN 1 ELSE 0 END),
          'y2023', SUM(CASE WHEN year = 2023 THEN 1 ELSE 0 END),
          'y2024', SUM(CASE WHEN year = 2024 THEN 1 ELSE 0 END),
          'y2025', SUM(CASE WHEN year = 2025 THEN 1 ELSE 0 END),
          'y2026', SUM(CASE WHEN year = 2026 THEN 1 ELSE 0 END),
          'oa', SUM(CASE WHEN access_type = 'Open Access' THEN 1 ELSE 0 END),
          'citations', SUM(citation_count)
        )
        FROM matched
        GROUP BY slug;
        """,
        timeout=240,
    )

    by_slug = {}
    for r in agg_rows:
        by_slug[r["slug"]] = {
            "total": int(r["total"]),
            "oa": int(r["oa"]),
            "citations": int(r["citations"] or 0),
            "yearly": {str(y): int(r[f"y{y}"]) for y in range(2020, 2027)},
        }

    # Single-pass top 8 cited papers per institution slug
    print("  Fetching top cited papers per institution...", flush=True)
    top_rows = run_turso_json(
        f"""
        WITH matched AS (
          SELECT DISTINCT
            {case_when_sql} AS slug,
            p.id,
            p.doi,
            p.title,
            p.authors,
            p.year,
            p.journal,
            COALESCE(p.citation_count, 0) AS citation_count,
            p.access_type
          FROM papers p, json_each(p.institution) je
          WHERE p.verified = 1 AND je.value IN ({all_aliases_sql})
        ),
        ranked AS (
          SELECT *,
            ROW_NUMBER() OVER (PARTITION BY slug ORDER BY citation_count DESC, year DESC) AS rn
          FROM matched
        )
        SELECT json_object(
          'slug', slug,
          'id', id,
          'doi', doi,
          'title', title,
          'authors', authors,
          'year', year,
          'journal', journal,
          'citations', citation_count,
          'accessType', access_type
        )
        FROM ranked WHERE rn <= 8;
        """,
        timeout=240,
    )

    papers_by_slug: dict[str, list[dict]] = defaultdict(list)
    for r in top_rows:
        try:
            authors = json.loads(r["authors"] or "[]")[:3]
        except Exception:
            authors = []
        papers_by_slug[r["slug"]].append({
            "id": r["id"],
            "doi": r["doi"],
            "title": (r["title"] or "")[:220],
            "authors": authors,
            "year": r["year"],
            "journal": r["journal"],
            "citations": int(r["citations"] or 0),
            "accessType": r["accessType"],
        })

    items = []
    for inst in INSTITUTIONS:
        slug = inst["slug"]
        m = by_slug.get(slug)
        if not m or m["total"] == 0:
            continue
        top_p = sorted(papers_by_slug[slug], key=lambda x: (-x["citations"], -(x["year"] or 0)))[:8]
        items.append({
            "slug": slug,
            "name": inst["name"],
            "shortName": inst["shortName"],
            "city": inst["city"],
            "category": inst["category"],
            "website": inst["website"],
            "totalPapers": m["total"],
            "papers2026": m["yearly"]["2026"],
            "openAccessPapers": m["oa"],
            "totalCitations": m["citations"],
            "yearly": [{"year": y, "count": m["yearly"][str(y)]} for y in range(2020, 2027)],
            "topPapers": top_p,
        })

    items.sort(key=lambda x: -x["totalPapers"])
    print(f"  Built {len(items)} institution snapshots (top: {items[0]['name']} = {items[0]['totalPapers']:,})", flush=True)
    return {"asOf": date.today().isoformat(), "institutions": items}


def build_topics() -> dict:
    print("[3/3] Querying 20 high-intent Bangladesh research topics via FTS5...", flush=True)
    items = []
    for idx, t in enumerate(TOPICS, 1):
        fts_lit = sql_str(t["fts"])
        # Exact FTS count + 2020-2026 yearly breakdown + top 8 cited papers
        stats_rows = run_turso_json(
            f"""
            SELECT json_object(
              'total', COUNT(*),
              'oa', SUM(CASE WHEN p.access_type = 'Open Access' THEN 1 ELSE 0 END),
              'y2020', SUM(CASE WHEN p.year = 2020 THEN 1 ELSE 0 END),
              'y2021', SUM(CASE WHEN p.year = 2021 THEN 1 ELSE 0 END),
              'y2022', SUM(CASE WHEN p.year = 2022 THEN 1 ELSE 0 END),
              'y2023', SUM(CASE WHEN p.year = 2023 THEN 1 ELSE 0 END),
              'y2024', SUM(CASE WHEN p.year = 2024 THEN 1 ELSE 0 END),
              'y2025', SUM(CASE WHEN p.year = 2025 THEN 1 ELSE 0 END),
              'y2026', SUM(CASE WHEN p.year = 2026 THEN 1 ELSE 0 END)
            )
            FROM papers_fts f
            JOIN papers p ON p.rowid = f.rowid
            WHERE papers_fts MATCH {fts_lit} AND p.verified = 1;
            """,
            timeout=120,
        )
        st = stats_rows[0] if stats_rows else {}

        top_rows = run_turso_json(
            f"""
            SELECT json_object(
              'id', p.id,
              'doi', p.doi,
              'title', p.title,
              'authors', p.authors,
              'year', p.year,
              'journal', p.journal,
              'citations', COALESCE(p.citation_count, 0),
              'accessType', p.access_type
            )
            FROM papers_fts f
            JOIN papers p ON p.rowid = f.rowid
            WHERE papers_fts MATCH {fts_lit} AND p.verified = 1
            ORDER BY COALESCE(p.citation_count, 0) DESC, p.year DESC
            LIMIT 8;
            """,
            timeout=120,
        )

        top_papers = []
        for r in top_rows:
            try:
                authors = json.loads(r["authors"] or "[]")[:3]
            except Exception:
                authors = []
            top_papers.append({
                "id": r["id"],
                "doi": r["doi"],
                "title": (r["title"] or "")[:220],
                "authors": authors,
                "year": r["year"],
                "journal": r["journal"],
                "citations": int(r["citations"] or 0),
                "accessType": r["accessType"],
            })

        total = int(st.get("total") or 0)
        print(f"  {idx:2d}/{len(TOPICS)} {t['name']}: {total:,} papers (2026: {int(st.get('y2026') or 0):,})", flush=True)
        items.append({
            "slug": t["slug"],
            "name": t["name"],
            "category": t["category"],
            "searchQuery": t["searchQuery"],
            "summary": t["summary"],
            "totalPapers": total,
            "papers2026": int(st.get("y2026") or 0),
            "openAccessPapers": int(st.get("oa") or 0),
            "yearly": [{"year": y, "count": int(st.get(f"y{y}") or 0)} for y in range(2020, 2027)],
            "topPapers": top_papers,
        })

    items.sort(key=lambda x: -x["totalPapers"])
    return {"asOf": date.today().isoformat(), "topics": items}


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    stats = build_stats()
    (OUT_DIR / "stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    institutions = build_institutions()
    (OUT_DIR / "institutions.json").write_text(json.dumps(institutions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    topics = build_topics()
    (OUT_DIR / "topics.json").write_text(json.dumps(topics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("\nAll static SEO snapshots written to lib/seo-data/", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
