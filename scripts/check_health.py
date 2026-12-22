"""Data health check: is every source really updating? (2026-12-02)

Runs after every fetch cycle (see .github/workflows/update-data.yml). For each source in data/meta.json it checks:
  * the fetch itself succeeded recently ("fetched" age), and
  * the newest data point is not older than that series' normal publishing rhythm allows ("data" age).
The rhythm of every series is measured from its own file (median gap between recent points), so a monthly FRED
series is not flagged for being 40 days old while a daily on-chain series is flagged after 3 days.

Writes data/health.json (read by the site: the "updates every …" line and the warning under every chart) and,
when GITHUB_TOKEN is set, opens a GitHub issue (= an e-mail to Moshe) only for a serious problem that lasts: see serious().
Single sources that fail or lag send nothing; `alert.since` in health.json tells the next agent how long each one is stuck.
"""
import json
import os
import statistics
import sys
import time
import urllib.request
from datetime import datetime, timezone

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
DAY = 86400

# how often the site asks each source (fetch cadence), and how long a fetch may be missing before it is a problem
FETCH = {
    "default": (["כל 15 דקות", "every 15 minutes"], 3),
    "FRED": (["כל שעתיים", "every 2 hours"], 6),
    "CoinMetrics": (["כל 15 דקות", "every 15 minutes"], 6),
    "BGeometrics": (["פעם ביום", "once a day"], 36),
    "DefiLlama": (["כל 6 שעות", "every 6 hours"], 14),
    "CoinGecko": (["כל 15 דקות", "every 15 minutes"], 3),
    "CoinMarketCap": (["כל 30 דקות", "every 30 minutes"], 3),
    "risk model": (["כל 15 דקות", "every 15 minutes"], 3),
    "TradingView seed": (["חודשי, ידני", "monthly, manual"], 24 * 120),
    "TradingView seed + ECB": (["חודשי", "monthly"], 24 * 120),
}
# files that are not plain {"series": [[t, v], ...]}
SPECIAL = {"oc_bg": ("oc_bg.json", 1), "oc_chains": ("oc_chains.json", 1)}
# series with a longer limit than their rhythm suggests
NO_FALLBACK_DAYS = {"mx_house": 125}  # Case-Shiller: a month is published on the last Tuesday two months later, so 119 days is normal
WIDE = 20  # so many sources (of about 105) stuck for a day = something is broken on our side


ESTIMATED = {"tx_volume_usd"}  # its completed days are an estimate, not the same measure (fetch_data.py FRESH_FALLBACK)


def rhythm(key):
    """Median gap (days) between the last points of a series file, or None."""
    path = os.path.join(DATA, key + ".json")
    try:
        with open(path, encoding="utf-8") as f:
            s = json.load(f).get("series") or []
        ts = [p[0] for p in s[-25:]]
        gaps = [(b - a) / DAY for a, b in zip(ts, ts[1:]) if b > a]
        return statistics.median(gaps) if gaps else None
    except Exception:  # noqa: BLE001
        return None


def label(gap, src):
    if src in ("Yahoo Finance",):
        return ["יומי (ימי מסחר)", "daily (trading days)"]
    if gap is None or gap <= 1.5:
        return ["יומי", "daily"]
    if gap <= 8:
        return ["שבועי", "weekly"]
    if gap <= 35:
        return ["חודשי", "monthly"]
    if gap <= 100:
        return ["רבעוני", "quarterly"]
    return ["שנתי", "yearly"]


def max_data_age(gap, src):
    """Allowed age of the newest data point, in days."""
    if src == "Yahoo Finance":
        return 5          # weekends and US holidays
    if gap is None or gap <= 1.5:
        return 17 if src == "FRED" else 3   # daily; FRED posts some daily series (FX) once a week, later around holidays

    if gap <= 8:
        return 16         # weekly
    if gap <= 35:
        return 105        # monthly, published 1-3 months late (house prices, consumer credit)
    return 2.6 * gap + 45  # quarterly / yearly with publication lag


def main():
    now = time.time()
    with open(os.path.join(DATA, "meta.json"), encoding="utf-8") as f:
        meta = json.load(f)
    out = {"checked": datetime.now(timezone.utc).isoformat(timespec="seconds"), "keys": {}, "stale": []}
    run_age_h = (now - datetime.fromisoformat(meta["updated"]).timestamp()) / 3600 if meta.get("updated") else None
    out["run_age_h"] = round(run_age_h, 2) if run_age_h is not None else None
    for key, s in sorted(meta.get("sources", {}).items()):
        src = s.get("source", "")
        fl, fmax = FETCH.get(src, FETCH["default"])
        if key in ("altseason", "breadth"):  # computed once in 6 hours (fetch_data.py)
            fl, fmax = ["כל 6 שעות", "every 6 hours"], 14
        upd = s.get("updated")
        fetched_h = (now - datetime.fromisoformat(upd).timestamp()) / 3600 if upd else None
        last = s.get("last") if isinstance(s.get("last"), (int, float)) else None
        gap = rhythm(key) if key not in SPECIAL else SPECIAL[key][1]
        data_d = (now - last) / DAY if last else None
        mx = max(max_data_age(gap, src), NO_FALLBACK_DAYS.get(key, 0))
        problems = []
        if s.get("ok") is False:
            problems.append("fetch failed: " + str(s.get("error", ""))[:120])
        if fetched_h is not None and fetched_h > fmax:
            problems.append(f"not fetched for {fetched_h:.1f} h (limit {fmax} h)")
        if data_d is not None and data_d > mx:
            problems.append(f"newest point is {data_d:.1f} days old (limit {mx:.0f})")
        out["keys"][key] = {"src": src, "fetch": fl, "data": label(gap, src), "last": last,
                            "fetched_h": round(fetched_h, 2) if fetched_h is not None else None,
                            "data_days": round(data_d, 2) if data_d is not None else None, "max_days": round(mx, 1),
                            "ok": not problems}
        if key in ESTIMATED and last and s.get("real_to") and last > s["real_to"]:
            out["keys"][key]["est_from"] = s["real_to"] + DAY  # the site says that these days are our estimate
        if problems:
            out["stale"].append({"key": key, "src": src, "why": "; ".join(problems)})
    if run_age_h is not None and run_age_h > 1:
        out["stale"].insert(0, {"key": "_run", "src": "GitHub Actions", "why": f"the data loop has not finished a cycle for {run_age_h:.1f} h"})
    try:  # the bubbles page: on 2026-12-17 its list silently fell from 999 to 149 stocks and nobody was told for five days
        with open(os.path.join(DATA, "stocks.json"), encoding="utf-8") as f:
            n = len(json.load(f)["rows"])
        if n < 800:
            out["stale"].append({"key": "bubbles_stocks", "src": "Yahoo Finance", "why": f"only {n} stocks on the bubbles page (about 1,000 expected)"})
    except (OSError, ValueError, KeyError) as e:
        print(f"health: stocks.json not checked: {e}")
    prev = {}
    try:
        with open(os.path.join(DATA, "health.json"), encoding="utf-8") as f:
            prev = json.load(f)
    except Exception:  # noqa: BLE001
        pass
    out["alert"] = prev.get("alert") or {}
    alert(out)
    with open(os.path.join(DATA, "health.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"health: {len(out['keys'])} sources, {len(out['stale'])} stale" + ("".join(f"\n  STALE {x['key']}: {x['why']}" for x in out["stale"])))


def gh(method, path, body=None):
    tok, repo = os.environ.get("GITHUB_TOKEN"), os.environ.get("GITHUB_REPOSITORY")
    if not tok or not repo:
        return None
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}{path}", method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + tok, "Accept": "application/vnd.github+json", "User-Agent": "btc-charts-health"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode() or "null")


def lasting(out, now):
    """Remember since when each source has a problem (in out["alert"]["since"]); a source that recovers is forgotten.
    -> {key: hours}"""
    old = out["alert"].get("since") or {}
    since = {x["key"]: old.get(x["key"], int(now)) for x in out["stale"]}
    out["alert"]["since"] = since
    return {k: (now - t) / 3600 for k, t in since.items()}


def serious(hours):
    """Is this worth an e-mail? Returns the reasons in Hebrew (empty = stay silent)."""
    why = []
    if hours.get("_run", 0) >= 6:
        why.append("כל נתוני האתר לא מתעדכנים כבר יותר מ-6 שעות.")
    if hours.get("price", 0) >= 6:
        why.append("מחיר הביטקוין בגרפים לא מתעדכן כבר יותר מ-6 שעות.")
    if hours.get("bubbles_stocks", 0) >= 24:
        why.append("בדף הבועות חסרות הרבה מניות כבר יותר מיממה.")
    n = sum(h >= 24 for h in hours.values())
    if n >= WIDE:
        why.append(f"{n} מקורות נתונים לא מתעדכנים כבר יותר מיממה.")
    return why


def alert(out, now=None):
    """One e-mail (a new issue), only for a serious and lasting problem, at most once a week. No comments and no "healthy again":
    every comment is an e-mail, and Moshe got 71 of them in one week (2026-12-22). Everything else: data/health.json and the site."""
    now = now or time.time()
    st = out["alert"]
    for k in ("sig", "issue"):  # the old way: one issue with a comment on every change
        st.pop(k, None)
    why = serious(lasting(out, now))
    if not why or now - st.get("mailed", 0) < 7 * DAY:
        return
    body = "\n".join("- " + w for w in why) + ("\n\nאין צורך שתתקן משהו בעצמך. אפשר להעביר את ההודעה הזאת ל-Claude ולבקש ממנו לבדוק."
           "\nלא יישלח מייל נוסף על תקלות נתונים בשבוע הקרוב.\n\nhttps://gagula22.github.io/btc-charts/\n\n<sub>@" + (os.environ.get("GITHUB_REPOSITORY_OWNER") or "gagula22") + "</sub>")
    try:
        if gh("POST", "/issues", {"title": "⚠ תקלה רצינית בנתוני האתר", "body": body}):
            st["mailed"] = int(now)
    except Exception as e:  # noqa: BLE001
        print(f"alert failed: {e}", file=sys.stderr)


def kick_alert_mail():
    """GitHub often skips the alerts-daily cron (2026-12-08/09: none for 12 hours). The data loop calls this script every
    15 minutes, so after 07:00 Israel time, if today's alert e-mail was not sent yet, start alerts-daily once."""
    try:
        import datetime, zoneinfo
        n = datetime.datetime.now(zoneinfo.ZoneInfo("Asia/Jerusalem")); d = n.strftime("%Y-%m-%d")
        meta_p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "alerts", "meta.json")
        mailed = json.load(open(meta_p, encoding="utf-8")).get("mailed") if os.path.exists(meta_p) else None
        mark = "/tmp/alerts-kick-" + d
        if n.hour < 7 or mailed == d or os.path.exists(mark):
            return
        runs = gh("GET", "/actions/workflows/alerts-daily.yml/runs?per_page=5") or {}
        if any(r.get("status") in ("queued", "in_progress", "waiting", "pending") for r in runs.get("workflow_runs", [])):
            return
        gh("POST", "/actions/workflows/alerts-daily.yml/dispatches", {"ref": "main"})
        open(mark, "w").close()
        print("started alerts-daily (07:00 e-mail backup)")
    except Exception as e:  # noqa: BLE001
        print(f"alert-mail kick failed: {e}", file=sys.stderr)


def kick_alerts_hourly():
    """Moshe 2026-12-10 ("so we don't miss anything"): GitHub skips most of the hourly alerts-daily cron runs, so the
    data loop (every 15 min) starts alerts-daily itself whenever its last run is older than 55 minutes."""
    try:
        import datetime
        runs = (gh("GET", "/actions/workflows/alerts-daily.yml/runs?per_page=5") or {}).get("workflow_runs", [])
        if any(r.get("status") in ("queued", "in_progress", "waiting", "pending", "requested") for r in runs):
            return
        last = max((datetime.datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")) for r in runs), default=None)
        if last and (datetime.datetime.now(datetime.timezone.utc) - last).total_seconds() < 55 * 60:
            return
        gh("POST", "/actions/workflows/alerts-daily.yml/dispatches", {"ref": "main"})
        print("started alerts-daily (hourly self-run)")
    except Exception as e:  # noqa: BLE001
        print(f"hourly alerts kick failed: {e}", file=sys.stderr)


if __name__ == "__main__":
    main()
    kick_alert_mail()
    kick_alerts_hourly()
