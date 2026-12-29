#!/usr/bin/env python3
"""
Notify IndexNow (Bing, DuckDuckGo, Yandex, Seznam, Naver, ChatGPT Search)
about all static BORR core, statistics, institution, and topic hub URLs.

Usage:
  .venv/bin/python scripts/ping_indexnow.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import requests

HOST = "borrbd.org"
INDEXNOW_KEY = "b4102c5358642c8a9555b80d09ebabf6"
KEY_LOCATION = f"https://{HOST}/{INDEXNOW_KEY}.txt"
INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow"

REPO_ROOT = Path(__file__).resolve().parent.parent
SEO_DATA_DIR = REPO_ROOT / "lib" / "seo-data"


def collect_urls() -> list[str]:
    urls = [
        f"https://{HOST}/",
        f"https://{HOST}/stats",
        f"https://{HOST}/institutions",
        f"https://{HOST}/topics",
        f"https://{HOST}/about",
        f"https://{HOST}/submit",
        f"https://{HOST}/contact",
        f"https://{HOST}/terms",
        f"https://{HOST}/policy",
    ]

    inst_path = SEO_DATA_DIR / "institutions.json"
    if inst_path.exists():
        data = json.loads(inst_path.read_text(encoding="utf-8"))
        for inst in data.get("institutions", []):
            slug = inst.get("slug")
            if slug:
                urls.append(f"https://{HOST}/institutions/{slug}")

    topics_path = SEO_DATA_DIR / "topics.json"
    if topics_path.exists():
        data = json.loads(topics_path.read_text(encoding="utf-8"))
        for topic in data.get("topics", []):
            slug = topic.get("slug")
            if slug:
                urls.append(f"https://{HOST}/topics/{slug}")

    return urls


def main() -> int:
    urls = collect_urls()
    payload = {
        "host": HOST,
        "key": INDEXNOW_KEY,
        "keyLocation": KEY_LOCATION,
        "urlList": urls,
    }
    print(f"Submitting {len(urls)} URLs to IndexNow ({INDEXNOW_ENDPOINT})...", flush=True)
    resp = requests.post(
        INDEXNOW_ENDPOINT,
        json=payload,
        headers={"Content-Type": "application/json; charset=utf-8"},
        timeout=30,
    )
    print(f"HTTP {resp.status_code} {resp.reason}", flush=True)
    if resp.text.strip():
        print(resp.text[:400], flush=True)
    if resp.status_code not in (200, 202):
        return 1
    print("IndexNow submission accepted!", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
