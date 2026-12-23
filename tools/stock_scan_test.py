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
print("OK — stock scan")
