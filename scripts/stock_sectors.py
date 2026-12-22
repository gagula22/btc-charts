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


def rows(quotes, seen):
    """-> [[symbol, exchange, name, day, year, high]] by market value; a stock is listed once, in the first sector that has it.
    day / year / high are only the stock's PLACE inside the sector (0 = first): by the last session's change, by the 52-week change, and by how
    close it is to its 52-week high. The page sorts with them; the numbers behind them are not published."""
    out = []
    for sym, x in quotes.items():
        if x.get("quoteType") != "EQUITY" or x.get("exchange") not in scan.EXCH or "-P" in sym or sym in seen:
            continue
        seen.add(sym)
        hi, p = x.get("fiftyTwoWeekHigh"), x.get("regularMarketPrice")
        out.append((x.get("marketCap") or 0, [sym, scan.EXCH[x["exchange"]], (x.get("shortName") or sym)[:40].strip()],
                    (x.get("regularMarketChangePercent"), x.get("fiftyTwoWeekChangePercent") or None, p / hi if p and hi else None)))
    out.sort(key=lambda r: -r[0])
    for k in range(3):  # a missing number goes last
        for place, r in enumerate(sorted(out, key=lambda r: (r[2][k] is None, -(r[2][k] or 0)))):
            r[1].append(place)
    return [r[1] for r in out]


def main():
    bars = scan.candles([*ETF.values(), "SPY"])
    lost = [t for t in [*ETF.values(), "SPY"] if t not in bars]
    if lost:
        sys.exit(f"no candles for {lost}; keeping the previous lists")
    seen, sectors = set(), []
    for name, etf in ETF.items():
        stocks = rows(scan.ask(("eq", "sector", name), ("gt", "intradaymarketcap", 2_000_000_000), ("gt", "avgdailyvol3m", 100_000)), seen)
        if len(stocks) < 20:
            sys.exit(f"only {len(stocks)} stocks in {name}; keeping the previous lists")
        sectors.append({"name": name, "etf": etf, "ch": change(bars[etf]["c"]), "stocks": stocks})
        print(name, etf, sectors[-1]["ch"], len(stocks))
    doc = {"ts": int(time.time() * 1000), "date": bars["SPY"]["d"][-1], "spy": change(bars["SPY"]["c"]), "sectors": sectors}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
