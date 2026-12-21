"""stock_scan.py — "מניות אחרי סריקה" on the home page (asked by Moshe 2026-12-21).

1. Screen: the conditions of Moshe's Finviz screen "gagula1" (US stocks, market cap > $300M, 52-week change > 30%, price > $3 and above
   SMA50 and SMA200, average volume > 100K). Data: Yahoo Finance through yfinance (one small run per scan).
2. Prefilter ("situation B", lesson 10): within 25% of the 52-week high and at least 80% above the 52-week low.
3. Daily candles against the rules of Book 1: shakeout / last meal (8.5), the LPS tests (8), mini range (9), weekly + monthly picture (9.9),
   no entry in the week before an earnings report.
Output: data/stockscan.json — results and reasons only, never the raw candles. The charts on the page are TradingView's own widget.
The tests are a mechanical approximation of the book; the eye decides. Not investment advice.
"""
import datetime as dt
import json
import os
import statistics as st
import sys
import time
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "stockscan.json")
NY = ZoneInfo("America/New_York")
EXCH = {"NMS": "NASDAQ", "NGM": "NASDAQ", "NCM": "NASDAQ", "NYQ": "NYSE", "ASE": "AMEX"}
MAX_WATCH = 8
# order = order on the page
TESTS = ["shake", "buyers", "first", "bars", "smaller", "half", "narrow", "seller", "range", "stretch", "weekly", "monthly", "earn"]
CORE = ("shake", "buyers", "stretch", "weekly", "monthly", "earn")  # a stock that fails one of these is not even on the watch list


def atr(b, end, n=14):
    s = max(1, end - n)
    tr = [max(b["h"][i] - b["l"][i], abs(b["h"][i] - b["c"][i - 1]), abs(b["l"][i] - b["c"][i - 1])) for i in range(s, end)]
    return sum(tr) / len(tr)


def pivots(b, end):
    """Alternating swing points [(index, price, 'H'|'L')] up to `end`; a swing turns after 1.5 ATR."""
    h, low = b["h"], b["l"]
    out, up, ei, ep = [], True, 0, h[0]
    for i in range(1, end):
        thr = 1.5 * atr(b, max(15, i))
        if up:
            if h[i] >= ep:
                ei, ep = i, h[i]
            elif ep - low[i] >= thr:
                out.append((ei, ep, "H"))
                up, ei, ep = False, i, low[i]
        elif low[i] <= ep:
            ei, ep = i, low[i]
        elif h[i] - ep >= thr:
            out.append((ei, ep, "L"))
            up, ei, ep = True, i, h[i]
    return out


def groups(b, key):
    """Daily bars -> weekly / monthly closes, highs and lows."""
    out, last = [], None
    for i, d in enumerate(b["d"]):
        k = key(dt.date.fromisoformat(d))
        if k != last:
            out.append([b["h"][i], b["l"][i], b["c"][i]])
            last = k
        else:
            out[-1] = [max(out[-1][0], b["h"][i]), min(out[-1][1], b["l"][i]), b["c"][i]]
    return out


def find_shakeout(b, piv, top):
    """Latest swing low (last 60 bars before the top) that broke an earlier swing low and closed back above it within 10 bars."""
    lows = [p for p in piv if p[2] == "L"]
    for j in range(len(lows) - 1, 0, -1):
        i, price, _ = lows[j]
        if i < top - 60:
            break
        for i0, p0, _ in reversed(lows[:j]):
            if i - i0 > 90:
                break
            if price < p0 and any(c > p0 for c in b["c"][i:min(i + 11, top + 1)]):
                before = [p for p in piv if p[2] == "H" and i0 < p[0] < i]
                return {"i": i, "price": price, "broke": p0, "ref": max(before, key=lambda p: p[1])[1] if before else None}
    return None


def evaluate(b, earnings_days=None):
    n = len(b["c"])
    if n < 210:
        return None
    last = n - 1
    top = max(range(n - 8, n), key=lambda i: (b["h"][i], i))
    k = last - top
    high = b["h"][top]
    low = min(b["l"][top + 1:]) if k else b["l"][last]
    piv = pivots(b, top + 1)
    lows = [p for p in piv if p[2] == "L" and p[0] < top]
    if not lows:
        return None
    base = lows[-1]
    prev_h = [p for p in piv if p[2] == "H" and p[0] < base[0]]
    up, down = high - base[1], high - low
    prev_down = prev_h[-1][1] - base[1] if prev_h else None
    avg = st.mean(b["h"][i] - b["l"][i] for i in range(top - 20, top))
    pull = range(top + 1, n)
    shake = find_shakeout(b, piv, top)
    lps_no = 1 + len([p for p in lows if shake and p[0] > shake["i"]])
    seg = range(max(0, top - 40), top + 1)
    rng_h, rng_l = max(b["h"][i] for i in seg), min(b["l"][i] for i in seg)
    width = (rng_h / rng_l - 1) * 100
    sma50 = st.mean(b["c"][-50:])
    wk = groups(b, lambda d: d.isocalendar()[:2])
    mo = groups(b, lambda d: (d.year, d.month))
    wc, mc = [x[2] for x in wk], [x[2] for x in mo]
    w30 = st.mean(wc[-30:])
    m10 = st.mean(mc[-10:])

    def sells(i):
        r = b["h"][i] - b["l"][i]
        return r > 1.3 * avg and b["c"][i] < b["l"][i] + r / 3

    t = {
        "shake": shake is not None,
        "buyers": bool(shake and shake["ref"] and high > shake["ref"]),
        "first": shake is not None and lps_no == 1,
        "bars": 2 <= k <= 5,
        "smaller": k > 0 and prev_down is not None and down < prev_down,
        "half": k > 0 and up > 0 and down < up / 2,
        "narrow": k > 0 and st.mean(b["h"][i] - b["l"][i] for i in pull) < 0.85 * avg,
        "seller": not any(sells(i) for i in pull),
        "range": width <= 35,
        "stretch": b["c"][last] / sma50 - 1 < 0.15,
        "weekly": wc[-1] > w30 and w30 > st.mean(wc[-34:-4]),
        "monthly": m10 < mc[-1] < 2 * m10,
        "earn": None if earnings_days is None else not 0 <= earnings_days <= 7,
    }
    # when each test happened: one date, or [from, to] for a test that looks at a stretch of candles (asked by Moshe 2026-12-22)
    d = b["d"]
    now, span = [d[last]], [d[top + 1], d[last]] if k else None
    dip = [d[min(pull, key=lambda i: b["l"][i])]] if k else None
    over = next((i for i in range(shake["i"] + 1, n) if b["h"][i] > shake["ref"]), None) if shake and shake["ref"] else None
    big = [i for i in pull if sells(i)]
    when = {
        "shake": [d[shake["i"]]] if shake else None, "buyers": [d[over]] if over else None, "first": span[:1] if span else None,
        "bars": span, "smaller": dip, "half": dip, "narrow": span, "seller": [d[big[0]]] if big else span,
        "range": [d[seg[0]], d[top]], "stretch": now, "weekly": now, "monthly": now, "earn": None,
    }
    return {
        "tests": t, "when": when, "bars_n": k, "top": [b["d"][top], round(high, 2)], "lps_no": lps_no if shake else None,
        "shakeout": [b["d"][shake["i"]], round(shake["price"], 2), round(shake["broke"], 2)] if shake else None,
        "pull_pct": round(down / up * 100) if up > 0 else None, "width": round(width, 1),
        "close": round(b["c"][last], 2), "date": b["d"][last],
        "entry": round(b["h"][last] + 0.01, 2), "stop": round(low - 0.01, 2),
    }


def looks_like_deal(b):
    """A cash takeover pins the price: one jump of 12%+ in the last year, and very small candles ever since (VREX, 2026-12-21)."""
    n = len(b["c"])
    jumps = [i for i in range(max(1, n - 252), n - 5) if b["c"][i] / b["c"][i - 1] >= 1.12]
    if not jumps:
        return False
    after = min(20, n - 1 - jumps[-1])
    return atr(b, n, after) / b["c"][-1] < 0.016


def grade(r):
    t = r["tests"]
    bad = [x for x in TESTS if t[x] is False]
    if not bad:
        return "pass"
    return "watch" if len(bad) <= 3 and not set(bad) & set(CORE) else "no"


# ---------- Yahoo ----------
def ask(*conds):
    """All rows of one Yahoo screen (US listings on NASDAQ / NYSE / AMEX)."""
    import yfinance as yf
    from yfinance import EquityQuery as Q
    q = Q("and", [Q("eq", ["region", "us"]), Q("is-in", ["exchange", *EXCH]), *[Q(op, list(v)) for op, *v in conds]])
    rows, total = {}, None
    while total is None or len(rows) < total:
        r = yf.screen(q, offset=len(rows), size=250, sortField="intradaymarketcap", sortAsc=False)
        total = r.get("total", 0)
        got = [x for x in r.get("quotes", []) if x["symbol"] not in rows]
        if not got:
            break
        rows.update({x["symbol"]: x for x in got})
        time.sleep(1)
    if len(rows) < 0.95 * total:
        sys.exit(f"the screen returned {len(rows)} of {total} stocks; keeping the previous report")
    return rows


def screen():
    """The fixed Finviz conditions. The year change is asked loosely (15%) here and measured exactly from the candles in gagula1()."""
    rows = ask(("gt", "intradayprice", 3), ("gt", "intradaymarketcap", 300_000_000), ("gt", "avgdailyvol3m", 100_000),
               ("gt", "fiftytwowkpercentchange", 15))
    shells = ask(("eq", "industry", "Shell Companies"), ("gt", "intradaymarketcap", 300_000_000))   # "Stocks Only (ex-Shell Companies)"
    out = [x for s, x in rows.items() if s not in shells and x.get("quoteType") == "EQUITY" and x.get("exchange") in EXCH and "-P" not in s]
    print(f"yahoo screen: {len(rows)}, without shells and preferred shares: {len(out)}")
    return out


def gagula1(x, b):
    """Performance Year +30%, price above SMA50 and above SMA200, price over $3 — measured from the daily closes."""
    c, day = b["c"], dt.date.fromisoformat(b["d"][-1])
    ago = day.replace(year=day.year - 1, day=min(day.day, 28)) if day.month == 2 else day.replace(year=day.year - 1)
    old = [i for i, d in enumerate(b["d"]) if d <= ago.isoformat()]
    year = (c[-1] / c[old[-1]] - 1) * 100 if old else None
    ok = year is not None and year > 30 and c[-1] > 3 and c[-1] > st.mean(c[-50:]) and c[-1] > st.mean(c[-200:])
    return ok, year


def situation_b(x):
    p, hi, lo = x["regularMarketPrice"], x.get("fiftyTwoWeekHigh"), x.get("fiftyTwoWeekLow")
    return bool(hi and lo) and p >= 0.75 * hi and p >= 1.8 * lo


def candles(symbols):
    import yfinance as yf
    out, now = {}, dt.datetime.now(NY)
    for s in range(0, len(symbols), 40):
        part = symbols[s:s + 40]
        df = yf.download(part, period="3y", interval="1d", auto_adjust=False, group_by="ticker", progress=False, threads=2)
        for sym in part:
            try:
                f = df[sym].dropna(subset=["Open", "High", "Low", "Close"])
            except KeyError:
                continue
            days = [i.date().isoformat() for i in f.index]
            if days and days[-1] == now.date().isoformat() and (now.hour, now.minute) < (16, 15):
                f, days = f.iloc[:-1], days[:-1]  # the session is still open: an unfinished candle is not a candle
            if days:
                out[sym] = {"d": days, **{a: [float(v) for v in f[c]] for a, c in (("o", "Open"), ("h", "High"), ("l", "Low"), ("c", "Close"))}}
        time.sleep(2)
    return out


def days_to_report(x):
    now = time.time()
    ts = [x[k] for k in ("earningsTimestampStart", "earningsTimestamp", "earningsTimestampEnd") if x.get(k)]
    ahead = [t for t in ts if t >= now - 86400]
    return int((min(ahead) - now) // 86400) if ahead else None


def report_date(x):
    """Date (New York) of the next earnings report, as Yahoo lists it; often an estimate."""
    n = days_to_report(x)
    if n is None:
        return None
    ts = [x[k] for k in ("earningsTimestampStart", "earningsTimestamp", "earningsTimestampEnd") if x.get(k)]
    return dt.datetime.fromtimestamp(min(t for t in ts if t >= time.time() - 86400), NY).date().isoformat()


def main():
    quotes = screen()
    bars = candles([x["symbol"] for x in quotes] + ["SPY"])
    if len(quotes) < 50 or len(bars) < 0.95 * len(quotes):
        sys.exit(f"candles for {len(bars)} of {len(quotes)} stocks only; keeping the previous report")
    listed, young = [], []
    for x in quotes:
        ok, year = gagula1(x, bars[x["symbol"]]) if x["symbol"] in bars else (False, None)
        if ok:
            listed.append(x)
        elif year is None:
            young.append(x["symbol"])
    print("LIST", " ".join(sorted(x["symbol"] for x in listed)))
    print("under a year of candles:", " ".join(sorted(young)))
    cand = [x for x in listed if situation_b(x)]
    rows, fails, checked, missing, deals = [], {}, 0, [], []
    newest = max(b["d"][-1] for b in bars.values())
    for x in cand:
        sym = x["symbol"]
        b = bars.get(sym)
        r = evaluate(b, days_to_report(x)) if b and b["d"][-1] == newest else None
        if not r:
            missing.append(sym)
            continue
        checked += 1
        if looks_like_deal(b):
            deals.append(sym)
            continue
        for k in TESTS:
            fails[k] = fails.get(k, 0) + (r["tests"][k] is False)
        r.update(sym=sym, tv=EXCH[x["exchange"]] + ":" + sym.replace("-", "."), name=x.get("shortName") or sym, grade=grade(r),
                 off_high=round((1 - x["regularMarketPrice"] / x["fiftyTwoWeekHigh"]) * 100, 1), earn_days=days_to_report(x))
        r["when"]["earn"] = [report_date(x)] if report_date(x) else None
        rows.append(r)
    rows.sort(key=lambda r: (sum(v is False for v in r["tests"].values()), r["off_high"]))
    watch = [r for r in rows if r["grade"] == "watch"]
    spy, market = bars.get("SPY"), None
    if spy:
        c, e = spy["c"], evaluate(spy)
        market = {"d3": round((c[-1] / c[-4] - 1) * 100, 1),
                  "lps": bool(e and all(e["tests"][k] for k in ("bars", "smaller", "half", "narrow", "seller")))}
    doc = {"ts": int(time.time() * 1000), "date": newest, "source": "Yahoo Finance", "screened": len(listed), "cand": len(cand),
           "checked": checked, "missing": missing, "deals": deals, "fails": fails, "market": market,
           "pass": [r for r in rows if r["grade"] == "pass"], "watch": watch[:MAX_WATCH], "watch_total": len(watch)}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print({k: doc[k] for k in ("date", "screened", "cand", "checked", "missing", "deals", "fails", "market", "watch_total")})
    for r in doc["pass"] + watch:
        print(r["grade"], r["sym"], r["shakeout"], r["top"], r["bars_n"], "missing:", [k for k in TESTS if r["tests"][k] is False], "earn", r["earn_days"], r["when"] if r["grade"] == "pass" else "")
    for r in doc["pass"]:  # a short tail in the run log, to look at each full pass by eye
        b = bars[r["sym"]]
        print(r["sym"], " ".join(f"{b['d'][i][5:]}:{b['o'][i]:.2f}/{b['h'][i]:.2f}/{b['l'][i]:.2f}/{b['c'][i]:.2f}" for i in range(len(b["c"]) - 30, len(b["c"]))))


if __name__ == "__main__":
    main()
