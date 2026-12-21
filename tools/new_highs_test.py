#!/usr/bin/env python3
"""Offline test for scripts/new_highs.py (no network): fake CoinGecko + Binance answers.
Run: python3 tools/new_highs_test.py  -> must end with "OK — new highs"."""
import importlib.util, json, os, tempfile
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("nh", os.path.join(ROOT, "scripts", "new_highs.py"))
nh = importlib.util.module_from_spec(spec); spec.loader.exec_module(nh)
tmp = tempfile.mkdtemp(); nh.OUT = os.path.join(tmp, "newhighs.json")
now = datetime.now(timezone.utc); today = now.replace(hour=0, minute=0, second=0, microsecond=0)

def series(days, base, last_high, last_close):
    out = []
    for i in range(days, 0, -1):
        d = today - timedelta(days=i)
        out.append([int(d.timestamp() * 1000), "0", str(base), "0", str(base * 0.99), "0", 0, "1000000"])
    out.append([int(today.timestamp() * 1000), "0", str(last_high), "0", str(last_close), "0", 0, "3000000"])
    return out

K = {
    "AAA": series(399, 100, 101, 100.5),        # above every window: 1M,3M,6M,52W
    "BBB": series(120, 100, 101, 100.5),        # only 120 days of history: 1M,3M only
    "CCC": series(399, 100, 99, 98),            # no new high
    "DDD": series(399, 100, 150, 149),          # new all-time high too
}
CGROWS = [{"id": "a", "symbol": "aaa", "name": "Aaa", "market_cap_rank": 1, "ath": 500, "ath_date": "2021-01-01T00:00:00Z"},
          {"id": "u", "symbol": "usdt", "name": "Tether", "market_cap_rank": 2, "ath": 1.3, "ath_date": "2018-01-01"},
          {"id": "w", "symbol": "wbtc", "name": "Wrapped BTC", "market_cap_rank": 3, "ath": 1, "ath_date": "2018-01-01"},
          {"id": "b", "symbol": "bbb", "name": "Bbb", "market_cap_rank": 4, "ath": 900, "ath_date": "2024-01-01"},
          {"id": "c", "symbol": "ccc", "name": "Ccc", "market_cap_rank": 5, "ath": 900, "ath_date": "2024-01-01"},
          {"id": "d", "symbol": "ddd", "name": "Ddd", "market_cap_rank": 6, "ath": 150, "ath_date": today.strftime("%Y-%m-%d") + "T10:00:00Z"},
          {"id": "x", "symbol": "xxx", "name": "Not on Binance", "market_cap_rank": 7, "ath": 1, "ath_date": "2024-01-01"}]

def fake(url, timeout=30):
    if "exchangeInfo" in url:
        return {"symbols": [{"baseAsset": b, "quoteAsset": "USDT", "status": "TRADING"} for b in ["AAA", "BBB", "CCC", "DDD", "USDT", "WBTC"]]}
    if "coingecko" in url:
        return CGROWS
    sym = url.split("symbol=")[1].split("USDT")[0]
    return K[sym]

nh.get_json = fake
json.dump({"events": [], "ath_mem": {"DDD": 120}}, open(nh.OUT, "w"))
assert nh.main() == 0
o = json.load(open(nh.OUT))
got = {r["sym"]: r["crit"] for r in o["today"]}
assert o["universe"] == 4, o["universe"]
assert got == {"DDD": ["ATH", "52W", "6M", "3M", "1M"], "AAA": ["52W", "6M", "3M", "1M"], "BBB": ["3M", "1M"]}, got
assert [r["sym"] for r in o["today"]] == ["DDD", "AAA", "BBB"]
d = next(r for r in o["today"] if r["sym"] == "DDD")
assert d["old"]["ATH"] == 120 and abs(d["over"]["ATH"] - (149 / 120 - 1) * 100) < 0.01, d
assert len(o["events"]) == 11, len(o["events"])
# second run: no duplicate events
assert nh.main() == 0
assert len(json.load(open(nh.OUT))["events"]) == 11
# close check: an event from yesterday whose close fell back below the old high -> failed
o = json.load(open(nh.OUT)); y = (today - timedelta(days=1)).strftime("%Y-%m-%d")
o["events"].append({"id": "CCC|1M|" + y, "sym": "CCC", "name": "Ccc", "crit": "1M", "day": y, "t": 1, "price": 101, "old": 100.5, "rvol": 1})
json.dump(o, open(nh.OUT, "w")); nh.main()
e = next(x for x in json.load(open(nh.OUT))["events"] if x["id"] == "CCC|1M|" + y)
assert e["close_state"] == "failed" and e["close"] == 99.0, e
# a coin no longer in the universe still gets its close check
o = json.load(open(nh.OUT))
o["events"].append({"id": "EEE|1M|" + y, "sym": "EEE", "name": "Eee", "crit": "1M", "day": y, "t": 1, "price": 101, "old": 98.5, "rvol": 1})
json.dump(o, open(nh.OUT, "w")); K["EEE"] = series(399, 100, 99, 98); nh.main()
e = next(x for x in json.load(open(nh.OUT))["events"] if x["id"] == "EEE|1M|" + y)
assert e["close_state"] == "held" and e["close"] == 99.0, e
print("OK — new highs")
