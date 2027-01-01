"""Daily alerts e-mail (Moshe, 2026-12-08): runs the site's own alert logic in a headless browser, even when nobody has the site open.

Every run (GitHub Actions, every 3 hours + 17:00/18:00 UTC):
  1. serves the repo locally, injects the last saved alert state (data/alerts/state.json) into localStorage,
  2. opens index.html, which computes the snapshot + Cowen board + cycle values and runs every alert check,
  3. reads the alerts that fired (localStorage alerts-log-v1) and the new state, saves both under data/alerts/.
At 07:00 Israel time (first run at or after 07:00 that has not sent today; Moshe 2026-12-09, was 20:00) it e-mails ONE
summary of all alerts since the previous e-mail, titled "סיכום אחרון של קריפטו מאתר שלי", by opening a GitHub issue that
@mentions the owner. On Monday at 07:00 a SECOND, separate e-mail "סיכום קריפטו שבועי מאתר שלי" carries the weekly
summary (also written to weekly.html on the site and announced in the site's bell).

Usage: python scripts/alerts_run.py [--force-email] [--force-weekly]
"""
import datetime as dt
import functools
import http.server
import json
import os
import re
import socketserver
import sys
import threading
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import analyst  # noqa: E402
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
ADIR = os.path.join(DATA, "alerts")
STATE, LOG, META, CLOG = (os.path.join(ADIR, n) for n in ("state.json", "log.json", "meta.json", "conclusions.json"))
SITE = "https://gagula22.github.io/btc-charts/"
PORT = 8799
IL = ZoneInfo("Asia/Jerusalem")
TIER = {"stage": 1, "riskstep": 1, "floors": 1, "bull": 1, "capit": 1, "endcap": 1, "inv": 1,
        "valx": 2, "cycletime": 2, "flows": 2, "macro": 2, "breadth": 2, "biasd": 2, "squeeze": 2, "macrocal": 2,
        "fng": 3, "bias4h": 3, "videos": 3, "weekly": 3}
HZ = {"stage": "L1", "riskstep": "L2", "valx": "L3", "floors": "L4", "bull": "L5", "cycletime": "L6",
      "capit": "M1", "endcap": "M2", "flows": "M3", "macro": "M4", "breadth": "M5", "biasd": "M6",
      "inv": "S1", "squeeze": "S2", "fng": "S3", "macrocal": "S4", "bias4h": "S5"}


def jload(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def jsave(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    socketserver.TCPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def run_site(state):
    """Open the home page headless with the saved alert state; return (new alerts, new state, summary)."""
    from playwright.sync_api import sync_playwright
    srv = serve()
    vids = list((jload(os.path.join(ROOT, "videos", "state.json"), {}).get("done") or {}).keys())
    init = ("localStorage.setItem('btc-charts-lang','he');"
            f"localStorage.setItem('alerts-state-v1', {json.dumps(json.dumps(state))});"
            "localStorage.setItem('alerts-log-v1','[]');"
            f"localStorage.setItem('btc-charts-videos-seen-v2', {json.dumps(json.dumps(vids))});")
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            pg = b.new_page(viewport={"width": 1300, "height": 1000})
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))

            mock = None
            if os.environ.get("ALERTS_MOCK"):  # local testing only: a file with def handle(route, url) -> bool
                import importlib.util
                spec = importlib.util.spec_from_file_location("alerts_mock", os.environ["ALERTS_MOCK"])
                mock = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mock)

            def route(r):
                u = r.request.url
                if mock and mock.handle(r, u):
                    return None
                if "/data/" in u and ("raw.githubusercontent.com" in u or "github.io" in u or "jsdelivr" in u):
                    fn = u.split("/data/")[1].split("?")[0]
                    path = os.path.join(DATA, fn)
                    return r.fulfill(path=path, content_type="application/json") if os.path.exists(path) else r.fulfill(status=404, body="")
                if u.startswith("https://api.binance.com/"):  # US runners get 451 from api.binance.com; the public mirror serves the same spot data
                    try:
                        resp = r.fetch(url=u.replace("https://api.binance.com/", "https://data-api.binance.vision/"))
                        return r.fulfill(response=resp)
                    except Exception:  # noqa: BLE001
                        return r.abort()
                return r.continue_()
            pg.route("**/*", route)
            pg.add_init_script(init)
            pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded", timeout=90000)
            pg.wait_for_timeout(60000)  # snapshot, Cowen board and the cards need ~20–40 s on a runner
            log = pg.evaluate("JSON.parse(localStorage.getItem('alerts-log-v1')||'[]')")
            new_state = pg.evaluate("JSON.parse(localStorage.getItem('alerts-state-v1')||'{}')")
            summ = pg.evaluate("window.SiteAlertsSummary ? window.SiteAlertsSummary() : null")
            b.close()
            if errs:
                print("page errors:", errs[:5], file=sys.stderr)
            return log, new_state, summ
    finally:
        srv.shutdown()
        srv.server_close()


def gh(method, path, body=None):
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        print("no GITHUB_TOKEN/GITHUB_REPOSITORY: e-mail skipped", file=sys.stderr)
        return None
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}{path}", data=json.dumps(body).encode() if body else None, method=method,
                                 headers={"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", "Content-Type": "application/json", "User-Agent": "btc-charts-alerts"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or b"null")


def il(ts):
    return dt.datetime.fromtimestamp(ts / 1000, IL).strftime("%d.%m %H:%M")


def fmt_alert(q):
    star = "⭐ " if TIER.get(q.get("item"), 2) == 1 else ""
    tag = HZ.get(q.get("item"), "")
    link = q.get("link") or ""
    url = (SITE + link) if link and not link.startswith("http") else link
    out = f"- {star}**{q.get('title', '')}** ({tag + ' · ' if tag else ''}{il(q['t'])})  \n  {q.get('body', '')}"
    if q.get("expl"):
        out += f"  \n  _{q['expl']}_"
    for sec in q.get("deep") or []:  # expanded explanation (2026-12-08): what it is, the wider picture, what to watch, what to do
        if isinstance(sec, (list, tuple)) and len(sec) == 2:
            out += f"  \n  **{sec[0]}:** {sec[1]}"
    if url:
        out += f"  \n  [{q.get('where') or 'באתר'} ›]({url})"
    return out


MAX_BODY = 60000  # GitHub refuses an issue body over 65,536 characters (HTTP 422); keep a safety margin


def fit_alerts(head, crit, rest, tail, page_url):
    """The e-mail body (lines) with the alert list shortened until it fits MAX_BODY (Moshe 2026-01-01: the weekly
    e-mail failed with HTTP 422 on 21.12 and 28.12 because 80-95 alerts in full were about 120,000 characters).
    Step 1 everything in full; step 2 regular alerts as one short line each; step 3 critical alerts short too;
    step 4 keep the newest short lines that fit and say how many more are on the site page. The site page keeps all."""
    def short(q):
        star = "⭐ " if TIER.get(q.get("item"), 2) == 1 else ""
        tag = HZ.get(q.get("item"), "")
        return f"- {star}**{q.get('title', '')}** ({tag + ' · ' if tag else ''}{il(q['t'])})"

    def build(cf, rf, keep=None):
        c, r = list(reversed(crit)), list(reversed(rest))  # newest first
        out, left = [], 0
        if keep is not None:
            left = max(0, len(c) + len(r) - keep)
            c, r = c[:keep], r[:max(0, keep - len(c))]
        if c:
            out += ["### ⭐ קריטיות", *(cf(q) for q in c)]
        if r:
            out += ["### רגילות ומידע", *(rf(q) for q in r)]
        if left:
            out.append(f"_ועוד {left} התראות ישנות יותר. הרשימה המלאה, עם כל ההסברים, בדף באתר: [לפתיחה ›]({page_url})_")
        return head + out + tail

    def size(lines):
        return len("\n".join(lines)) + 40  # + the @mention line added by send()

    note = f"_הרשימה קוצרה כדי שהמייל ייכנס למגבלת האורך של GitHub. כל ההסברים המלאים בדף באתר: [לפתיחה ›]({page_url})_"
    body = build(fmt_alert, fmt_alert)
    if size(body) <= MAX_BODY:
        return body
    head = head + [note]
    for cf, rf in ((fmt_alert, short), (short, short)):
        body = build(cf, rf)
        if size(body) <= MAX_BODY:
            return body
    n = len(crit) + len(rest)
    while n > 0:
        n = max(0, n - max(1, n // 10))
        body = build(short, short, keep=n)
        if size(body) <= MAX_BODY:
            return body
    return build(short, short, keep=0)


def summary_md(summ):
    if not summ:
        return ""
    lines = [f"**מחיר ביטקוין:** ${summ['p']:,.0f} · **מדד הסיכון:** {summ['rs']:.2f} · **סיכון און-צ'יין:** {summ['ro']:.2f}",
             f"**תנאי התחתית של כהן:** {summ['met']}/{summ['all']} · מחיר ממומש ${summ['rp']:,.0f} · מאוזן ${summ['bal']:,.0f}"]
    if summ.get("bias"):
        nm = {"h4": "4 שעות", "d1": "יומי", "w1": "שבועי"}
        lines.append("**תמונת מצב:** " + " · ".join(f"{nm.get(b['tf'], b['tf'])}: {b['name']}" for b in summ["bias"]))
    rows = [r for r in summ.get("rows", []) if r.get("met") is not None]
    lines.append("")
    lines.append("| מדד | עכשיו | תנאי תחתית |\n|---|---|---|\n" + "\n".join(f"| {r['name']} | {r['now']} | {'✔ כן' if r['met'] else '✘ עוד לא'} |" for r in rows))
    return "\n".join(lines)


NH_ORDER = ["ATH", "52W", "6M", "3M", "1M"]
NH_NAME = {"ATH": "כל הזמנים", "52W": "52 שבועות", "6M": "6 חודשים", "3M": "3 חודשים", "1M": "חודש"}


def newhighs_md(now_ts, max_coins=30):
    """One line for the 07:00 mail (Moshe 2026-12-16): the coins of the top 100 that made a new high (1M / 3M / 6M / 52W /
    all time) in the last 24 hours, each with every criterion it met, highest first. From data/newhighs.json."""
    try:
        j = jload(os.path.join(ROOT, "data", "newhighs.json"), {})
        ev = [e for e in j.get("events", []) if e.get("t", 0) >= (now_ts - 86400) * 1000]
    except Exception:  # noqa: BLE001
        return []
    by = {}
    for e in ev:
        by.setdefault(e["sym"], set()).add(e["crit"])
    if not by:
        return ["", "## 🚀 שיאים חדשים ב-24 השעות האחרונות", "אף מטבע מ-100 הגדולים לא עשה שיא חדש (חודש עד כל הזמנים)."]
    syms = sorted(by, key=lambda x: min(NH_ORDER.index(c) for c in by[x]))
    part = [f"**{x}** ({', '.join(NH_NAME[c] for c in NH_ORDER if c in by[x])})" for x in syms[:max_coins]]
    more = f" · ועוד {len(syms) - max_coins}" if len(syms) > max_coins else ""
    return ["", "## 🚀 שיאים חדשים ב-24 השעות האחרונות",
            " · ".join(part) + more + f" · [לטבלה המלאה ›]({SITE}alts.html#newhighs)"]


def concl_html(lines, daily=False):
    """The weekly conclusion (markdown lines) as a simple HTML box for weekly.html."""
    import html as H, re as _re
    out = []
    for ln in (lines or [])[1:]:
        if not ln.strip():
            continue
        if ln.startswith("### "):
            out.append("<h3>" + H.escape(ln[4:]) + "</h3>"); continue
        t = H.escape(ln.lstrip("- "))
        t = _re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t); t = _re.sub(r"_(.+)_$", r"<i>\1</i>", t)
        out.append(("<li>" if ln.startswith("- ") else "<p>") + t + ("</li>" if ln.startswith("- ") else "</p>"))
    return '<div class="box" style="background:#fde7ef"><h2>🧭 המסקנה של ' + ('היום' if daily else 'השבוע') + '</h2>' + "".join(out).replace("</p><li>", "</p><ul><li>").replace("</li><p>", "</li></ul><p>") + "</div>"


def weekly_page(entries, summ, now, kind="weekly", concl=None):
    """weekly.html / alerts/<date>.html: the alerts (newest first) + the Cowen board summary, as a readable HTML page."""
    import html as H
    rows = "".join(f"<li class='t{TIER.get(q.get('item'), 2)}'><b>{H.escape(q.get('title', ''))}</b> <span class='m'>{HZ.get(q.get('item'), '')} · {il(q['t'])}</span><br>{H.escape(q.get('body', ''))}"
                   + (f"<div class='e'>{H.escape(q.get('expl', ''))}</div>" if q.get("expl") else "") + "</li>" for q in entries) or ("<li>לא היו התראות השבוע.</li>" if kind == "weekly" else "<li>לא היו שינויים במצב היום: אף תנאי לא השתנה.</li>")
    sm = ""
    if summ:
        tr = "".join(f"<tr><td>{H.escape(r['name'])}</td><td>{H.escape(r['now'])}</td><td>{'✔ כן' if r['met'] else '✘ עוד לא'}</td></tr>" for r in summ.get("rows", []) if r.get("met") is not None)
        sm = (f"<p><b>מחיר:</b> ${summ['p']:,.0f} · <b>מדד הסיכון:</b> {summ['rs']:.2f} · <b>תנאי התחתית של כהן:</b> {summ['met']}/{summ['all']}</p>"
              f"<table><thead><tr><th>מדד</th><th>עכשיו</th><th>תנאי תחתית</th></tr></thead><tbody>{tr}</tbody></table>")
    return f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{'הסיכום השבועי' if kind == 'weekly' else 'הסיכום היומי'} · {now:%d.%m.%Y}</title>
<style>body{{font-family:"Rubik","Segoe UI",Arial,sans-serif;background:#f3f4f6;margin:0;color:#1f2937;line-height:1.6}}main{{max-width:980px;margin:24px auto;padding:0 14px}}
.box{{background:#fff;border-radius:12px;padding:14px 18px;box-shadow:0 1px 6px rgba(0,0,0,.06);margin:12px 0}}li{{margin:8px 0}}li.t1 b::before{{content:"⭐ "}}.m{{color:#6b7280;font-size:13px}}.e{{color:#4b5563;font-size:13.5px}}
table{{width:100%;border-collapse:collapse}}td,th{{border-top:1px solid #f1f5f9;padding:6px 8px;text-align:right}}th{{background:#9a3412;color:#fff}}.top a{{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:5px 12px;text-decoration:none;color:#9a3412;margin-left:8px}}</style></head>
<body><main><div class="top"><a href="{"../" if kind != "weekly" else ""}index.html">גרפי ביטקוין</a><a href="{"../" if kind != "weekly" else ""}snapshot.html#cowen">תמונת מצב</a><a href="{"../" if kind != "weekly" else ""}videos/">סיכומי סרטונים</a></div>
<h1>{'📅 הסיכום השבועי' if kind == 'weekly' else '📊 הסיכום היומי'} · {now:%d.%m.%Y}</h1>{concl_html(concl, kind != 'weekly') if concl else ''}<div class="box"><h2>איפה אנחנו עכשיו</h2>{sm}</div>
<div class="box"><h2>{'ההתראות של השבוע' if kind == 'weekly' else 'ההתראות מאז המייל הקודם'}</h2><ol>{rows}</ol></div><p class="m">{'נוצר אוטומטית כל יום שני ב-07:00.' if kind == 'weekly' else 'נוצר אוטומטית כל בוקר ב-07:00.'} לא ייעוץ השקעות.</p></main></body></html>"""


KEEP = 50  # Moshe 2026-12-09: keep only the 50 newest alert e-mails (issues) and daily pages; older ones are deleted


def is_alert_issue(t):
    return t.startswith("🔔") or t.startswith("סיכום אחרון של קריפטו") or t.startswith("סיכום קריפטו שבועי")


def prune():
    """Delete the oldest alert pages (alerts/<date>.html) and alert issues beyond the newest KEEP.
    Deleting an issue needs a token of a repo ADMIN (GraphQL deleteIssue); the workflow's GITHUB_TOKEN is not one, so the
    secret ISSUES_ADMIN_TOKEN (a fine-grained token Moshe creates himself) is used when present."""
    d = os.path.join(ROOT, "alerts")
    if os.path.isdir(d):
        for pat in (r"\d{4}-\d{2}-\d{2}\.html", r"weekly-\d{4}-\d{2}-\d{2}\.html"):
            pages = sorted(f for f in os.listdir(d) if re.fullmatch(pat, f))
            for f in pages[:-KEEP] if len(pages) > KEEP else []:
                os.remove(os.path.join(d, f)); print("removed old page", f)
    tok = os.environ.get("ISSUES_ADMIN_TOKEN")
    repo = os.environ.get("GITHUB_REPOSITORY", "gagula22/btc-charts")
    if not tok:
        print("prune: no ISSUES_ADMIN_TOKEN secret, old alert issues are kept", file=sys.stderr)
        return
    def api(url, body=None):
        req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, method="POST" if body is not None else "GET",
                                     headers={"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", "User-Agent": "btc-charts-alerts"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode() or "null")
    try:
        items = []
        for pg in range(1, 11):
            j = api(f"https://api.github.com/repos/{repo}/issues?state=all&per_page=100&sort=created&direction=desc&page={pg}") or []
            items += [x for x in j if "pull_request" not in x and is_alert_issue(x.get("title", ""))]
            if len(j) < 100:
                break
        for x in items[KEEP:]:  # newest first, so everything after the first KEEP is older
            r = api("https://api.github.com/graphql", {"query": "mutation($id:ID!){deleteIssue(input:{issueId:$id}){clientMutationId}}", "variables": {"id": x["node_id"]}})
            print("deleted issue", x["number"], "" if not (r or {}).get("errors") else r["errors"])
    except Exception as e:  # noqa: BLE001
        print(f"prune failed: {e}", file=sys.stderr)


def alerts_index():
    """alerts/index.html (Moshe 2026-12-09): compact archive. On top two big cards: the newest daily page and the newest weekly
    summary (no scrolling to reach the latest). Below, two tabs (daily / weekly); inside each, one collapsible block per month
    (only the newest month open), entries as small date chips with the weekday, so a long history never becomes a long list."""
    d = os.path.join(ROOT, "alerts")
    days = sorted((f[:-5] for f in os.listdir(d) if re.fullmatch(r"\d{4}-\d{2}-\d{2}\.html", f)), reverse=True)
    weeks = sorted((f[7:-5] for f in os.listdir(d) if re.fullmatch(r"weekly-\d{4}-\d{2}-\d{2}\.html", f)), reverse=True)
    WD = ["שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת", "ראשון"]
    MO = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"]
    def wd(x): return WD[dt.date.fromisoformat(x).weekday()]
    def nice(x): return f"{x[8:10]}.{x[5:7]}.{x[:4]}"
    def months(items, href, empty):
        if not items:
            return f"<p class='empty'>{empty}</p>"
        out, cur, first = [], None, True
        for x in items:
            if x[:7] != cur:
                if cur:
                    out.append("</div></details>")
                cur = x[:7]; n = sum(1 for y in items if y[:7] == cur)
                out.append(f"<details{' open' if first else ''}><summary>{MO[int(x[5:7]) - 1]} {x[:4]} <span>({n})</span></summary><div class='chips'>")
                first = False
            out.append(f"<a class='chip' href='{href(x)}'><b>{x[8:10]}.{x[5:7]}</b><span>{wd(x)}</span></a>")
        out.append("</div></details>")
        return "".join(out)
    if days:
        latest_d = f"<a class='card' href='{days[0]}.html'><span class='k'>📊 הסיכום היומי האחרון</span><b>{nice(days[0])}</b><span>יום {wd(days[0])} · מסקנה + כל ההתראות מאז אתמול</span><span class='go'>לפתיחה ›</span></a>"
    else:
        latest_d = "<div class='card off'><span class='k'>📊 הסיכום היומי האחרון</span><b>—</b><span>עוד אין</span></div>"
    if weeks:
        latest_w = f"<a class='card w' href='weekly-{weeks[0]}.html'><span class='k'>📅 הסיכום השבועי האחרון</span><b>{nice(weeks[0])}</b><span>יום {wd(weeks[0])} · מסקנה לטווח קצר, בינוני וארוך</span><span class='go'>לפתיחה ›</span></a>"
    elif os.path.exists(os.path.join(ROOT, "weekly.html")):
        latest_w = "<a class='card w' href='../weekly.html'><span class='k'>📅 הסיכום השבועי האחרון</span><b>לפתיחה</b><span class='go'>›</span></a>"
    else:
        latest_w = "<div class='card w off'><span class='k'>📅 הסיכום השבועי האחרון</span><b>יום שני, 07:00</b><span>הסיכום הראשון ייווצר ביום שני הקרוב</span></div>"
    latest_a = ""
    try:  # the engine's track record (scripts/track_record.py, 2026-12-15)
        trs = jload(os.path.join(ADIR, "track.json"), {})
        x = (trs.get("layers") or {}).get("m") or {}
        big = f"{x['hit'] * 100:.0f}%" if x.get("n") else "בבנייה"
        sub = f"יומי: צדק {x['ok']} מתוך {x['n']}, יתרון {x['edge'] * 100:+.0f} נק' מול הבסיס" if x.get("n") else "הציון נבנה עם כל מסקנה שמגיע זמן הבדיקה שלה"
        if os.path.exists(os.path.join(d, "accuracy.html")):
            latest_a = f"<a class='card a' href='accuracy.html'><span class='k'>📈 כמה המנוע צדק</span><b>\u2066{big}\u2069</b><span>{sub}</span><span class='go'>לפתיחה ›</span></a>"
    except Exception:  # noqa: BLE001
        latest_a = ""
    html = f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ארכיון ההתראות והסיכומים</title>
<style>body{{font-family:"Rubik","Segoe UI",Arial,sans-serif;background:#f3f4f6;margin:0;color:#1f2937;line-height:1.6}}main{{max-width:980px;margin:24px auto;padding:0 14px}}
.top a{{background:#fff;border:1px solid #e5e7eb;border-radius:8px;padding:5px 12px;text-decoration:none;color:#9a3412;margin-left:8px}}h1{{margin:18px 0 12px}}
.cards{{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}}.card.a{{border-right-color:#15803d;background:#f6fef8}}.card.a b,.card.a .go{{color:#15803d}}
.card{{display:flex;flex-direction:column;gap:2px;background:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 1px 6px rgba(0,0,0,.07);text-decoration:none;color:#1f2937;border-right:6px solid #9a3412}}
.card.w{{border-right-color:#be185d;background:#fff7fa}}.card .k{{font-size:13px;color:#6b7280}}.card b{{font-size:26px;color:#9a3412}}.card.w b{{color:#be185d}}.card .go{{margin-top:6px;font-weight:600;color:#9a3412}}.card.w .go{{color:#be185d}}.card:hover{{box-shadow:0 4px 14px rgba(0,0,0,.12)}}.card.off{{opacity:.75}}
.tabs{{display:flex;gap:6px;margin:22px 0 0}}.tabs button{{font:inherit;border:1px solid #e5e7eb;border-bottom:none;background:#e5e7eb;border-radius:10px 10px 0 0;padding:7px 16px;cursor:pointer;color:#4b5563}}.tabs button.on{{background:#fff;color:#9a3412;font-weight:600}}
.pane{{background:#fff;border-radius:0 12px 12px 12px;padding:10px 16px 14px;box-shadow:0 1px 6px rgba(0,0,0,.06)}}.pane[hidden]{{display:none}}
details{{border-bottom:1px solid #f1f5f9;padding:6px 0}}summary{{cursor:pointer;font-weight:600;padding:4px 0}}summary span{{color:#9ca3af;font-weight:400}}
.chips{{display:flex;flex-wrap:wrap;gap:6px;padding:6px 0 4px}}.chip{{display:flex;flex-direction:column;align-items:center;min-width:62px;padding:5px 8px;border:1px solid #e5e7eb;border-radius:8px;text-decoration:none;color:#1f2937;background:#fafafa}}.chip b{{font-size:14px}}.chip span{{font-size:11.5px;color:#6b7280}}.chip:hover{{border-color:#9a3412;background:#fff7ed}}
.empty{{color:#6b7280}}.m{{color:#6b7280;font-size:13px}}</style></head>
<body><main><div class="top"><a href="../index.html">ראשי</a><a href="../snapshot.html#cowen">תמונת מצב</a><a href="../videos/">סיכומי סרטונים</a></div>
<h1>🔔 ארכיון ההתראות והסיכומים</h1>
<div class="cards">{latest_d}{latest_w}{latest_a}</div>
<div class="tabs"><button class="on" data-p="pd">📊 סיכומים יומיים ({len(days)})</button><button data-p="pw">📅 סיכומים שבועיים ({len(weeks)})</button></div>
<div class="pane" id="pd">{months(days, lambda x: x + ".html", "עוד אין דפים.")}</div>
<div class="pane" id="pw" hidden>{months(weeks, lambda x: "weekly-" + x + ".html", "הסיכום השבועי הראשון ייווצר ביום שני הקרוב ב-07:00.")}</div>
<p class="m">דף התראות חדש נוצר כל בוקר ב-07:00 וסיכום שבועי כל יום שני ב-07:00 (אותו תוכן שנשלח במייל). נשמרים 50 האחרונים מכל סוג. לא ייעוץ השקעות.</p></main>
<script>document.querySelectorAll('.tabs button').forEach(function(b){{b.onclick=function(){{document.querySelectorAll('.tabs button').forEach(function(x){{x.classList.toggle('on',x===b)}});document.querySelectorAll('.pane').forEach(function(p){{p.hidden=p.id!==b.dataset.p}})}}}});</script></body></html>"""
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write(html)


def main(argv):
    now = dt.datetime.now(IL)
    state, log, meta = jload(STATE, {}), jload(LOG, []), jload(META, {})
    try:  # Gate.io futures data for the headless site (Binance futures is blocked for GitHub's runners) — data/alerts/futures.json
        import market_py
        jsave(os.path.join(ADIR, "futures.json"), market_py.gate_futures())
    except Exception as e:  # noqa: BLE001
        print(f"gate futures: {e}", file=sys.stderr)
    fired, new_state, summ = run_site(state)
    try:  # the paper-trading bot (scripts/paper_bot.py): it normally runs every 15 minutes from the data loop; this is only the backup if the loop stopped
        import paper_intraday
        paper_intraday.main(only_if_stale=True)
    except Exception as e:  # noqa: BLE001  never stop the alerts because of the bot
        print(f"paper bot: {e}", file=sys.stderr)
    if not new_state:
        print("no state from the page: nothing saved", file=sys.stderr)
        return 1
    first_run = not state
    for q in fired:  # the very first run only records the baseline (alerts fire on changes)
        if not first_run and q.get("item") not in ("videos",):
            log.append(q)
    cut = (now - dt.timedelta(days=8)).timestamp() * 1000
    log = [q for q in log if q.get("t", 0) >= cut]
    log.sort(key=lambda q: q["t"])
    jsave(STATE, new_state)
    jsave(LOG, log)
    if summ:
        meta["summary"] = summ
    print(f"{len(fired)} alerts this run ({'baseline' if first_run else 'logged'}), {len(log)} in the 8-day log")

    today = now.strftime("%Y-%m-%d")
    daily = "--force-email" in argv or (now.hour >= 7 and meta.get("mailed") != today)
    # Monday 07:00. Remembered on its own (weekly_mailed), so an hourly backup run tries again if the send failed (2026-01-01)
    weekly = "--force-weekly" in argv or (now.weekday() == 0 and now.hour >= 7 and meta.get("weekly_mailed") != today)
    want_mail = daily or weekly
    if want_mail:
        os.makedirs(os.path.join(ROOT, "alerts"), exist_ok=True)
        mk = {}
        try:  # 1-hour chart + footprints of the last closed 1H / 4H / 1D candles (scripts/market_py.py, Binance 1s candles)
            import market_py
            mk["h1"] = market_py.hourly()
            mk["fp"] = market_py.footprint()
        except Exception as e:  # noqa: BLE001
            print(f"market_py: {e}", file=sys.stderr)
        try:  # Deribit options: biggest expiry, Max Pain, walls, DVOL (noted in the conclusion, not scored)
            import market_py
            mk["opt"] = market_py.deribit_options()
            mk["fund"] = market_py.funding_py()
            mk["odds"] = market_py.polymarket_py()
        except Exception as e:  # noqa: BLE001
            print(f"deribit: {e}", file=sys.stderr)
        try:
            import paper_bot
            pbl = paper_bot.mail_lines()
        except Exception:  # noqa: BLE001
            pbl = []
        owner = os.environ.get("GITHUB_REPOSITORY_OWNER") or "gagula22"

        def send(title, body):
            if not os.environ.get("GITHUB_TOKEN"):  # local dry run
                print(title + "\n" + "\n".join(body))
                return None
            # an @mention makes GitHub e-mail the FULL text to the owner (an assignment e-mail only says "Assigned #N");
            # the issue is left open: closing it would send a second, empty "Closed" e-mail
            try:
                return gh("POST", "/issues", {"title": title, "body": "\n".join(body) + f"\n\n<sub>@{owner}</sub>"})
            except urllib.error.HTTPError as e:  # print GitHub's own reason (a bare "422" hid the cause for two weeks)
                raise RuntimeError(f"HTTP {e.code}: {e.read()[:500].decode('utf-8', 'replace')}") from e

        if daily:
            since = meta.get("mailed_ts", (now - dt.timedelta(days=1)).timestamp() * 1000)
            day = [q for q in log if q["t"] > since]
            crit = [q for q in day if TIER.get(q.get("item"), 2) == 1]
            rest = [q for q in day if TIER.get(q.get("item"), 2) != 1]
            # the same content as a readable HTML page on the site (Moshe: show it in HTML, not on GitHub)
            page = f"alerts/{today}.html"
            clog = jload(CLOG, [])  # the analyst engine logs each daily conclusion and scores it later (scripts/analyst.py)
            dl, tr = analyst.conclusion("daily", list(day), summ, TIER, clog, now.timestamp() * 1000, mk)
            jsave(CLOG, clog)
            if isinstance(tr, dict) and "layers" in tr:  # the engine's track record (scripts/track_record.py, 2026-12-15)
                try:
                    import track_record
                    track_record.save(tr)
                    with open(os.path.join(ROOT, "alerts", "accuracy.html"), "w", encoding="utf-8") as f:
                        f.write(track_record.page(tr, now))
                except Exception as e:  # noqa: BLE001
                    print(f"track record: {e}", file=sys.stderr)
            with open(os.path.join(ROOT, page), "w", encoding="utf-8") as f:
                f.write(weekly_page(list(reversed(day)), summ, now, kind="daily", concl=dl))
            alerts_index()
            nhl = newhighs_md(now.timestamp())   # new highs on the top-100 coins, last 24 h (2026-12-16)
            head = [f"### 📄 [לקריאה בדף מעוצב באתר (HTML) ›]({SITE}{page})", "", *dl, *pbl, *nhl, "", "## 🔔 ההתראות מאז המייל הקודם"]
            if not day:
                head.append("לא היו שינויים במצב היום: אף תנאי לא השתנה.")
            tail = ["", "## איפה אנחנו עכשיו (המדדים של בנג'מין כהן)", summary_md(summ),
                    "", f"[תמונת המצב המלאה ›]({SITE}snapshot.html#cowen) · [הגדרות ההתראות באתר ›]({SITE}index.html)",
                    "\n_נשלח אוטומטית כל בוקר ב-07:00. לא ייעוץ השקעות._"]
            body = fit_alerts(head, crit, rest, tail, SITE + page)
            title = "סיכום אחרון של קריפטו מאתר שלי"
            try:
                if send(title, body):
                    meta["mailed"], meta["mailed_ts"] = today, now.timestamp() * 1000
                    print("e-mail sent:", title)
            except Exception as e:  # noqa: BLE001
                print(f"e-mail failed: {e}", file=sys.stderr)
        if weekly:  # Monday: a separate weekly e-mail
            wk = [q for q in log if q["t"] >= (now - dt.timedelta(days=7)).timestamp() * 1000]
            wl, _ = analyst.conclusion("weekly", wk, summ, TIER, jload(CLOG, []), now.timestamp() * 1000, mk)
            wpage = weekly_page(list(reversed(wk)), summ, now, concl=wl)
            with open(os.path.join(ROOT, "weekly.html"), "w", encoding="utf-8") as f:
                f.write(wpage)
            # archived copy, listed in alerts/index.html
            with open(os.path.join(ROOT, "alerts", f"weekly-{today}.html"), "w", encoding="utf-8") as f:
                f.write(wpage.replace('href="index.html"', 'href="../index.html"').replace('href="snapshot.html', 'href="../snapshot.html').replace('href="videos/', 'href="../videos/'))
            jsave(os.path.join(ADIR, "weekly.json"), {"date": today, "count": len(wk)})
            wc = [q for q in wk if TIER.get(q.get("item"), 2) == 1]
            wr = [q for q in wk if TIER.get(q.get("item"), 2) != 1]
            whead = [f"### 📄 [לקריאה בדף מעוצב באתר (HTML) ›]({SITE}weekly.html)", "", *wl, *pbl, f"## 📅 ההתראות של 7 הימים האחרונים ({len(wk)})"]
            if not wk:
                whead.append("לא היו התראות השבוע.")
            wtail = ["", "## איפה אנחנו עכשיו (המדדים של בנג'מין כהן)", summary_md(summ),
                     "", f"[ארכיון ההתראות היומיות ›]({SITE}alerts/) · [תמונת המצב המלאה ›]({SITE}snapshot.html#cowen)",
                     "\n_נשלח אוטומטית כל יום שני ב-07:00. לא ייעוץ השקעות._"]
            wb = fit_alerts(whead, wc, wr, wtail, f"{SITE}alerts/weekly-{today}.html")
            try:
                if send("סיכום קריפטו שבועי מאתר שלי", wb):
                    meta["weekly_mailed"] = today
                    print("weekly e-mail sent")
            except Exception as e:  # noqa: BLE001
                print(f"weekly e-mail failed: {e}", file=sys.stderr)
        prune()  # after sending, so the newest 50 include today's
        alerts_index()
    jsave(META, meta)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
