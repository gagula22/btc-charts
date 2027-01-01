"""Offline test of scripts/stock_scan.py on synthetic candles: a textbook shakeout + LPS passes, broken variants do not."""
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import stock_scan as s  # noqa: E402


def build(tail):
    path = [50 + i * 0.12 for i in range(220)]                                # long, calm up trend
    for a, z, n in ((76, 92, 12), (92, 74, 12), (74, 91, 12), (91, 75, 12), (75, 98, 32), (98, 104, 8), (104, 96, 8), (96, 103, 8), (103, 93, 7), (93, 106, 9)):  # range, then a shakeout under 96
        path += [a + (z - a) * (i + 1) / n for i in range(n)]
    bars = [(p, p + .7, p - .7, p + .2) for p in path] + tail
    d, days = dt.date(2025, 1, 1), []
    while len(days) < len(bars):
        if d.weekday() < 5:
            days.append(d.isoformat())
        d += dt.timedelta(1)
    return {"d": days, **{k: [x[i] for x in bars] for i, k in enumerate("ohlc")}}


GOOD = [(105.8, 106, 105.2, 105.4), (105.4, 105.7, 104.9, 105.1), (105.1, 105.4, 104.7, 105)]
r = s.evaluate(build(GOOD), 30)
assert s.grade(r) == "pass", r
assert r["shakeout"][1] < r["shakeout"][2] and r["bars_n"] == 3 and r["entry"] == 105.41 and r["stop"] == 104.69, r
w, days = r["when"], build(GOOD)["d"]
assert set(w) == set(s.TESTS) and w["bars"] == [days[-3], days[-1]] and w["half"] == [days[-1]] and w["shake"][0] < w["buyers"][0] < w["first"][0], w
one = s.evaluate(build(GOOD[:1]), 30)
assert one["tests"]["bars"] is False and s.grade(one) == "watch", one
big = s.evaluate(build([(105.8, 106, 101, 101.2), GOOD[1]]), 30)
assert big["tests"]["seller"] is False, big
assert s.grade(s.evaluate(build(GOOD), 3)) == "no"                             # a report within a week
assert s.evaluate(build(GOOD))["tests"]["earn"] is None                       # unknown date is said, not guessed
assert s.evaluate({k: v[:215] for k, v in build(GOOD).items()}, 30) is None   # a straight line has no swings: nothing to grade
deal = {k: v[:] for k, v in build([]).items()}
for i in range(300, len(deal["c"])):
    deal["o"][i], deal["h"][i], deal["l"][i], deal["c"][i] = 130, 130.4, 129.8, 130.1
assert s.looks_like_deal(deal) and not s.looks_like_deal(build(GOOD))
g = build(GOOD)
ok, year = s.gagula1({}, g)
assert year is not None and ok == (year > 30), (ok, year)
# the last meal does not have to break the old low (8.5)
assert r["shakeout"][2] > r["shakeout"][1] and r["range"][1] < r["range"][2], r["range"]
rs = s.evaluate(build(GOOD), 30, {k: ([x * 0 + 100 for x in v] if k != "d" else v) for k, v in build(GOOD).items()})["rs"]
assert rs["say"] == "strong" and rs["m3"][1] == 0, rs                          # against a flat index a rising stock is stronger
assert s.gagula1({}, {k: v[-200:] for k, v in g.items()}) == (False, None)    # listed less than a year ago: no year change
import stock_sectors as sec  # noqa: E402

qs = {"B": {"quoteType": "EQUITY", "exchange": "NYQ", "marketCap": 5, "regularMarketChangePercent": 2.0}, "A": {"quoteType": "EQUITY", "exchange": "NMS", "marketCap": 9, "shortName": "Aaa",
                                                                                        "regularMarketChangePercent": -1.0, "fiftyTwoWeekChangePercent": 8},
      "C-PA": {"quoteType": "EQUITY", "exchange": "NYQ", "marketCap": 7}, "D": {"quoteType": "ETF", "exchange": "NYQ", "marketCap": 7}}
assert sec.rows(qs, set()) == [["A", "NASDAQ", "Aaa", 1, 0, 0, None], ["B", "NYSE", "B", 0, 1, 1, None]]
hq = {s: {"quoteType": "EQUITY", "exchange": "NYQ", "marketCap": 1, "regularMarketPrice": p, "fiftyTwoWeekHigh": 110.0, "regularMarketDayHigh": h}
      for s, p, h in (("UP", 108.0, 110.0), ("LOW", 88.0, 90.0))}
assert sec.new_highs(hq) == ["UP"] and sec.earlier_high({"h": [100.0] * 30 + [110.0]}) == 100.0
assert {r[0]: r[5:] for r in sec.rows(hq, set(), {"UP": 100.0})} == {"UP": [0, 8.0], "LOW": [1, -20.0]}   # above the old high: plus
assert sec.change([100.0] * 63 + [110.0]) == [10.0] * 4

# Yahoo's last candle without a close (2026-12-23): filled from a quote of the same day only
import pandas as pd  # noqa: E402
import stock_scan as sc  # noqa: E402

fr = pd.DataFrame({"Low": [1.0, 1.0], "High": [2.0, 2.0], "Close": [1.5, float("nan")]}, index=pd.to_datetime(["2026-12-21", "2026-12-22"]))
assert sc.fill_close(fr, ("2026-12-22", 1.7))["Close"].iloc[-1] == 1.7
for q in (None, ("2026-12-21", 1.7), ("2026-12-22", 3.0)):
    assert sc.fill_close(fr, q)["Close"].isna().iloc[-1]

# ---------- Yahoo fails (asked by Moshe 2027-01-01). A made-up Yahoo: 100 stocks, and a switch for what goes wrong ----------
import logging  # noqa: E402
import tempfile  # noqa: E402
import types  # noqa: E402

SYMS = [f"S{i:03d}" for i in range(100)]
GOODB = build(GOOD)
LIMIT, SLOW = "YFRateLimitError('Too Many Requests. Rate limited. Try after a while.')", "curl: (28) Operation timed out after 30401 milliseconds"


class Yahoo:
    """screens(n, query) / charts(n, symbols) say what goes wrong in call number n: an error text, or the symbols that do not arrive."""
    def __init__(self, screens=lambda n, q: None, charts=lambda n, part: ()):
        self.screens, self.charts, self.n, self.asked, self.waits = screens, charts, 0, [], []

    def screen(self, q, offset=0, **_):
        self.n += 1
        bad = self.screens(self.n, str(q))
        if bad:
            raise RuntimeError(bad)
        if "Shell" in str(q):
            return {"total": 0, "quotes": []}
        names = SYMS if "sector" not in str(q) or "Energy" in str(q) else []
        return {"total": len(names), "quotes": [{"symbol": x, "quoteType": "EQUITY", "exchange": "NMS", "regularMarketPrice": 105.0, "fiftyTwoWeekHigh": 107.0,
                                                 "fiftyTwoWeekLow": 60.0, "fiftyTwoWeekChangePercent": 40.0} for x in names][offset:]}

    def download(self, part, **_):
        self.asked.append(list(part))
        lost = self.charts(len(self.asked), part)
        if lost:
            logging.getLogger("yfinance").error(f"{list(lost)}: {LIMIT}")
        idx = pd.to_datetime(GOODB["d"])
        full = pd.DataFrame({"Open": GOODB["o"], "High": GOODB["h"], "Low": GOODB["l"], "Close": GOODB["c"], "Volume": [1e6] * len(idx)}, index=idx)
        return pd.concat({x: full.iloc[:0] if x in lost else full for x in part}, axis=1)


def run(yahoo, old=None, cards=None, event=""):
    """-> (exit text or None, stockscan.json, scanstate.json)"""
    logging.getLogger("yfinance").propagate = False
    logging.getLogger("yfinance").addHandler(logging.NullHandler())
    sys.modules["yfinance"] = types.SimpleNamespace(screen=yahoo.screen, download=yahoo.download, EquityQuery=lambda op, v: f"{op} {v}")
    os.environ["GITHUB_EVENT_NAME"] = event
    sc.patience["left"], sc.trouble["why"] = 480, None
    sc.time = types.SimpleNamespace(time=lambda: 1_798_800_000, sleep=lambda x: yahoo.waits.append(x) if x > 2 else None)
    with tempfile.TemporaryDirectory() as t:
        sc.OUT, sc.STATE, sc.CARDS = (os.path.join(t, x) for x in ("scan.json", "state.json", "cards.json"))
        for path, d in ((sc.OUT, old), (sc.CARDS, cards)):
            if d:
                sc.save(path, d)
        end = None
        try:
            with open(os.devnull, "w") as quiet:
                keep, sys.stdout = sys.stdout, quiet
                try:
                    sc.main()
                finally:
                    sys.stdout = keep
        except SystemExit as e:
            end = str(e)
        return end, sc.read(sc.OUT), sc.read(sc.STATE)


last = GOODB["d"][-1]
OLD = {"ts": 1, "date": "2020-01-01", "pass": [], "watch": []}
# a good day
y = Yahoo()
end, d, state = run(y)
assert end is None and state["ok"] and d["date"] == last and "partial" not in d and d["missing"] == [] and y.waits == [] and len(d["pass"]) + len(d["watch"]) + len(d["deals"]) + sum(d["fails"].values()) > 0, (end, state)
assert y.asked[0][0] == "SPY"
# one request fails once: one wait, the same report
want = {**d, "ts": 0}
y = Yahoo(screens=lambda n, q: SLOW if n == 1 else None)
end, d, state = run(y)
assert end is None and {**d, "ts": 0} == want and y.waits == [10]
# one sector never answers (29 and 30 December): the report is complete, the sector is yesterday's
cards = {"sec": list(sc.SECTORS), "ind": [], "rows": [["NASDAQ:" + x, "", sc.SECTORS.index("Energy"), None] for x in SYMS]}
y = Yahoo(screens=lambda n, q: SLOW if "Energy" in q else None)
end, d, state = run(y, cards=cards)
assert end is None and {**d, "ts": 0} == want and y.waits == [10, 30, 90], (end, y.waits)
assert all(r["sector"] is None for r in (lambda r: r["pass"] + r["watch"])(run(Yahoo(screens=lambda n, q: SLOW if "Energy" in q else None))[1]))   # no yesterday: unknown, not guessed
# one stock does not arrive the first time (CVX on 29 December): only it is asked for again
y = Yahoo(charts=lambda n, part: ["S007"] if n == 1 else ())
end, d, state = run(y)
assert {**d, "ts": 0} == want and y.asked[-1] == ["S007"] and y.waits == [20]
# and when it never arrives it is written in the report
end, d, state = run(Yahoo(charts=lambda n, part: [x for x in part if x == "S007"]))
assert end is None and d["missing"] == ["S007"] and "partial" not in d
# blocked in the middle: stop asking, wait longer every time, go on from there
y = Yahoo(charts=lambda n, part: part if n in (2, 3) else ())
end, d, state = run(y)
assert end is None and {**d, "ts": 0} == want and y.waits == [20, 60] and len(y.asked) == 5, (y.waits, len(y.asked))
# blocked for a fifth of the stocks: a partial report, which does not count as this morning's report
fifth = lambda n, part: [x for x in part if "S020" <= x < "S040"]  # noqa: E731
y = Yahoo(charts=fifth)
end, half, state = run(y, OLD)
assert end is None and half["partial"] == {"none": 20, "of": 100, "why": "blocked"} and half["missing"] == SYMS[20:40] and y.waits == [20, 60, 180], (end, half.get("partial"), y.waits)
at = lambda h, m=0: dt.datetime(2027, 1, 1, h, m, tzinfo=sc.IL)  # noqa: E731
now_ms = at(11, 20).timestamp() * 1000
assert at(11, 20).timestamp() == 1_798_795_200 and sc.this_morning(now_ms, at(13)) and not sc.this_morning(at(3).timestamp() * 1000, at(13))
with tempfile.TemporaryDirectory() as t:
    sc.OUT = os.path.join(t, "x.json")
    for doc, ok in ((half, False), ({**want, "ts": now_ms}, True), ({**want, "ts": at(3).timestamp() * 1000}, False), ({}, False)):
        sc.save(sc.OUT, doc)
        assert sc.fresh(at(13, 46)) is ok, (ok, doc.get("ts"))
# the next scan completes it, and a partial one never replaces a fuller one of the same day
assert {**run(Yahoo(), half)[1], "ts": 0} == want
end, d, state = run(Yahoo(charts=fifth), want)
assert end and d == want and not state["ok"] and state["why"] == "blocked"
# most of the stocks are missing: no report at all
end, d, state = run(Yahoo(charts=lambda n, part: [x for x in part if x > "S020"]), OLD)
assert end and d == OLD and state["why"] == "blocked"
# Yahoo does not answer the whole day, and a whole day of blocking: yesterday's report stays and the reason is written
for text, why in ((SLOW, "silent"), (LIMIT, "blocked"), ("HTTP Error 401: ", "blocked"), ("HTTP Error 503: ", "silent")):
    y = Yahoo(screens=lambda n, q: text)
    end, d, state = run(y, OLD)
    assert end and d == OLD and state == {"ts": 1_798_800_000_000, "ok": False, "why": why} and y.waits == [10, 30, 90] and y.n == 4, (why, state, y.waits)
# the screens answer and no chart does
end, d, state = run(Yahoo(charts=lambda n, part: part), OLD)
assert end and d == OLD and state["why"] == "blocked"
print("OK — stock scan")
