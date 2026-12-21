"""sheet_shot.py — the morning screenshot of Moshe's "hot stocks" Google Sheet (asked 2026-12-21).

Runs on GitHub every morning (.github/workflows/morning-sheet.yml, about 06:30 Israel time), with no computer and no Claude involved.
Opens ONE tab of the sheet in a headless browser, takes a screenshot and writes data/morning/sheet.png + sheet.json, which the home page
shows under "בוקר טוב, מניות חמות". The sheet must be viewable by "anyone with the link" (Share -> General access -> Anyone with the link
-> Viewer): a browser on GitHub is not signed in to Google, and the script never types a password. If Google asks for a sign-in,
the status is "need-access" and the page says so (the old picture stays). An empty tab is a valid picture: nothing hot today.
"""
import hashlib
import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "morning")
SHEET = "1LPmHcs8poJTTMxtkiMVZDXmidM-5GEE86TWYx5PghyU"
GID = "1139069919"
URL = f"https://docs.google.com/spreadsheets/d/{SHEET}/edit?gid={GID}&rm=minimal"
BLOCK = ("accounts.google.com", "ServiceLogin", "signin")
BLOCK_TEXT = ("You need access", "Request access", "Sign in", "נדרשת גישה", "בקשת גישה", "כניסה")


def status_of(url, text):
    """'need-access' when Google shows a sign-in or access-request page, else 'ok'. Pure, tested."""
    if any(b in url for b in BLOCK):
        return "need-access"
    head = (text or "")[:600]
    if any(b in head for b in BLOCK_TEXT) and "docs.google.com/spreadsheets" not in url.split("?")[0].replace("/edit", "x"):
        return "need-access"
    if any(b in head for b in ("You need access", "Request access", "נדרשת גישה", "בקשת גישה")):
        return "need-access"
    return "ok"


def read_json():
    try:
        with open(os.path.join(OUT, "sheet.json"), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def main():
    from playwright.sync_api import sync_playwright
    os.makedirs(OUT, exist_ok=True)
    old = read_json()
    now = int(time.time() * 1000)
    doc = {"ts": now, "status": "error", "changed_ts": old.get("changed_ts"), "hash": old.get("hash"), "has_image": os.path.exists(os.path.join(OUT, "sheet.png"))}
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_context(viewport={"width": 1500, "height": 860}, locale="he-IL", timezone_id="Asia/Jerusalem").new_page()
            pg.goto(URL, wait_until="domcontentloaded", timeout=60000)
            pg.wait_for_timeout(12000)  # the grid is drawn by script after the page loads
            text = pg.inner_text("body") if pg.query_selector("body") else ""
            st = status_of(pg.url, text)
            doc["status"] = st
            if st == "ok":
                tmp = os.path.join(OUT, "sheet.tmp.png")
                pg.screenshot(path=tmp)
                with open(tmp, "rb") as f:
                    raw = f.read()
                os.replace(tmp, os.path.join(OUT, "sheet.png"))
                h = hashlib.sha256(raw).hexdigest()[:16]
                if h != old.get("hash"):
                    doc["changed_ts"] = now
                doc["hash"], doc["has_image"] = h, True
            b.close()
    except Exception as e:  # noqa: BLE001
        print(f"sheet_shot: {e}", file=sys.stderr)
        doc["status"] = "error"
    with open(os.path.join(OUT, "sheet.json"), "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False)
    print(doc)
    return 0


if __name__ == "__main__":
    sys.exit(main())
