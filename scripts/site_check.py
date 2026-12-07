"""Site check (2026-12-07): open every chart of the site in a real browser and fail if one shows no data.

Why: on 2026-12-03 a code change left 12 on-chain charts showing "data not available yet" for days while the
data itself was fine. The data-health check (check_health.py) cannot see that, so this check renders the site.

Run: python scripts/site_check.py [ASSET ...]   (default: BTC ETH SOL BNB)
  * serves the repo on localhost and answers the site's data requests from the local data/ folder
  * for each asset, opens every chart page (#c-<id>) and records: "no data" message, nothing drawn, JS errors
  * charts whose data comes live from exchanges in the visitor's browser are skipped (CI cannot reach them)
With GITHUB_TOKEN set, opens / comments on / closes a GitHub issue (GitHub emails the repository owner).
Exit code 1 when something is broken.
"""
import asyncio
import functools
import http.server
import json
import os
import sys
import threading
import urllib.request
from datetime import datetime, timezone

from playwright.async_api import async_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(REPO, "data")
PORT = 8799
# browser-side live feeds (exchanges) and pure input forms: not checkable from CI
SKIP = {"liqheat", "cbprem", "leverage", "funding", "dca", "roicalc", "plcalc", "riskdca", "exitplan", "weekday"}


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass
    h = functools.partial(Quiet, directory=REPO)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()


async def check_asset(b, asset):
    pg = await b.new_page(viewport={"width": 1300, "height": 900})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))

    async def route(r):
        u = r.request.url
        if "/data/" in u and ("raw.githubusercontent.com" in u or "github.io" in u or "jsdelivr" in u):
            fn = u.split("/data/")[1].split("?")[0]
            path = os.path.join(DATA, fn)
            if os.path.exists(path):
                return await r.fulfill(path=path, content_type="application/json")
            return await r.fulfill(status=404, body="")
        if u.startswith(f"http://127.0.0.1:{PORT}"):
            return await r.continue_()
        return await r.abort()

    await pg.route("**/*", route)
    await pg.add_init_script(f"localStorage.setItem('btc-charts-lang','he');localStorage.setItem('btc-charts-cy-asset','{asset}')")
    await pg.goto(f"http://127.0.0.1:{PORT}/index.html")
    await pg.wait_for_timeout(8000)
    ids = await pg.evaluate("[...new Set([...document.querySelectorAll('a[href^=\"#c-\"]')].map(a=>a.getAttribute('href').slice(3)))]")
    bad = []
    for sid in ids:
        if sid in SKIP:
            continue
        errs.clear()
        await pg.evaluate(f"location.hash='#c-{sid}'")
        await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""(()=>{const m=document.querySelector('main')||document.body, t=m.innerText;
          const nod=t.includes('עוד לא זמינים')||t.includes('not available yet');
          const drawn=[...m.querySelectorAll('.js-plotly-plot, .tv-lightweight-charts, canvas, table, .rk-now')].filter(e=>e.getBoundingClientRect().height>40).length;
          return {nod, drawn}})()""")
        if r["nod"] or not r["drawn"] or errs:
            bad.append({"id": sid, "asset": asset, "no_data": r["nod"], "drawn": r["drawn"], "errors": errs[:2]})
    await pg.close()
    return len(ids), bad


def gh(method, path, body=None):
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        return None
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", "User-Agent": "btc-charts-site-check"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode() or "null")


TITLE = "⚠ בדיקת אתר: גרפים בלי נתונים / site check: charts without data"


def alert(bad):
    """Keep one open issue while charts are broken (found by title, so no state file is needed)."""
    try:
        issues = gh("GET", "/issues?state=open&per_page=100") or []
        cur = next((x for x in issues if x.get("title") == TITLE), None)
        if bad:
            body = ("גרפים באתר לא מציגים נתונים / Charts on the site show no data:\n\n" +
                    "\n".join(f"- **{x['id']}** ({x['asset']}): " + ("no-data message" if x["no_data"] else "nothing drawn") + (f"; JS error: {x['errors'][0]}" if x["errors"] else "") for x in bad) +
                    "\n\nhttps://gagula22.github.io/btc-charts/")
            if cur:
                gh("POST", f"/issues/{cur['number']}/comments", {"body": body})
            else:
                gh("POST", "/issues", {"title": TITLE, "body": body})
        elif cur:
            gh("POST", f"/issues/{cur['number']}/comments", {"body": "✅ כל הגרפים מציגים נתונים שוב / all charts render again"})
            gh("PATCH", f"/issues/{cur['number']}", {"state": "closed"})
    except Exception as e:  # noqa: BLE001
        print(f"alert failed: {e}", file=sys.stderr)


async def main(assets):
    serve()
    out = {"checked": datetime.now(timezone.utc).isoformat(timespec="seconds"), "assets": {}, "bad": []}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"], **({"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}))
        for a in assets:
            n, bad = await check_asset(b, a)
            out["assets"][a] = n
            out["bad"] += bad
            print(f"{a}: {n} charts, {len(bad)} broken" + "".join(f"\n  BROKEN {x['id']}: {x}" for x in bad))
        await b.close()
    alert(out["bad"])
    print(json.dumps({k: v for k, v in out.items() if k != "bad"}))
    return 1 if out["bad"] else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:] or ["BTC", "ETH", "SOL", "BNB"])))
