"""morning_mail.py — the 06:30 e-mail of the "בוקר טוב, מניות חמות" strip (asked by Moshe 2026-12-21).

`shot`: draws the home page strip opened, with Chromium, into data/morning/mail.png (the same table the site shows).
`send`: opens a GitHub issue that mentions the owner (GitHub e-mails it, like the other site mails): the picture plus the sheet link,
or "אין עדכון היום" plus the link. Under it: the "מניות אחרי סינון" report (scripts/stock_mail.py). Run by .github/workflows/morning-sheet.yml after scripts/sheet_fetch.py. TEST_MAIL=true marks a
test and does not count as today's e-mail. Issues are left open (closing sends a second e-mail).
"""
import datetime as dt
import functools
import http.server
import json
import os
import subprocess
import sys
import threading
import urllib.request
from zoneinfo import ZoneInfo

import stock_mail

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "data", "morning", "sheet.json")
PNG = os.path.join(ROOT, "data", "morning", "mail.png")
SHEET = "https://docs.google.com/spreadsheets/d/1LPmHcs8poJTTMxtkiMVZDXmidM-5GEE86TWYx5PghyU/edit?gid=1139069919#gid=1139069919"
SITE = "https://gagula22.github.io/btc-charts/"


def load():
    with open(DOC, encoding="utf-8") as f:
        return json.load(f)


def shot():
    from PIL import Image
    from playwright.sync_api import sync_playwright

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 900})
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        page.goto(base + "index.html")
        page.click("#morning .mn-toggle")
        # keep only the strip, so no sticky bar of the page covers it
        page.evaluate("() => { const el = document.getElementById('morning'); document.body.replaceChildren(el); window.dispatchEvent(new Event('resize')); }")
        page.wait_for_timeout(500)
        page.locator("#morning").screenshot(path=PNG)
        browser.close()
    srv.shutdown()
    Image.open(PNG).convert("RGB").quantize(128).save(PNG)


def message(doc, image_url, test):
    """-> (title, body) of the e-mail."""
    today = dt.datetime.now(ZoneInfo("Asia/Jerusalem")).strftime("%d.%m.%Y")
    title = ("בדיקה: " if test else "") + f"☀️ בוקר טוב, מניות חמות {today}"
    if doc.get("empty"):
        body = ["## אין מניות חמות היום"]
    elif doc.get("fresh") is False and not test:
        body = ["## אין עדכון היום"]
    else:
        body = [f"![טבלת המניות]({image_url})"]
    body += ["", f"[פתח את הגיליון]({SHEET}) · [לאתר]({SITE}#morning)", *stock_mail.lines(), "", "_לא ייעוץ השקעות._"]
    return title, "\n".join(body)


def send():
    test = os.environ.get("TEST_MAIL") == "true"
    doc = load()
    repo, token = os.environ["GITHUB_REPOSITORY"], os.environ["GITHUB_TOKEN"]
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    title, body = message(doc, f"https://raw.githubusercontent.com/{repo}/{sha}/data/morning/mail.png", test)
    body += f"\n\n<sub>@{os.environ.get('GITHUB_REPOSITORY_OWNER') or 'gagula22'}</sub>"
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}/issues", data=json.dumps({"title": title, "body": body}).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "btc-charts-morning"})
    with urllib.request.urlopen(req, timeout=30) as r:
        print("sent: issue", json.loads(r.read())["number"])
    if not test:
        doc["mailed_day"] = doc.get("rep_day")
        with open(DOC, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    {"shot": shot, "send": send}[sys.argv[1]]()
