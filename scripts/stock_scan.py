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
data/scanstate.json — how the last run ended: {ts, ok, why}. The page uses it to say why there is no new report.
When Yahoo fails (approved by Moshe 2027-01-01): every request is tried up to 3 more times with growing waits; stocks without candles are asked for
again, only them. Over 5% of the stocks still without candles = the report is saved as "partial" and the next scan replaces it; over half = no
report. Sectors that Yahoo does not send come from the day before (data/stockcards.json).
The tests are a mechanical approximation of the book; the eye decides. Not investment advice.
"""
import datetime as dt
import json
import logging
import os
import re
import statistics as st
import sys
import time
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "stockscan.json")
STATE = os.path.join(ROOT, "data", "scanstate.json")
CARDS = os.path.join(ROOT, "data", "stockcards.json")
IL = ZoneInfo("Asia/Jerusalem")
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
class Down(Exception):
    """Yahoo did not give what the scan needs. why: silent / blocked / late / few / error; the page has a sentence for each."""
    def __init__(self, why, text):
        super().__init__(text)
        self.why = why


WAITS = (10, 30, 90)            # seconds before the 2nd, 3rd and 4th try of one request
CANDLE_WAITS = (20, 60, 180)    # the same for stocks whose candles did not arrive
patience = {"left": 480}        # all the waiting of one run together, so a bad morning still ends in time for the next try


def reason(e):
    if isinstance(e, Down):
        return e.why
    x = f"{type(e).__name__} {e}".lower()
    if re.search(r"rate.?limit|too many requests|unauthorized|\b(401|429)\b", x):
        return "blocked"
    if re.search(r"time.?out|timed out|connect|curl|resolve|\b50[0-4]\b", x):
        return "silent"
    return "error"


def pause(seconds):
    if patience["left"] < seconds:
        return False
    patience["left"] -= seconds
    time.sleep(seconds)
    return True


def new_session():
    """Forget Yahoo's cookie and crumb: on 2026-12-25 a dead crumb failed 145 requests in a row (HTTP 401)."""
    try:
        from yfinance import cache
        from yfinance.data import YfData
        d = YfData()
        d._cookie = d._crumb = None
        d._session.cookies.clear()
        cache.get_cookie_cache().store("curlCffi", None)
    except Exception as e:  # noqa: BLE001 — private parts of yfinance: without them the next try simply uses the old cookie
        print("new session:", repr(e)[:100])


def retry(what, call):
    """call(), and up to 3 more tries with growing waits -> its answer, or Down."""
    for wait in (*WAITS, None):
        try:
            return call()
        except Exception as e:  # noqa: BLE001
            why = reason(e)
            print(f"{what}: {why}, {str(e)[:120]}" + (f"; next try in {wait}s" if wait else ""))
            if not wait or not pause(wait):
                raise Down(why, f"{what}: {str(e)[:200]}") from e
            if why == "blocked":
                new_session()


def ask(*conds):
    """All rows of one Yahoo screen (US listings on NASDAQ / NYSE / AMEX)."""
    import yfinance as yf
    from yfinance import EquityQuery as Q
    q = Q("and", [Q("eq", ["region", "us"]), Q("is-in", ["exchange", *EXCH]), *[Q(op, list(v)) for op, *v in conds]])
    rows, total = {}, None
    while total is None or len(rows) < total:
        def page():
            r = yf.screen(q, offset=len(rows), size=250, sortField="intradaymarketcap", sortAsc=False)
            n, got = r.get("total", 0), [x for x in r.get("quotes", []) if x["symbol"] not in rows]
            if not got and len(rows) < 0.95 * n:
                raise Down("few", f"the screen returned {len(rows)} of {n} stocks")
            return n, got
        total, got = retry("screen", page)
        if not got:
            break
        rows.update({x["symbol"]: x for x in got})
        time.sleep(1)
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


def before(column, names):
    """symbol -> sector (column 2) or industry (column 3) as data/stockcards.json had it on the last good day."""
    try:
        with open(CARDS, encoding="utf-8") as f:
            d = json.load(f)
        return {r[0].split(":")[1].replace(".", "-"): d[names][r[column]] for r in d["rows"] if r[column] is not None}
    except (OSError, ValueError, KeyError, IndexError):
        return {}


def by_group(names, get, old, give_up=2):
    """symbol -> group, one Yahoo screen per group. A group that fails takes its stocks from the day before; after give_up failures in a row
    the rest is not even asked for. Only a label of the stock, so it must never stop a report (2026-12-29 and 30: one timeout here did)."""
    out, lost, row = {}, [], 0
    for n in names:
        if row < give_up:
            try:
                out.update({sym: n for sym in get(n)})
                row = 0
                continue
            except Down:
                row += 1
        lost.append(n)
    if lost:
        prev = {s: n for s, n in old.items() if n in lost and s not in out}
        print(f"from the day before: {len(prev)} stocks of {len(lost)} groups:", ", ".join(lost)[:300])
        out.update(prev)
    return out


def sectors():
    """symbol -> sector"""
    return by_group(SECTORS, lambda s: ask(("eq", "sector", s), ("gt", "intradayprice", 3), ("gt", "intradaymarketcap", 300_000_000),
                                           ("gt", "avgdailyvol3m", 100_000), ("gt", "fiftytwowkpercentchange", 15)), before(2, "sec"))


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
        j = retry("quotes", lambda: YfData().get_raw_json("https://query1.finance.yahoo.com/v7/finance/quote", params={"symbols": ",".join(symbols[s:s + 100])}))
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


class Heard(logging.Handler):
    """What yfinance writes to its log: yf.download() does not raise, it only logs."""
    def __init__(self):
        super().__init__()
        self.text = ""

    def emit(self, record):
        self.text += record.getMessage() + "\n"


def batch(part, now):
    """-> ({symbol: candles}, why the others are missing). yfinance writes "possibly delisted" also after a timeout, so that is not a reason to give up."""
    import yfinance as yf
    out, ear, log = {}, Heard(), logging.getLogger("yfinance")
    log.addHandler(ear)
    try:
        df = yf.download(part, period="3y", interval="1d", auto_adjust=False, group_by="ticker", progress=False, threads=2)
        have = {sym: df[sym].dropna(subset=["Open", "High", "Low"]) for sym in part if sym in df.columns.get_level_values(0)}
    except Exception as e:  # noqa: BLE001
        return {}, reason(e)
    finally:
        log.removeHandler(ear)
    lack = [sym for sym, f in have.items() if len(f) and f["Close"].isna().iloc[-1]]
    try:
        quote = closes(lack) if lack else {}
    except Down:
        quote = {}   # these stocks stay without the last candle; scan() counts them as late
    for sym, f in have.items():
        f = fill_close(f, quote.get(sym)).dropna(subset=["Close"])
        days = [i.date().isoformat() for i in f.index]
        if days and days[-1] == now.date().isoformat() and (now.hour, now.minute) < (16, 15):
            f, days = f.iloc[:-1], days[:-1]  # the session is still open: an unfinished candle is not a candle
        if days:
            out[sym] = {"d": days,  **{a: [float(v) for v in f[c]] for a, c in (("o", "Open"), ("h", "High"), ("l", "Low"), ("c", "Close"), ("v", "Volume"))}}
    return out, reason(Exception(ear.text)) if ear.text.strip() else "few"


trouble = {"why": None}   # why candles were missing in the last round


def candles(symbols):
    """Everything once, then only what is missing, up to 3 more rounds with growing waits. When half a batch fails Yahoo is blocking us: stop
    asking, wait, and go on from there."""
    out, now, todo = {}, dt.datetime.now(NY), list(dict.fromkeys(symbols))
    for wait in (0, *CANDLE_WAITS):
        if wait:
            print(f"no candles yet for {len(todo)} stocks ({trouble['why']}); next try in {wait}s:", " ".join(todo)[:200])
            if not pause(wait):
                break
            if trouble["why"] == "blocked":
                new_session()
        lost, rest = [], todo
        while rest:
            part, rest = rest[:40], rest[40:]
            got, why = batch(part, now)
            out.update(got)
            miss = [s for s in part if s not in got]
            lost += miss
            if miss:
                trouble["why"] = why
            if len(miss) * 2 >= len(part):
                break
            time.sleep(2)
        todo = rest + lost   # first the ones that were not asked for yet
        if not todo:
            break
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


def read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save(path, doc):
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(path + ".tmp", path)


def this_morning(ts, now=None):
    """Written after 04:00 Israel time today? The same rule as morning_kick.py. The crons of GitHub come hours late, and until 2027-01-01 each
    of them ran everything again ("less than 5 hours ago" was already over)."""
    now = now or dt.datetime.now(IL)
    return ts / 1000 >= now.replace(hour=4, minute=0, second=0, microsecond=0).timestamp()


def fresh(now=None):
    """A full report of this morning exists: the later crons have nothing to do. A partial one is not enough."""
    d = read(OUT)
    return bool(d.get("ts")) and not d.get("partial") and this_morning(d["ts"], now)


def main():
    if os.environ.get("GITHUB_EVENT_NAME") == "schedule" and fresh():
        print("this morning's full report is already here")
        return
    try:
        scan()
    except Exception as e:
        why = e.why if isinstance(e, Down) else "error"
        save(STATE, {"ts": int(time.time() * 1000), "ok": False, "why": why})
        if isinstance(e, Down):
            sys.exit(f"{why}: {e}; keeping the previous report")
        raise
    save(STATE, {"ts": int(time.time() * 1000), "ok": True})


def scan():
    quotes = screen()
    if len(quotes) < 50:
        raise Down("few", f"only {len(quotes)} stocks in the screen")
    bars = candles(["SPY"] + [x["symbol"] for x in quotes])
    none = [x["symbol"] for x in quotes if x["symbol"] not in bars]
    why = trouble["why"] if none else None
    partial = len(none) > 0.05 * len(quotes)
    if len(none) > 0.5 * len(quotes):
        raise Down(why or "few", f"candles for {len(quotes) - len(none)} of {len(quotes)} stocks only")
    if "SPY" not in bars:
        raise Down(trouble["why"] or "few", "no candles for SPY")
    listed, young, near, sec, spy = [], [], [], sectors(), bars.get("SPY")
    for x in quotes:
        ok, year = gagula1(x, bars[x["symbol"]]) if x["symbol"] in bars else (False, None)
        if ok:
            listed.append(x)
        if year is not None and 25 < year < 40:
            near.append(f"{x['symbol']}:{year:.1f}")
        if year is None and x["symbol"] in bars:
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
    rows, fails, checked, missing, deals = [], {}, 0, none[:], []
    newest = max(b["d"][-1] for b in bars.values())
    late = [x["symbol"] for x in cand if bars[x["symbol"]]["d"][-1] != newest]
    if spy["d"][-1] != newest or len(late) > 0.1 * len(cand):  # better yesterday's report, marked as such, than an empty one; morning_kick.py tries again
        raise Down("late", f"{len(late)} of {len(cand)} stocks have no candle of {newest} yet (SPY: {spy['d'][-1]})")
    old = read(OUT)
    if partial and old.get("date") == newest and (not old.get("partial") or old["partial"]["none"] <= len(none)):
        raise Down(why or "few", f"{len(none)} stocks without candles, and the report we have of {newest} is fuller")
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
    if partial:
        doc["partial"] = {"none": len(none), "of": len(quotes), "why": why or "few"}
    save(OUT, doc)
    print({k: doc[k] for k in ("date", "screened", "cand", "checked", "missing", "deals", "fails", "market", "watch_total")}, "partial:", doc.get("partial"))
    for r in doc["pass"] + watch:
        print(r["grade"], r["sym"], r["sector"], r["score"], r["range"], r["rs"]["say"], r["shakeout"], r["top"], r["bars_n"], "missing:", [k for k in TESTS if r["tests"][k] is False], "earn", r["earn_days"], r["when"] if r["grade"] == "pass" else "")
    for r in doc["pass"]:  # a short tail in the run log, to look at each full pass by eye
        b = bars[r["sym"]]
        print(r["sym"], " ".join(f"{b['d'][i][5:]}:{b['o'][i]:.2f}/{b['h'][i]:.2f}/{b['l'][i]:.2f}/{b['c'][i]:.2f}" for i in range(len(b["c"]) - 30, len(b["c"]))))


if __name__ == "__main__":
    main()
