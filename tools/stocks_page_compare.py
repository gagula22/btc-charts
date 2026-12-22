"""tools/stocks_page_compare.py — did a change to stocks.html damage anything that was already there? (Moshe's condition for every addition)

Opens the page of a git ref (default origin/main) and the page of the working tree side by side, on the SAME data, at 1366 and 390 px, and
compares the texts of every existing part; then opens the new page without data/stockmarket.json, which must look like the plain page.
TradingView is blocked in the sandbox, so its scripts are replaced by a stub. Needs: pip install playwright (Chromium is already there).
    python3 tools/stocks_page_compare.py [ref]      -> prints every part as same / DIFF; a planned change shows as DIFF and is judged by eye
"""
import functools
import http.server
import os
import shutil
import subprocess
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUB = """(function(){var s=document.currentScript,c=JSON.parse(s.text),b=s.parentNode.querySelector('.tradingview-widget-container__widget');
b.innerHTML='<div>TV '+(c.symbol||'table '+c.symbolsGroups[0].symbols.map(x=>x.name).join(','))+'</div>'})()"""
TILES = """[...document.querySelectorAll('.sx-tile')].filter(t=>t.querySelector('.sx-big')).map(t=>t.dataset.s+'|'+t.querySelector('.sx-h').innerText+'|'+t.querySelector('.sx-big').innerText+'|'+t.querySelector('.sx-vs').innerText)"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(folder):
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]


def page(b, w, port, bare=False):
    g = b.new_page(viewport={"width": w, "height": 1000})
    g.errs = []
    g.on("pageerror", lambda e: g.errs.append(str(e)[:200]))
    g.route("**/s3.tradingview.com/**", lambda r: r.fulfill(body=STUB, content_type="text/javascript"))
    if bare:
        g.route("**/data/stockmarket.json*", lambda r: r.fulfill(status=404, body=""))
    g.goto(f"http://127.0.0.1:{port}/stocks.html", wait_until="domcontentloaded")
    g.wait_for_selector(".sx-tile")
    g.wait_for_timeout(1500)
    return g


def snap(g):
    t = lambda s: g.locator(s).first.inner_text() if g.locator(s).count() else None  # noqa: E731
    o = {"tiles": g.evaluate(TILES), "market cards": t(".mk-g"), "first box": t(".mk-b"), "second box": t(".mk-b2"), "look-back": t("#ar"), "menu": t(".sitenav"), "footer": t("#sx-foot"), "period": t("#sx-per")}
    g.locator(".sx-tile").nth(1).click()
    g.wait_for_timeout(500)
    for s in (".sx-ph h2", ".sx-order", ".sx-rl", ".sx-pick", ".sx-help", ".sx-quotes", ".sx-col", ".sx-pages"):
        o["panel " + s] = t(".sx-panel " + s)
    g.locator(".sx-pick button").first.click()
    g.wait_for_timeout(600)
    o["chart"] = t(".sx-here")
    g.select_option("#sx-order", "high")
    g.wait_for_timeout(300)
    o["sorted"] = t(".sx-pick")
    g.fill("#sx-q", "NVDA")
    g.wait_for_timeout(800)
    o["search"] = t(".sx-pick")
    return o


def main():
    ref, tmp = (sys.argv[1:] or ["origin/main"])[0], tempfile.mkdtemp()
    old, new = os.path.join(tmp, "old"), os.path.join(tmp, "new")
    for d in (old, new):
        os.makedirs(d)
    tar = subprocess.Popen(["git", "-C", ROOT, "archive", ref, "stocks.html", "assets"], stdout=subprocess.PIPE)
    subprocess.run(["tar", "x", "-C", old], stdin=tar.stdout, check=True)
    shutil.copy(os.path.join(ROOT, "stocks.html"), new)
    shutil.copytree(os.path.join(ROOT, "assets"), os.path.join(new, "assets"))
    for d in (old, new):  # the same data for both, or every update of the numbers would look like a difference
        os.makedirs(os.path.join(d, "data"))
        for f in os.listdir(os.path.join(ROOT, "data")):
            if f.startswith("stock") and f.endswith(".json"):
                shutil.copy(os.path.join(ROOT, "data", f), os.path.join(d, "data"))
    p_old, p_new, bad = serve(old), serve(new), 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for w in (1366, 390):
            a, c, x = page(b, w, p_old), page(b, w, p_new), page(b, w, p_new, True)
            A, C = snap(a), snap(c)
            for k in A:
                same = A[k] == C[k]
                bad += not same
                print(w, "same" if same else "DIFF", k)
            wide = c.evaluate("document.documentElement.scrollWidth-innerWidth")
            print(w, "errors:", a.errs, c.errs, "| without stockmarket.json: errors", x.errs, "extra parts", x.locator(".mk-b, .sx-com, .sx-ripe").count(), "| wider than the screen by", wide)
            bad += len(c.errs) + len(x.errs) + (wide > 0)
        b.close()
    shutil.rmtree(tmp)
    print("OK — nothing that existed has changed" if not bad else f"{bad} differences: look at each one")


if __name__ == "__main__":
    main()
