"""stock_sectors.py — the lists behind stocks.html, "מניות לפי סקטורים" (asked by Moshe 2026-12-22).

US-listed stocks over $2B with an average volume over 100K, by sector, biggest market value first, and how each sector did (its SPDR sector ETF)
against SPY. Lists and order come from Yahoo Finance; prices are NOT stored or published here: the page shows them in TradingView's own widget.
Output: data/stocksectors.json. Run by .github/workflows/stock-scan.yml after scripts/stock_scan.py.
"""
import json
import os
import sys
import time

import stock_scan as scan

OUT = os.path.join(scan.ROOT, "data", "stocksectors.json")
ETF = {"Technology": "XLK", "Healthcare": "XLV", "Financial Services": "XLF", "Energy": "XLE", "Industrials": "XLI", "Communication Services": "XLC",
       "Consumer Cyclical": "XLY", "Consumer Defensive": "XLP", "Basic Materials": "XLB", "Real Estate": "XLRE", "Utilities": "XLU"}
DAYS = (1, 5, 21, 63)  # last session, week, month, three months


def change(closes):
    return [round((closes[-1] / closes[-1 - n] - 1) * 100, 1) for n in DAYS]


def new_highs(quotes):
    """Symbols whose last session reached the 52-week high: for them Yahoo's 52-week high already includes that session."""
    return [s for s, x in quotes.items() if x.get("fiftyTwoWeekHigh") and (x.get("regularMarketDayHigh") or 0) >= x["fiftyTwoWeekHigh"] * 0.9999]


def earlier_high(b):
    """The highest price of the year BEFORE the last session, so a stock that broke out shows a plus."""
    h = b["h"][-253:-1]
    return max(h) if len(h) >= 20 else None


def rows(quotes, seen, before=None):
    """-> [[symbol, exchange, name, day, year, high, vs]] by market value; a stock is listed once, in the first sector that has it.
    day / year / high are only the stock's PLACE inside the sector (0 = first): by the last session's change, by the 52-week change, and by how
    it stands against its 52-week high. The page sorts with them. vs: the last close against that high, in percent (minus = below it,
    plus = above the high of the year before the last session). No prices are published."""
    out = []
    for sym, x in quotes.items():
        if x.get("quoteType") != "EQUITY" or x.get("exchange") not in scan.EXCH or "-P" in sym or sym in seen:
            continue
        seen.add(sym)
        hi, p = (before or {}).get(sym) or x.get("fiftyTwoWeekHigh"), x.get("regularMarketPrice")
        vs = round((p / hi - 1) * 100, 1) + 0.0 if p and hi else None
        out.append((x.get("marketCap") or 0, [sym, scan.EXCH[x["exchange"]], (x.get("shortName") or sym)[:40].strip()],
                    (x.get("regularMarketChangePercent"), x.get("fiftyTwoWeekChangePercent") or None, vs)))
    out.sort(key=lambda r: -r[0])
    for k in range(3):  # a missing number goes last
        for place, r in enumerate(sorted(out, key=lambda r: (r[2][k] is None, -(r[2][k] or 0)))):
            r[1].append(place)
    for r in out:
        r[1].append(r[2][2])
    return [r[1] for r in out]


def main():
    bars = scan.candles([*ETF.values(), "SPY"])
    lost = [t for t in [*ETF.values(), "SPY"] if t not in bars]
    if lost:
        sys.exit(f"no candles for {lost}; keeping the previous lists")
    quotes = {name: scan.ask(("eq", "sector", name), ("gt", "intradaymarketcap", 2_000_000_000), ("gt", "avgdailyvol3m", 100_000)) for name in ETF}
    fresh = sorted({s for q in quotes.values() for s in new_highs(q)})
    before = {s: earlier_high(b) for s, b in scan.candles(fresh).items()} if fresh else {}
    print("reached the 52-week high in the last session:", len(fresh), "with candles:", len(before), " ".join(fresh)[:600])
    seen, sectors = set(), []
    for name, etf in ETF.items():
        stocks = rows(quotes[name], seen, before)
        if len(stocks) < 20:
            sys.exit(f"only {len(stocks)} stocks in {name}; keeping the previous lists")
        sectors.append({"name": name, "etf": etf, "ch": change(bars[etf]["c"]), "stocks": stocks})
        print(name, etf, sectors[-1]["ch"], len(stocks), "above:", [(r[0], r[6]) for r in stocks if (r[6] or 0) > 0][:8])
    doc = {"ts": int(time.time() * 1000), "date": bars["SPY"]["d"][-1], "spy": change(bars["SPY"]["c"]), "sectors": sectors}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
