"""sheet_fetch.py — the morning copy of Moshe's "hot stocks" sheet tab (asked 2026-12-21).

Moshe is only a viewer of the sheet, so GitHub cannot open it. Instead a small Google Apps Script in HIS account
(tools/apps-script/morning-sheet.gs, deployed as a web app) reads the tab and returns it as JSON; this script fetches that JSON
every morning (.github/workflows/morning-sheet.yml, ~06:30 Israel) and stores it in data/morning/sheet.json, which assets/morning.js
draws as a table under "בוקר טוב, מניות חמות". The web-app address is in data/morning/config.json ({"url": "..."}).
Status: ok / no-url (not set up yet) / error. An empty tab is a normal result (nothing hot today). The previous good copy is kept on errors.
"""
import hashlib
import json
import os
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "morning")


def read(name):
    try:
        with open(os.path.join(OUT, name), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def valid(g):
    """The grid from the Apps Script must look like a grid; never publish anything else."""
    return (isinstance(g, dict) and g.get("ok") is True and isinstance(g.get("cells"), list) and g["cells"] and isinstance(g.get("cols"), list)
            and isinstance(g.get("rows"), list) and all(isinstance(r, list) for r in g["cells"]))


def build(old, grid, now_ms, status):
    """-> the new sheet.json document. Keeps the old grid when the fetch failed; changed_ts moves only when the content changed."""
    doc = dict(old) if old else {}
    doc["ts"], doc["status"] = now_ms, status
    if status == "ok":
        core = {k: grid[k] for k in ("cols", "rows", "merges", "cells")}
        h = hashlib.sha256(json.dumps(core, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
        if h != old.get("hash"):
            doc["changed_ts"] = now_ms
        doc.update(hash=h, title=grid.get("title"), tab=grid.get("tab"), grid=core)
    return doc


def main():
    os.makedirs(OUT, exist_ok=True)
    old = read("sheet.json")
    now = int(time.time() * 1000)
    url = (read("config.json") or {}).get("url")
    status, grid = "no-url", None
    if url and url.startswith("https://script.google.com/"):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "btc-charts-morning/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                grid = json.loads(r.read().decode("utf-8"))
            status = "ok" if valid(grid) else "error"
            if status == "error":
                print("sheet_fetch: unexpected answer:", str(grid)[:200], file=sys.stderr)
        except Exception as e:  # noqa: BLE001
            print(f"sheet_fetch: {e}", file=sys.stderr)
            status = "error"
    doc = build(old, grid, now, status)
    with open(os.path.join(OUT, "sheet.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print({k: v for k, v in doc.items() if k != "grid"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
