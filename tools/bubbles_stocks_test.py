"""python3 tools/bubbles_stocks_test.py -> "OK — bubbles stocks". The stock list of the bubbles page: filters, names, order, fallbacks."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import fetch_bubbles as b  # noqa: E402

LET = "abcdefghij"


def nm(i):
    return "".join(LET[int(c)] for c in f"{i:04d}") + " works"


qs = [{"symbol": f"S{i}", "marketCap": 1e12 - i, "regularMarketPrice": 10.0, "regularMarketChangePercent": 1.5, "regularMarketVolume": 7, "quoteType": "EQUITY",
       "exchange": "NYQ", "longName": nm(i)} for i in range(1200)]
qs += [{**qs[0], "symbol": "GOOGL", "marketCap": 3e12, "longName": "Alphabet Inc."}, {**qs[0], "symbol": "GOOG", "marketCap": 2e12, "longName": "Alphabet Inc."},
       {**qs[0], "symbol": "X-PA", "marketCap": 9e12}, {**qs[0], "symbol": "OTC", "exchange": "PNK", "marketCap": 9e12}, {**qs[0], "symbol": "SPY", "quoteType": "ETF", "marketCap": 9e12}]
L = b.yahoo_list(qs, {"S0": ["Old Name", "Finance", "Major Banks", "Canada"]}, {"S1": "Healthcare"})
assert len(L) == b.TOP_N and L[0]["s"] == "GOOGL" and "GOOG" not in [x["s"] for x in L] and not {"X-PA", "OTC", "SPY"} & {x["s"] for x in L}
assert (L[1]["n"], L[1]["sec"], L[1]["ind"], L[1]["cty"]) == ("Old Name", "Finance", "Major Banks", "Canada") and L[2]["sec"] == "Health Care"
two = [{**qs[0], "symbol": s, "marketCap": c, "longName": "Berkshire Hathaway Inc."} for s, c in (("BRK-A", 5e12), ("BRK-B", 4e12))]
top = b.yahoo_list(qs + two, {"BRK-B": ["Berkshire Hathaway Inc.", "", "", ""]}, {})[0]["s"]
assert top == "BRK-B", top
assert b.stock_lite(L[1], None)["c"]["d"] == 1.5


def boom(*a, **k):
    raise RuntimeError("down")


b.yahoo_rows = b.screener = boom
old = [{"s": f"S{i}", "n": "n", "cap": 5, "p": 2.0, "c": {"d": 1}, "sec": "", "ind": "", "cty": ""} for i in range(900)]
b.load_json = lambda name, default: {"rows": old} if name == "stocks.json" else default
assert b.stock_list()[1] == "previous list" and len(b.stock_list()[0]) == 900
b.load_json = lambda name, default: default
assert b.stock_list()[1] == "fixed list"
print("OK — bubbles stocks")
