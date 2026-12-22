"""stock_market.py — the market line, breadth and look-back of stocks.html (approved by Moshe 2026-12-22). Adds to the page, replaces nothing.

idx      SPY / QQQ / DIA / IWM on the daily chart: percent from the 52-week high and from the 50 / 150 / 200-day averages, sessions in a row, state.
breadth  share of the US stocks worth over $2B that closed above their 50 / 150 / 200-day averages: the last 120 sessions, and now by sector.
archive  "does our screen find good stocks": runs the screen of stock_scan.py as it would have looked on each of the last 126 sessions and
         follows every stock for 30 days. Recalculated from scratch every day, so there is no state to lose.
data/stockcards.json (cards()): one line per stock for the stock card, the industries, the commodities and "held up while the market fell".
Limits: today's market values, no delisted companies, past earnings dates unknown (14 tests, not 15). Percentages only: no prices are published.
Information only: nothing here decides which stocks enter data/stockscan.json.
Output: data/stockmarket.json, and data/stockabove.json (every one of those stocks with its percent from the three averages, and
whether the last session passed the yearly high (1) or low (-1) and by how much,
the stocks that passed the yearly high in the last two weeks and are still above it, and how many sessions in a row each stock has closed above
each average; the page loads it
only when a list is opened). Run by .github/workflows/stock-market.yml after the morning scan (about 16 minutes).
"""
import datetime as dt
import json
import os
import statistics as st
import sys
import time
from multiprocessing import Pool

import stock_scan as scan
import stock_sectors as sec

OUT = os.path.join(scan.ROOT, "data", "stockmarket.json")
ABOVE = os.path.join(scan.ROOT, "data", "stockabove.json")
CARDS = os.path.join(scan.ROOT, "data", "stockcards.json")
COM = {"GLD": ["Gold"], "SLV": ["Silver"], "CPER": ["Copper"], "USO": ["Oil & Gas E&P", "Oil & Gas Integrated"], "UNG": ["Oil & Gas E&P"], "SRUUF": ["Uranium"],
       "PPLT": ["Other Precious Metals & Mining"], "PALL": ["Other Precious Metals & Mining"], **{k: ["Agricultural Inputs", "Farm Products"] for k in ("CORN", "WEAT", "SOYB", "CANE")}}   # the commodity's fund -> related industries
SPY = {}   # filled in main(), read by the worker processes
IDX = ["SPY", "QQQ", "DIA", "IWM"]
MA = (50, 150, 200)
BACK = 126


def state(b):
    c, h = b["c"], b["h"]
    hi = max(h[-252:])
    m = {n: st.mean(c[-n:]) for n in MA}
    off, gap = (c[-1] / hi - 1) * 100, {n: (c[-1] / m[n] - 1) * 100 for n in MA}
    k, up = 1, c[-1] > c[-2]
    while k < 30 and (c[-1 - k] > c[-2 - k]) == up:
        k += 1
    wide = (max(h[-40:]) / min(b["l"][-40:]) - 1) * 100
    a = scan.atr(b, len(c), 14) / c[-1] * 100
    # stretched = distance from the 50-day average in units of a normal day
    if off >= -3 and gap[50] >= 3 * a:
        s = "stretched"
    elif c[-1] < m[50] and c[-1] < m[200]:
        s = "down"
    elif c[-1] < m[50]:
        s = "pullback"
    elif wide <= 8 * a and abs(gap[50]) < 2 * a:
        s = "range"
    else:
        s = "up"
    return {"state": s, "off": round(off, 1), "gap": [round(gap[n], 1) for n in MA], "run": k if up else -k, "wide40": round(wide, 1), "atr": round(a, 2)}


def cut(b, day):
    n = next((i for i in range(len(b["d"]) - 1, -1, -1) if b["d"][i] <= day), -1) + 1
    return {k: v[max(0, n - 520):n] for k, v in b.items()}


def extreme(b):
    """Did the last session pass the highest / lowest price of the year before it? -> (1 / -1 / 0, close against that old price in percent)"""
    h, low = b["h"], b["l"]
    if len(h) < 252:
        return 0, None
    hi, lo = max(h[-252:-1]), min(low[-252:-1])
    side = 1 if h[-1] > hi else -1 if low[-1] < lo else 0
    return side, round((b["c"][-1] / (hi if side > 0 else lo) - 1) * 100, 2) if side else None


def held(b):
    """Passed its yearly high in the last two weeks and still closes above it. The high is the highest price of the year BEFORE those two weeks.
    -> None (did not pass), False (passed, closed back below) or [day it first passed, sessions since then, last close against that high in percent,
    sessions that closed above it, the day it passed included]"""
    day = (dt.date.fromisoformat(b["d"][-1]) - dt.timedelta(days=14)).isoformat()
    w = next(i for i, d in enumerate(b["d"]) if d > day)   # first session of the two weeks
    if w < 252:
        return None
    hi = max(b["h"][w - 252:w])
    i = next((k for k in range(w, len(b["d"])) if b["h"][k] > hi), None)
    if i is None:
        return None
    return [b["d"][i], len(b["d"]) - 1 - i, round((b["c"][-1] / hi - 1) * 100, 2), sum(c > hi for c in b["c"][i:])] if b["c"][-1] > hi else False


def last_dip(b, n=60):
    """The deepest fall of the last n sessions, by closes -> [day of the top, day of the bottom, percent]"""
    d, c = b["d"][-n:], b["c"][-n:]
    lo = max(range(1, len(c)), key=lambda i: max(c[:i]) / c[i])
    hi = max(range(lo), key=lambda i: c[i])
    return [d[hi], d[lo], round((c[lo] / c[hi] - 1) * 100, 1)]


def over(b, a, z):
    """Change in percent from the close of day a to the close of day z."""
    pos = {d: i for i, d in enumerate(b["d"])}
    return round((b["c"][pos[z]] / b["c"][pos[a]] - 1) * 100, 1) if a in pos and z in pos else None


def industries():
    """symbol -> industry, one Yahoo screen for each of its ~145 industries."""
    from yfinance import const
    out = {}
    for name in sorted({i for v in const.EQUITY_SCREENER_EQ_MAP["industry"].values() for i in v}):
        try:
            out.update({s: name for s in scan.ask(("eq", "industry", name), ("gt", "intradaymarketcap", 300_000_000), ("gt", "avgdailyvol3m", 100_000), ("gt", "intradayprice", 3))})
        except (Exception, SystemExit) as e:  # noqa: BLE001
            print("industry failed:", name, str(e)[:100])
    return out


def streak(c, pre, n, cap=500):
    """Sessions in a row, up to the last one, that closed above the n-day average (0 = the last close is not above it). pre: running sums of c."""
    k, i = 0, len(c) - 1
    while i + 1 >= n and k < cap and c[i] > (pre[i + 1] - pre[i + 1 - n]) / n:
        k, i = k + 1, i - 1
    return k


def trade(b, i, j, e, s):
    """The plan of the book: buy above the high of candle i (within 5 sessions), stop under the pullback, first target 3R.
    A day that touches both counts as a stop. -> none (never bought) / open / stop / 3R"""
    how = "none"
    for k in j:
        if how == "none":
            if b["l"][k] <= s and b["o"][k] < e:
                break
            if b["h"][k] < e:
                if k - i >= 5:
                    break
                continue
            how, e = "open", max(e, b["o"][k])
        if b["l"][k] <= s:
            return "stop"
        if b["h"][k] >= e + 3 * (e - s):
            return "3R"
    return how


def apart(rows):
    """One line per stock per 30 days."""
    out, last = [], {}
    for r in rows:
        d = dt.date.fromisoformat(r["day"])
        if r["sym"] not in last or (d - last[r["sym"]]).days >= 30:
            last[r["sym"]] = d
            out.append(r)
    return out


def summary(rows):
    how = [r["how"] for r in rows if r["full"]]
    return {"n": len(how), "r3": how.count("3R"), "stop": how.count("stop")}


def look(job):
    sym, b, days = job
    out = []
    for day in days:
        x = cut(b, day)
        if len(x["c"]) < 260 or x["d"][-1] != day:
            continue
        ok, _ = scan.gagula1({}, x)
        p, hi, lo = x["c"][-1], max(x["h"][-252:]), min(x["l"][-252:])
        if not ok or p < 0.75 * hi or p < 1.3 * lo or scan.looks_like_deal(x):
            continue
        r = scan.evaluate(x)
        if not r:
            continue
        i = b["d"].index(day)
        end = (dt.date.fromisoformat(day) + dt.timedelta(days=30)).isoformat()
        j = [k for k in range(i + 1, len(b["d"])) if b["d"][k] <= end]
        if not j:
            continue
        res = {"max30": round((max(b["h"][k] for k in j) / p - 1) * 100, 1), "min30": round((min(b["l"][k] for k in j) / p - 1) * 100, 1),
               "end30": round((b["c"][j[-1]] / p - 1) * 100, 1), "now": round((b["c"][-1] / p - 1) * 100, 1), "full": b["d"][-1] >= end}
        how = trade(b, i, j, r["entry"], r["stop"])
        if scan.grade(r) != "no" and SPY:
            m = cut(SPY, day)
            q = last_dip(m)
            res["dp"] = [over(x, q[0], q[1]), q[2]]   # what the stock did in the last fall of SPY known on that day
        out.append({"sym": sym, "day": day, "g": scan.grade(r), "bad": [t for t in scan.TESTS if r["tests"][t] is False], "how": how, **res})
    return out


def cards(doc, bars, quotes, where, name, tv, big, today):
    """data/stockcards.json: one line per stock for the stock card, the industries, the commodities and "held up while the market fell"."""
    ind = industries()
    names, secs = sorted(set(ind.values())), list(sec.ETF)
    a, z, fall = last_dip(SPY)
    rows, count = [], [0, 0, 0]
    for s, b in bars.items():
        if b["d"][-1] != today or len(b["c"]) < 60:
            continue
        c, chg = b["c"], over(b, a, z)
        r = scan.evaluate(b, scan.days_to_report(quotes[s]))
        gap = [round((c[-1] / st.mean(c[-n:]) - 1) * 100, 1) if len(c) >= n else None for n in MA]
        if s in big and chg is not None:
            count[0] += chg >= 0
            count[1] += fall / 2 < chg < 0
            count[2] += 1
        rows.append([tv[s], name[s], secs.index(where[s]), names.index(ind[s]) if s in ind else None, int(s in big), chg, round((c[-1] / max(b["h"][-252:]) - 1) * 100, 1), *gap,
                     int(scan.gagula1({}, b)[0]), [scan.TESTS.index(k) for k in scan.TESTS if r["tests"][k] is False] if r else None,
                     round((r["entry"] - r["stop"]) / r["entry"] * 100, 1) if r else None, scan.report_date(quotes[s])])
    base = scan.candles(list(COM))
    doc["dip"] = {"from": a, "to": z, "spy": fall, "up": count[0], "less": count[1], "n": count[2]}
    doc["com"] = {k: {**state(base[k]), "ch": sec.change(base[k]["c"])} for k in COM if k in base and base[k]["d"][-1] >= SPY["d"][-6]}   # a fund that stopped trading is left out
    with open(CARDS, "w", encoding="utf-8") as f:
        json.dump({"date": today, "sec": secs, "ind": names, "com": COM, "rows": sorted(rows)}, f, ensure_ascii=False, separators=(",", ":"))
    print("CARDS", len(rows), "with industry", sum(r[3] is not None for r in rows), "industries", len(names), doc["dip"], doc["com"], "no report date", sum(r[13] is None for r in rows))


def main():
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    if os.environ.get("GITHUB_EVENT_NAME") == "workflow_run" and time.time() * 1000 - old.get("ts", 0) < 5 * 3600 * 1000:
        print("written less than 5 hours ago")
        return
    base = scan.candles(IDX)
    if len(base) < len(IDX):
        sys.exit("no candles for the indexes; keeping the previous file")
    quotes = {n: scan.ask(("eq", "sector", n), ("gt", "intradaymarketcap", 300_000_000), ("gt", "avgdailyvol3m", 100_000), ("gt", "intradayprice", 3)) for n in sec.ETF}
    where, big, name, tv = {}, set(), {}, {}
    for n, q in quotes.items():
        for s, x in q.items():
            if x.get("quoteType") == "EQUITY" and x.get("exchange") in scan.EXCH and "-P" not in s and s not in where:
                where[s] = n
                name[s] = (x.get("shortName") or s)[:40]
                tv[s] = scan.EXCH[x["exchange"]] + ":" + s.replace("-", ".")
                if (x.get("marketCap") or 0) > 2e9:
                    big.add(s)
    bars = scan.candles(sorted(where))
    SPY.update(base["SPY"])
    days = base["SPY"]["d"]
    today = days[-1]
    print("stocks", len(where), "candles", len(bars), "big", len(big))
    if len(where) < 2000 or len(bars) < 0.95 * len(where):
        sys.exit("too few candles; keeping the previous file")
    # breadth
    hist, by = {d: [[0, 0] for _ in MA] for d in days[-120:]}, {n: [[0, 0] for _ in MA] + [0, 0] for n in sec.ETF}
    nh = nl = 0
    each, two = [], [0, 0, [0, 0, 0]]   # still above, passed in all, still above by sessions since: 0-2, 3-5, 6+
    for s in big:
        b = bars.get(s)
        if not b or b["d"][-1] != today or len(b["c"]) < 60:
            continue
        c, pos = b["c"], {d: i for i, d in enumerate(b["d"])}
        pre = [0.0]
        for v in c:
            pre.append(pre[-1] + v)
        for d, cell in hist.items():
            i = pos.get(d)
            for k, n in enumerate(MA):
                if i is not None and i + 1 >= n:
                    cell[k][1] += 1
                    cell[k][0] += c[i] > (pre[i + 1] - pre[i + 1 - n]) / n
        z = by[where[s]]
        for k, n in enumerate(MA):
            if len(c) >= n:
                z[k][1] += 1
                z[k][0] += c[-1] > (pre[-1] - pre[-1 - n]) / n
        side, past = extreme(b)
        kept = held(b)
        two[0] += bool(kept)
        two[1] += kept is not None
        if kept:
            two[2][min(2, kept[1] // 3)] += 1
        each.append([tv[s], name[s], where[s], *[round((c[-1] / ((pre[-1] - pre[-1 - n]) / n) - 1) * 100, 2) if len(c) >= n else None for n in MA], side, past, kept or None, [streak(c, pre, n) if len(c) >= n else None for n in MA]])
        z[4] += 1
        z[3] += c[-1] >= 0.95 * max(b["h"][-252:])
        nh += side > 0
        nl += side < 0
    pct = lambda a: round(100 * a[0] / a[1]) if a[1] else None  # noqa: E731
    doc = {"ts": int(time.time() * 1000), "date": today, "idx": {s: state(base[s]) for s in IDX},
           "breadth": [[d, *[pct(x) for x in v]] for d, v in hist.items()], "n": sum(z[4] for z in by.values()), "nh": nh, "nl": nl, "held": two,
           "days": [round(st.median([r[9][k] for r in each if r[9][k]] or [0])) for k in range(3)],
           "sectors": {n: {"above": [pct(z[k]) for k in range(3)], "near": pct(z[3:5]), "n": z[4]} for n, z in by.items()}}
    # archive
    back = days[-1 - BACK:-1]
    with Pool() as p:
        got = [r for part in p.imap_unordered(look, [(s, b, back) for s, b in bars.items()], chunksize=20) for r in part]
    got.sort(key=lambda r: (r["day"], r["sym"]))
    groups = {g: apart([r for r in got if (r["g"] == "no") == (g == "rest")]) for g in ("list", "rest")}
    first = groups["list"]
    doc["sum"] = {"pass": summary([r for r in first if r["g"] == "pass"]), "watch": summary([r for r in first if r["g"] == "watch"]), "rest": summary(groups["rest"])}
    doc["from"], doc["to"] = back[0], back[-1]
    doc["archive"] = [{**{k: r[k] for k in ("sym", "day", "g", "bad", "how", "max30", "min30", "now", "full")}, "sector": where[r["sym"]], "name": name[r["sym"]], "tv": tv[r["sym"]]} for r in first]
    try:  # the newer parts must never cost the older ones: without them the page simply does not show these parts
        cards(doc, bars, {s: x for q in quotes.values() for s, x in q.items()}, where, name, tv, big, today)
        done = [r for r in first if r.get("dp") and r["dp"][0] is not None]
        doc["dip"]["test"] = {"up": summary([r for r in done if r["dp"][0] >= 0]), "all": summary(done)}
    except (Exception, SystemExit) as e:  # noqa: BLE001
        print("stock cards failed:", repr(e)[:300])
        doc.pop("dip", None)
        doc.pop("com", None)
    with open(ABOVE, "w", encoding="utf-8") as f:
        json.dump({"date": today, "rows": sorted(each)}, f, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print({k: doc[k] for k in ("date", "from", "to", "idx", "n", "nh", "nl", "sectors", "sum")}, doc["breadth"][-2:], "archive", len(first))


if __name__ == "__main__":
    main()
