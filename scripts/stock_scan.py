"""stock_scan.py — "מניות אחרי סינון" on the home page (asked by Moshe 2026-12-21).

1. Screen: the conditions of Moshe's Finviz screen "gagula1" (US stocks, market cap > $300M, 52-week change > 30%, price > $3 and above
   SMA50 and SMA200, average volume > 100K). Data: Yahoo Finance through yfinance (one small run per scan).
2. Prefilter: within 25% of the 52-week high and at least 30% above the 52-week low (80% is a quality point).
3. Daily candles against Book 1. The backbone is the UPDATED long checklist (six musts and three "never"s), with the LPS tests of lesson 8,
   the last meal of lesson 8.5 and the mini range of lesson 9:
   musts: 2-5 quiet pullback days; first LPS after a last meal; range narrower than the one before; within 20% of the 52-week high;
   up 30%+ in a year (the screen itself); weekly / monthly at the start of an up move.  never: far from the range, wide LPS, report within a week.
   Quality points only rank the stocks: they never add or remove one.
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
EXCH = {"NMS": "NASDAQ", "NGM": "NASDAQ", "NCM": "NASDAQ", "NYQ": "NYSE", "ASE": "AMEX", "BTS": "CBOE"}
SECTORS = ("Basic Materials", "Communication Services", "Consumer Cyclical", "Consumer Defensive", "Energy", "Financial Services", "Healthcare",
           "Industrials", "Real Estate", "Technology", "Utilities")
# order = order on the page
TESTS = ["shake", "buyers", "first", "bars", "smaller", "half", "narrow", "seller", "decay", "month", "range", "near", "high", "big", "earn"]
CORE = ("shake", "buyers", "near", "high", "big", "earn")  # a stock that fails one of these is not even on the watch list
QUALITY = ["third", "tight", "low80", "volume", "stop5", "rs", "peers"]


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


def find_last_meal(b, piv, top):
    """The last meal (8.5): price tries for a new high, then falls harder than in the falls before it. Breaking the old low is NOT required."""
    legs = [(piv[j - 1], piv[j]) for j in range(1, len(piv)) if piv[j][2] == "L" and piv[j][0] < top]
    for j in range(len(legs) - 1, 0, -1):
        hi, lo = legs[j]
        if lo[0] < top - 40:
            break
        # the fall just before it, and the one before that if it belongs to the same range (40 candles)
        before = [x[1] - y[1] for m, (x, y) in enumerate(legs[max(0, j - 2):j][::-1]) if hi[0] - y[0] <= (40 if m else 90)]
        attempt = hi[1] >= 0.98 * max(b["h"][max(0, hi[0] - 40):hi[0] + 1])
        if before and attempt and hi[1] - lo[1] > max(before):
            return {"i": lo[0], "price": lo[1], "hi_i": hi[0], "ref": hi[1]}
    return None


def find_range(b, piv, shake, top):
    """The current range (9): from the swing high that ended the last run, as long as price stayed under it (6% of overshoot allowed)."""
    best = None
    for i, price, kind in piv:
        if kind != "H" or i >= shake["i"] or i < top - 130:
            continue
        if price >= max(b["h"][max(0, i - 40):i + 1]) and max(b["h"][i:top]) <= 1.06 * price:
            best = i
            break
    if best is None:
        best = shake["hi_i"]
    hi, lo = max(b["h"][best:top]), min(b["l"][best:top])
    # the range before it: the same number of candles (20 to 60) up to the low from which the last run started
    base = min(range(max(0, best - 60), best), key=lambda i: b["l"][i])
    n = min(60, max(20, top - best))
    s = max(0, base - n)
    prev = (max(b["h"][s:base + 1]) / min(b["l"][s:base + 1]) - 1) * 100
    return {"from": best, "bars": top - best, "hi": hi, "width": (hi / lo - 1) * 100, "prev": prev}


def evaluate(b, earnings_days=None, spy=None):
    n = len(b["c"])
    if n < 210:
        return None
    last, d = n - 1, b["d"]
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
    size = [b["h"][i] - b["l"][i] for i in range(n)]
    avg = st.mean(size[top - 20:top])
    pull = range(top + 1, n)
    shake = find_last_meal(b, piv, top)
    lps_no = 1 + len([p for p in lows if shake and p[0] > shake["i"]])
    rg = find_range(b, piv, shake, top) if shake else None
    steps = [max(0.0, b["l"][i - 1] - b["l"][i]) for i in pull]
    wk = groups(b, lambda x: x.isocalendar()[:2])
    mo = groups(b, lambda x: (x.year, x.month))
    wc, mc = [x[2] for x in wk], [x[2] for x in mo]

    def run(g):  # how many weeks / months in a row made a higher low, up to now
        r = 0
        while r < len(g) - 1 and g[-1 - r][1] > g[-2 - r][1]:
            r += 1
        return r
    wrun, mrun = run(wk), run(mo)
    y_hi, y_lo = max(b["h"][-252:]), min(b["l"][-252:])
    off = (1 - b["c"][last] / y_hi) * 100

    def sells(i):
        return size[i] > 1.3 * avg and b["c"][i] < b["l"][i] + size[i] / 3
    big = [i for i in pull if sells(i)]
    t = {
        "shake": shake is not None,
        "buyers": bool(shake and high >= 0.98 * shake["ref"]),
        "first": shake is not None and lps_no == 1,
        "bars": 2 <= k <= 5,
        "smaller": k > 0 and prev_down is not None and down < prev_down,
        "half": k > 0 and up > 0 and down < up / 2,
        "narrow": k > 0 and st.mean(size[i] for i in pull) < 0.85 * avg,
        "seller": not big,
        "decay": k > 0 and steps[-1] <= max(steps[0], 0.15 * avg),
        "month": bool(rg and rg["bars"] >= 20),
        "range": bool(rg and rg["width"] < rg["prev"]),
        "near": bool(rg and b["c"][last] <= 1.1 * rg["hi"]),
        "high": off <= 20,
        "big": wc[-1] > st.mean(wc[-30:]) and mc[-1] > st.mean(mc[-10:]) and (wrun <= 6 or mrun <= 3),
        "earn": None if earnings_days is None else not 0 <= earnings_days <= 7,
    }
    entry, stop = round(b["h"][last] + 0.01, 2), round(low - 0.01, 2)
    v = b.get("v")
    q = {
        "third": k > 0 and up > 0 and down < up / 3,
        "tight": bool(rg and rg["width"] < 25),
        "low80": b["c"][last] >= 1.8 * y_lo,
        "volume": bool(v and k and st.mean(v[i] for i in pull) < st.mean(v[top - 20:top])),
        "stop5": (entry - stop) / entry <= 0.05,
    }
    # when each test happened: one date, or [from, to] for a test that looks at a stretch of candles (asked by Moshe 2026-12-22)
    now, span = [d[last]], [d[top + 1], d[last]] if k else None
    dip = [d[min(pull, key=lambda i: b["l"][i])]] if k else None
    back = next((i for i in range(shake["i"] + 1, n) if b["h"][i] >= 0.98 * shake["ref"]), None) if shake else None
    rspan = [d[rg["from"]], d[top]] if rg else None
    when = {
        "shake": [d[shake["i"]]] if shake else None, "buyers": [d[back]] if back else None, "first": span[:1] if span else None,
        "bars": span, "smaller": dip, "half": dip, "narrow": span, "seller": [d[big[0]]] if big else span, "decay": span,
        "month": rspan, "range": rspan, "near": now, "high": now, "big": now, "earn": None,
    }
    out = {
        "tests": t, "q": q, "when": when, "bars_n": k, "top": [d[top], round(high, 2)], "lps_no": lps_no if shake else None,
        "shakeout": [d[shake["i"]], round(shake["price"], 2), round(shake["ref"], 2)] if shake else None,
        "range": [rg["bars"], round(rg["width"], 1), round(rg["prev"], 1)] if rg else None, "off_high": round(off, 1),
        "pull": round(down / up * 100) if up > 0 else None, "up_low": round((b["c"][last] / y_lo - 1) * 100), "close": round(b["c"][last], 2), "date": d[last], "entry": entry, "stop": stop,
    }
    if spy:
        out["rs"] = strength(b, spy)
        q["rs"] = out["rs"]["say"] == "strong"
    return out


def strength(b, spy):
    """Stronger or weaker than SPY: change over one and three months, and what the stock did while SPY made its last correction (60 days)."""
    s, m = dict(zip(b["d"], b["c"])), dict(zip(spy["d"], spy["c"]))
    days = [x for x in spy["d"] if x in s]

    def chg(z, x, y):
        return (z[y] / z[x] - 1) * 100
    r = {"m1": [round(chg(z, days[-22], days[-1]), 1) for z in (s, m)], "m3": [round(chg(z, days[-64], days[-1]), 1) for z in (s, m)]}
    win = days[-60:]
    lo_i = max(range(1, len(win)), key=lambda i: max(m[x] for x in win[:i]) / m[win[i]])
    pk = max(win[:lo_i], key=lambda x: m[x])
    r["dip"] = [pk, win[lo_i], round(chg(s, pk, win[lo_i]), 1), round(chg(m, pk, win[lo_i]), 1)]
    a, c = r["m1"][0] - r["m1"][1], r["m3"][0] - r["m3"][1]
    r["say"] = "strong" if a > 0 and c > 0 else "weak" if a < 0 and c < 0 else "mixed"
    return r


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
    return "watch" if len(bad) <= 2 and not set(bad) & set(CORE) else "no"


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
    """The fixed Finviz conditions. The year change is measured exactly from the candles in gagula1(). Here it is
    only asked loosely, to download fewer candles: Yahoo's own figure is sometimes just 0 (CARS)."""
    rows = ask(("gt", "intradayprice", 3), ("gt", "intradaymarketcap", 300_000_000), ("gt", "avgdailyvol3m", 100_000),
               ("gt", "fiftytwowkpercentchange", -1))
    rows = {s: x for s, x in rows.items() if (x.get("fiftyTwoWeekChangePercent") or 0) > 15 or not x.get("fiftyTwoWeekChangePercent")}
    shells = ask(("eq", "industry", "Shell Companies"), ("gt", "intradaymarketcap", 300_000_000))   # "Stocks Only (ex-Shell Companies)"
    out = [x for s, x in rows.items() if s not in shells and x.get("quoteType") == "EQUITY" and x.get("exchange") in EXCH and "-P" not in s]
    print(f"yahoo screen: {len(rows)}, without shells and preferred shares: {len(out)}")
    return out


def sectors():
    """symbol -> sector, one Yahoo screen per sector."""
    out = {}
    for s in SECTORS:
        out.update({sym: s for sym in ask(("eq", "sector", s), ("gt", "intradayprice", 3), ("gt", "intradaymarketcap", 300_000_000),
                                          ("gt", "avgdailyvol3m", 100_000), ("gt", "fiftytwowkpercentchange", 15))})
    return out


def gagula1(x, b):
    """Performance Year +30%, price above SMA50 and above SMA200, price over $3 — measured from the daily closes.
    Plain closes, not dividend-adjusted: checked 2026-12-22 against his 367 Finviz tickers, adjusting added 30 stocks Finviz does not show."""
    c, day = b["c"], dt.date.fromisoformat(b["d"][-1])
    ago = day.replace(year=day.year - 1, day=min(day.day, 28)) if day.month == 2 else day.replace(year=day.year - 1)
    old = [i for i, d in enumerate(b["d"]) if d <= ago.isoformat()]
    year = (c[-1] / c[old[-1]] - 1) * 100 if old else None
    ok = year is not None and year > 30 and c[-1] > 3 and c[-1] > st.mean(c[-50:]) and c[-1] > st.mean(c[-200:])
    return ok, year


def situation_b(x):  # lesson 10: near the high, far from the low
    p, hi, lo = x["regularMarketPrice"], x.get("fiftyTwoWeekHigh"), x.get("fiftyTwoWeekLow")
    return bool(hi and lo) and p >= 0.75 * hi and p >= 1.3 * lo


def closes(symbols):
    """The official close of the last finished session, from Yahoo's quotes -> {symbol: (day, close)}."""
    from yfinance.data import YfData
    out = {}
    for s in range(0, len(symbols), 100):
        j = YfData().get_raw_json("https://query1.finance.yahoo.com/v7/finance/quote", params={"symbols": ",".join(symbols[s:s + 100])})
        for x in j["quoteResponse"]["result"]:
            t = x.get("regularMarketTime")
            if t and x.get("regularMarketPrice"):
                out[x["symbol"]] = (dt.datetime.fromtimestamp(t, NY).date().isoformat(), float(x["regularMarketPrice"]))
        time.sleep(1)
    return out


def fill_close(f, quote):
    """Until about 08:00 Israel time Yahoo's last daily candle has open, high, low and volume but no close (2026-12-23: the whole report
    came out empty). Take the close from the quote, only when it is of the same day and inside the candle."""
    if len(f) and quote and f["Close"].isna().iloc[-1] and f.index[-1].date().isoformat() == quote[0]:
        lo, hi = f["Low"].iloc[-1], f["High"].iloc[-1]
        if lo * 0.999 <= quote[1] <= hi * 1.001:
            f = f.copy()
            f.loc[f.index[-1], "Close"] = quote[1]
    return f


def candles(symbols):
    import yfinance as yf
    out, now = {}, dt.datetime.now(NY)
    for s in range(0, len(symbols), 40):
        part = symbols[s:s + 40]
        df = yf.download(part, period="3y", interval="1d", auto_adjust=False, group_by="ticker", progress=False, threads=2)
        have = {sym: df[sym].dropna(subset=["Open", "High", "Low"]) for sym in part if sym in df.columns.get_level_values(0)}
        lack = [sym for sym, f in have.items() if len(f) and f["Close"].isna().iloc[-1]]
        quote = closes(lack) if lack else {}
        for sym, f in have.items():
            f = fill_close(f, quote.get(sym)).dropna(subset=["Close"])
            days = [i.date().isoformat() for i in f.index]
            if days and days[-1] == now.date().isoformat() and (now.hour, now.minute) < (16, 15):
                f, days = f.iloc[:-1], days[:-1]  # the session is still open: an unfinished candle is not a candle
            if days:
                out[sym] = {"d": days,  **{a: [float(v) for v in f[c]] for a, c in (("o", "Open"), ("h", "High"), ("l", "Low"), ("c", "Close"), ("v", "Volume"))}}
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


def fresh():
    """The second cron of the day is only a retry: skip it when the first one already wrote a report."""
    try:
        with open(OUT, encoding="utf-8") as f:
            return time.time() - json.load(f)["ts"] / 1000 < 5 * 3600
    except (OSError, ValueError, KeyError):
        return False


def main():
    if os.environ.get("GITHUB_EVENT_NAME") == "schedule" and fresh():
        print("a report was written less than 5 hours ago")
        return
    quotes = screen()
    bars = candles([x["symbol"] for x in quotes] + ["SPY"])
    if len(quotes) < 50 or len(bars) < 0.95 * len(quotes):
        sys.exit(f"candles for {len(bars)} of {len(quotes)} stocks only; keeping the previous report")
    listed, young, near, sec, spy = [], [], [], sectors(), bars.get("SPY")
    if not spy:
        sys.exit("no candles for SPY; keeping the previous report")
    for x in quotes:
        ok, year = gagula1(x, bars[x["symbol"]]) if x["symbol"] in bars else (False, None)
        if ok:
            listed.append(x)
        if year is not None and 25 < year < 40:
            near.append(f"{x['symbol']}:{year:.1f}")
        if year is None:
            young.append(x["symbol"])
    print("LIST", " ".join(sorted(x["symbol"] for x in listed)))
    print("under a year of candles:", " ".join(sorted(young)))
    print("year change 25-40%:", " ".join(near))
    cand = [x for x in listed if situation_b(x)]
    # EXPLAIN="MRK LYV": print why a stock is or is not in the report
    by = {x["symbol"]: x for x in quotes}
    ask_for = os.environ.get("EXPLAIN", "").split()
    extra = candles([s for s in ask_for if s not in bars]) if ask_for else {}
    for s in ask_for:
        b = bars.get(s) or extra.get(s)
        if not b:
            print("EXPLAIN", s, "no candles")
            continue
        ok, year = gagula1({}, b)
        r, a = evaluate(b, days_to_report(by[s]) if s in by else None, spy), b["c"]
        print("EXPLAIN", s, "screen:", ok, "year", year and round(year, 1), "close", round(a[-1], 2), "sma50", round(st.mean(a[-50:]), 2), "sma200", round(st.mean(a[-200:]), 2),
              "| failed:", r and [k for k in TESTS if r["tests"][k] is False], "|", r and {k: r[k] for k in ("shakeout", "top", "bars_n", "lps_no", "range", "off_high", "pull")}, "|", r and r["rs"])
    rows, fails, checked, missing, deals = [], {}, 0, [], []
    newest = max(b["d"][-1] for b in bars.values())
    late = [x["symbol"] for x in cand if bars[x["symbol"]]["d"][-1] != newest]
    if spy["d"][-1] != newest or len(late) > 0.1 * len(cand):  # better yesterday's report, marked as such, than an empty one; morning_kick.py tries again
        sys.exit(f"{len(late)} of {len(cand)} stocks have no candle of {newest} yet (SPY: {spy['d'][-1]}); keeping the previous report")
    for x in cand:
        sym = x["symbol"]
        b = bars.get(sym)
        r = evaluate(b, days_to_report(x), spy) if b and b["d"][-1] == newest else None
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
                 sector=sec.get(sym), earn_days=days_to_report(x))
        r["when"]["earn"] = [report_date(x)] if report_date(x) else None
        rows.append(r)
    # quality: other stocks of the same sector that are ripe too (full pass or watch list)
    for r in rows:
        r["q"]["peers"] = bool(r["sector"]) and sum(o["sector"] == r["sector"] and o["grade"] != "no" for o in rows) >= 3
        r["score"] = sum(r["q"][k] for k in QUALITY)
    rows.sort(key=lambda r: (sum(v is False for v in r["tests"].values()), -r["score"], r["off_high"]))
    watch = [r for r in rows if r["grade"] == "watch"]
    c, e = spy["c"], evaluate(spy)
    market = {"d3": round((c[-1] / c[-4] - 1) * 100, 1),
              "lps": bool(e and all(e["tests"][k] for k in ("bars", "smaller", "half", "narrow", "seller")))}
    doc = {"ts": int(time.time() * 1000), "date": newest, "source": "Yahoo Finance", "screened": len(listed), "cand": len(cand),
           "checked": checked, "missing": missing, "deals": deals, "fails": fails, "market": market,
           "pass": [r for r in rows if r["grade"] == "pass"], "watch": watch, "watch_total": len(watch)}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print({k: doc[k] for k in ("date", "screened", "cand", "checked", "missing", "deals", "fails", "market", "watch_total")})
    for r in doc["pass"] + watch:
        print(r["grade"], r["sym"], r["sector"], r["score"], r["range"], r["rs"]["say"], r["shakeout"], r["top"], r["bars_n"], "missing:", [k for k in TESTS if r["tests"][k] is False], "earn", r["earn_days"], r["when"] if r["grade"] == "pass" else "")
    for r in doc["pass"]:  # a short tail in the run log, to look at each full pass by eye
        b = bars[r["sym"]]
        print(r["sym"], " ".join(f"{b['d'][i][5:]}:{b['o'][i]:.2f}/{b['h'][i]:.2f}/{b['l'][i]:.2f}/{b['c'][i]:.2f}" for i in range(len(b["c"]) - 30, len(b["c"]))))


if __name__ == "__main__":
    main()
