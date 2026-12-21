"""sheet_fetch.py — the morning copy of Moshe's "hot stocks" sheet tab (asked 2026-12-21).

Moshe is only a viewer of the sheet, so GitHub cannot open it. Instead a small Google Apps Script in HIS account
(tools/apps-script/morning-sheet.gs, deployed as a web app) reads the tab and returns it as JSON; this script fetches that JSON
every morning (.github/workflows/morning-sheet.yml, ~06:30 Israel) and stores it in data/morning/sheet.json, which assets/morning.js
draws as a table under "בוקר טוב, מניות חמות". The web-app address is in data/morning/config.json ({"url": "..."}).
Once a day (first successful run between 06:00 and 18:00 Israel) the "morning report" decides if there is an update: it compares the
message, the stock list (side + symbol) and the time-added values with the previous report. Prices are live formulas and dates on top
may be =TODAY(), so neither counts. `due=1` in GITHUB_OUTPUT tells the workflow to e-mail (scripts/morning_mail.py).
Status: ok / no-url (not set up yet) / error. An empty tab is a normal result (nothing hot today). The previous good copy is kept on errors.
"""
import datetime as dt
import hashlib
import json
import os
import re
import sys
import time
import urllib.request
from zoneinfo import ZoneInfo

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


DATE = re.compile(r"^\s*\d{1,2}[./]\d{1,2}([./]\d{2,4})?\s*$")


def content(grid):
    """-> (message texts, stock rows) of the tab: the parts that only change when the sheet's owner updates it."""
    cells = grid.get("cells") or []
    if not cells:
        return [], []
    text = lambda c: "" if c.get("cb") else str(c.get("v") or "").strip()
    head = [text(c) for c in cells[0]]
    sym = head.index("Symbol") if "Symbol" in head else 4
    added = head.index("Time Added") if "Time Added" in head else None
    first = next((r for r, line in enumerate(cells) if any(c.get("cb") for c in line)), len(cells))
    message = [text(c) for line in cells[1:first] for c in line if text(c) and not DATE.match(text(c)) and text(c) not in ("V", "VV", "Opt")]
    stocks = []
    for line in cells[first:]:
        if sym < len(line) and text(line[sym]):
            stocks.append([text(line[sym - 1]), text(line[sym]), text(line[added]) if added is not None and added < len(line) else ""])
    return message, stocks


def report(doc, now_ms):
    """Updates the update/report fields of a freshly read doc in place; -> True when the morning e-mail is due."""
    message, stocks = content(doc["grid"])
    sig = hashlib.sha256(json.dumps([message, sorted(stocks)], ensure_ascii=False).encode()).hexdigest()[:16]
    if sig != doc.get("sig"):
        doc["upd_ts"] = now_ms
    doc["sig"], doc["count"], doc["empty"] = sig, len(stocks), not (message or stocks)
    doc.setdefault("rep_sig", sig)  # very first run: the baseline for tomorrow
    local = dt.datetime.fromtimestamp(now_ms / 1000, ZoneInfo("Asia/Jerusalem"))
    today = local.date().isoformat()
    if not 6 <= local.hour < 18:
        return False
    if doc.get("rep_day") != today:
        doc["fresh"] = sig != doc["rep_sig"]
        doc["rep_day"], doc["rep_sig"] = today, sig
    return doc.get("mailed_day") != today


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
    due = status == "ok" and report(doc, now)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as f:
            f.write(f"due={int(due)}\n")
    with open(os.path.join(OUT, "sheet.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print({k: v for k, v in doc.items() if k != "grid"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
