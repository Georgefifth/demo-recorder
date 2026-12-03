#!/usr/bin/env python3
"""Fetch a free, landscape, attributed stock photo for a demo opening card.

Usage:
  python3 fetch-photo.py --query "packed suitcase travel" --out-dir demo/assets --name opening
  python3 fetch-photo.py --url "https://..." --credit "Author" --license "CC BY 4.0" --out-dir demo/assets --name opening
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

UA = "DemoRecorderKit/1.0 (https://github.com/Georgefifth/demo-recorder)"
ALLOWED_LICENSES = {"cc0", "pdm", "by", "by-sa", "by-nd"}


def http_get(url: str, timeout: int = 12) -> tuple[bytes, str]:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json,image/*"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        return resp.read(), ctype


def detect_ext(data: bytes, ctype: str, url: str) -> str | None:
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if "jpeg" in ctype or url.lower().endswith((".jpg", ".jpeg")):
        return ".jpg" if len(data) > 4096 else None
    if "png" in ctype or url.lower().endswith(".png"):
        return ".png" if len(data) > 4096 else None
    return None


def search_openverse(query: str) -> list[dict]:
    params = urllib.parse.urlencode({
        "q": query,
        "aspect_ratio": "wide",
        "size": "large",
        "page_size": "12",
    })
    raw, _ = http_get(f"https://api.openverse.org/v1/images/?{params}")
    data = json.loads(raw.decode("utf-8"))
    out = []
    for item in data.get("results", []):
        lic = (item.get("license") or "").lower()
        w = int(item.get("width") or 0)
        h = int(item.get("height") or 0)
        url = item.get("url") or ""
        if lic not in ALLOWED_LICENSES:
            continue
        if w < 1000 or h < 500 or w <= h:
            continue
        if url.lower().endswith(".svg"):
            continue
        out.append({
            "url": url,
            "landing_url": item.get("foreign_landing_url") or url,
            "creator": item.get("creator") or "Openverse contributor",
            "license": f"CC {lic.upper()}" if lic not in {"cc0", "pdm"} else lic.upper(),
            "title": item.get("title") or query,
            "width": w,
            "height": h,
            "provider": "openverse",
        })
    return out


def search_wikimedia(query: str) -> list[dict]:
    params = urllib.parse.urlencode({
        "action": "query",
        "generator": "search",
        "gsrsearch": f"filetype:bitmap {query}",
        "gsrnamespace": "6",
        "gsrlimit": "8",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|size|mime",
        "format": "json",
    })
    raw, _ = http_get(f"https://commons.wikimedia.org/w/api.php?{params}")
    data = json.loads(raw.decode("utf-8"))
    pages = (data.get("query") or {}).get("pages") or {}
    out = []
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        w = int(info.get("width") or 0)
        h = int(info.get("height") or 0)
        mime = (info.get("mime") or "").lower()
        if mime not in {"image/jpeg", "image/png"} or w < 1000 or h < 500 or w <= h:
            continue
        meta = info.get("extmetadata") or {}
        artist = (meta.get("Artist") or {}).get("value") or "Wikimedia contributor"
        artist = " ".join(artist.replace("<", " <").split())
        if "<" in artist:
            import re
            artist = re.sub(r"<[^>]+>", "", artist).strip()
        lic = (meta.get("LicenseShortName") or {}).get("value") or "CC / Public Domain"
        out.append({
            "url": info.get("url"),
            "landing_url": info.get("descriptionurl") or info.get("url"),
            "creator": artist[:60] or "Wikimedia contributor",
            "license": lic,
            "title": (page.get("title") or query).replace("File:", ""),
            "width": w,
            "height": h,
            "provider": "wikimedia",
        })
    return out


def record_attribution(out_dir: Path, entry: dict) -> None:
    attr_path = out_dir / "attribution.json"
    items = []
    if attr_path.exists():
        try:
            loaded = json.loads(attr_path.read_text(encoding="utf-8"))
            if isinstance(loaded, list):
                items = [x for x in loaded if x.get("file") != entry["file"]]
        except Exception:
            items = []
    items.append(entry)
    attr_path.write_text(json.dumps(items, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser(description="Fetch a free landscape photo with attribution metadata.")
    ap.add_argument("--query", help="Search keywords for Openverse / Wikimedia Commons")
    ap.add_argument("--url", help="Direct image URL when already chosen")
    ap.add_argument("--credit", default="Photo contributor", help="Creator credit when using --url")
    ap.add_argument("--license", default="Public / Permitted", help="License label when using --url")
    ap.add_argument("--out-dir", required=True, help="Output asset directory")
    ap.add_argument("--name", default="opening", help="Base filename (without extension)")
    args = ap.parse_args()

    if not args.query and not args.url:
        ap.error("Provide --query or --url")

    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    candidates = []
    if args.url:
        candidates.append({
            "url": args.url,
            "landing_url": args.url,
            "creator": args.credit,
            "license": args.license,
            "title": args.name,
            "width": 0,
            "height": 0,
            "provider": "direct-url",
        })
    else:
        for fn in (search_openverse, search_wikimedia):
            try:
                candidates.extend(fn(args.query))
            except Exception as exc:
                print(f"warn: search failed ({exc})", file=sys.stderr)
            if candidates:
                break

    for cand in candidates:
        try:
            data, ctype = http_get(cand["url"], timeout=15)
            ext = detect_ext(data, ctype, cand["url"])
            if not ext or len(data) < 8192:
                continue
            dest = out_dir / f"{args.name}{ext}"
            dest.write_bytes(data)
            entry = {
                "file": dest.name,
                "path": str(dest),
                "query": args.query or "",
                "source_url": cand["url"],
                "landing_url": cand["landing_url"],
                "creator": cand["creator"],
                "license": cand["license"],
                "provider": cand["provider"],
                "width": cand["width"],
                "height": cand["height"],
                "credit_line": f"Photo: {cand['creator']} ({cand['license']})",
            }
            record_attribution(out_dir, entry)
            print(json.dumps(entry, indent=2))
            return 0
        except Exception as exc:
            print(f"warn: download failed ({cand['url']}): {exc}", file=sys.stderr)
            continue

    print("error: no usable landscape image downloaded", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
