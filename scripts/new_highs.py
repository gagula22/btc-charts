#!/usr/bin/env python3
"""New highs on the top-100 coins (Moshe, 2026-12-16) -> data/newhighs.json.

Runs every 15 minutes from the data loop (update-data.yml). For each of the 100 largest coins by market cap that trade
against USDT on Binance spot (stablecoins, wrapped/staked copies and gold tokens are left out) it checks whether
today's daily candle (UTC) made a new high over the previous:
    1M = 30 days, 3M = 91 days, 6M = 182 days, 52W = 365 days, ATH = all time (CoinGecko's ath / ath_date).
Every criterion a coin meets is listed (Moshe: "if it meets more than one, show all of them").
A coin's history must cover the whole window, so a freshly listed coin never "makes a 1-year high" on day 40.

Events: an event "SYM|crit|day" is written once, the first time the coin crosses that high that day. The browser
(assets/snapshot.js) turns new events into a bell entry: a pop-up only for 52W / ATH (Moshe chose option A), the rest
go into the bell quietly. After the day's candle closes, every event gets a Wyckoff check: closed above the old high
("held" = breakout accepted) or back below it ("failed" = possible upthrust / UT).

Sources: CoinGecko /coins/markets (one call: the top-250 list, rank, ATH) and Binance daily klines from
data-api.binance.vision (reachable from GitHub's US runners; api.binance.com answers 451 there).
"""
import json
import os
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "newhighs.json")
MARKETS = os.path.join(ROOT, "data", "markets.json")
BIN = "https://data-api.binance.vision"
CG = "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1"
UA = {"User-Agent": "btc-charts (github.com/gagula22/btc-charts)"}
N = 100
WINDOWS = [("1M", 30), ("3M", 91), ("6M", 182), ("52W", 365)]
ORDER = ["ATH", "52W", "6M", "3M", "1M"]          # highest criterion first
KEEP_DAYS = 14

STABLE = {"USDT", "USDC", "DAI", "FDUSD", "TUSD", "USDE", "USDS", "PYUSD", "USDD", "USD1", "BUSD", "RLUSD", "USDX", "USDP",
          "GUSD", "FRAX", "LUSD", "EURC", "EURT", "USDF", "USDG", "USDB", "USDY", "USD0", "SUSD", "CRVUSD", "GHO", "USDL",
          "BFUSD", "USDTB", "USDA", "AEUR", "EURI", "XUSD", "U", "BSC-USD", "SUSDE", "SUSDS", "SYRUPUSDC", "SYRUPUSDT"}
WRAPPED = {"WBTC", "WETH", "STETH", "WSTETH", "WEETH", "EETH", "CBBTC", "RETH", "CBETH", "LBTC", "SOLVBTC", "BNSOL",
           "JITOSOL", "MSOL", "WBETH", "METH", "EZETH", "RSETH", "WBNB", "WTRX", "WHYPE", "BTCB", "TBTC", "CLBTC", "FBTC",
           "JUPSOL", "BBSOL", "OSETH", "SWETH", "PUFETH", "LSETH", "STHYPE", "KHYPE", "WSOL", "WAVAX", "WPOL", "WMATIC",
           "XAUT", "PAXG", "KAU", "KAG"}


def get_json(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return default


def binance_usdt():
    """Symbols trading against USDT on Binance spot right now."""
    j = get_json(f"{BIN}/api/v3/exchangeInfo?permissions=SPOT", timeout=60)
    return {s["baseAsset"] for s in j.get("symbols", []) if s.get("quoteAsset") == "USDT" and s.get("status") == "TRADING"}


def coin_list():
    """CoinGecko top-250 (rank, name, ATH); falls back to the site's own data/markets.json (no ATH then)."""
    try:
        rows = get_json(CG)
        return [{"id": r["id"], "sym": str(r["symbol"]).upper(), "name": r["name"], "rank": r.get("market_cap_rank"),
                 "ath": r.get("ath"), "ath_date": (r.get("ath_date") or "")[:10]} for r in rows], True
    except Exception as e:  # noqa: BLE001
        print(f"new_highs: CoinGecko failed ({e}), using data/markets.json without ATH", file=sys.stderr)
        m = load(MARKETS, {}).get("coins", [])
        return [{"id": r.get("id"), "sym": str(r.get("symbol", "")).upper(), "name": r.get("name"), "rank": r.get("rank"),
                 "ath": None, "ath_date": ""} for r in m], False


def klines(sym):
    """Daily candles, oldest first: [open_ms, high, close, volume]. 400 days = 52 weeks + spare."""
    for i in range(3):
        try:
            k = get_json(f"{BIN}/api/v3/klines?symbol={sym}USDT&interval=1d&limit=400")
            return [[int(x[0]), float(x[2]), float(x[4]), float(x[7])] for x in k]  # x[7] = quote volume (USDT)
        except Exception:  # noqa: BLE001
            time.sleep(1 + i)
    return []


def day_of(ms):
    return datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%Y-%m-%d")


def check(coin, k, now, prev_ath):
    """The criteria today's candle meets, with the old high of each."""
    today = now.strftime("%Y-%m-%d")
    if len(k) < 2 or day_of(k[-1][0]) != today:
        return None
    hi, price, vol = k[-1][1], k[-1][2], k[-1][3]
    prior = k[:-1]
    met = {}
    for name, w in WINDOWS:
        if len(prior) < w:  # not enough history for this window
            continue
        old = max(x[1] for x in prior[-w:])
        if hi > old:
            met[name] = old
    ath, ath_day = coin.get("ath"), coin.get("ath_date")
    if ath and (ath_day == today or hi >= ath * 0.9995):
        met["ATH"] = prev_ath if prev_ath and prev_ath < hi else None   # None = the old ATH is not known yet
    if not met:
        return None
    vols = [x[3] for x in prior[-20:]]
    avg = sum(vols) / len(vols) if vols else 0
    frac = max(0.1, (now - now.replace(hour=0, minute=0, second=0, microsecond=0)).total_seconds() / 86400)
    rvol = round(vol / (avg * frac), 2) if avg else None
    crits = [c for c in ORDER if c in met]
    return {"sym": coin["sym"], "name": coin["name"], "rank": coin["rank"], "id": coin["id"], "price": price, "high": hi,
            "crit": crits, "old": {c: met[c] for c in crits},
            "over": {c: round((price / met[c] - 1) * 100, 2) for c in crits if met[c]}, "rvol": rvol}


def main():
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    st = load(OUT, {})
    events = st.get("events", [])
    ath_mem = st.get("ath_mem", {})   # last ATH seen before today, per coin (CoinGecko already shows the new one)
    try:
        on_binance = binance_usdt()
    except Exception as e:  # noqa: BLE001
        print(f"new_highs: Binance exchangeInfo failed: {e}", file=sys.stderr)
        return 0
    coins, have_ath = coin_list()
    uni, seen = [], set()
    for c in coins:
        s = c["sym"]
        if s in seen or s in STABLE or s in WRAPPED or s not in on_binance:
            continue
        seen.add(s)
        uni.append(c)
        if len(uni) >= N:
            break
    with ThreadPoolExecutor(max_workers=6) as ex:
        ks = dict(zip([c["sym"] for c in uni], ex.map(lambda c: klines(c["sym"]), uni)))
    rows = []
    for c in uni:
        k = ks.get(c["sym"]) or []
        prev = ath_mem.get(c["sym"])
        r = check(c, k, now, prev)
        if have_ath and c.get("ath") and c.get("ath_date") and c["ath_date"] < today:
            ath_mem[c["sym"]] = c["ath"]          # remember the standing ATH for the day it is broken
        if r:
            rows.append(r)
    # events: the first time a coin crosses a given high on a given day
    have = {e["id"] for e in events}
    t = int(now.timestamp() * 1000)
    for r in rows:
        for cr in r["crit"]:
            eid = f"{r['sym']}|{cr}|{today}"
            if eid not in have:
                events.append({"id": eid, "sym": r["sym"], "name": r["name"], "crit": cr, "day": today, "t": t,
                               "price": r["price"], "old": r["old"].get(cr), "rvol": r["rvol"]})
    # Wyckoff check after the close: did the day's close hold above the old high?
    # (a coin that has since dropped out of the top 100 still gets its candles, 2026-12-21: EGLD's 20.12 event stayed open)
    need = {e["sym"] for e in events if e["day"] < today and not e.get("close_state") and e.get("old") and e["sym"] not in ks}
    for sym in need:
        ks[sym] = klines(sym)
    for e in events:
        if e["day"] >= today or e.get("close_state") or not e.get("old"):
            continue
        k = ks.get(e["sym"]) or []
        c = next((x for x in k if day_of(x[0]) == e["day"]), None)
        if c:
            e["close"] = c[2]
            e["close_state"] = "held" if c[2] > e["old"] else "failed"
    lim = datetime.fromtimestamp(now.timestamp() - KEEP_DAYS * 86400, timezone.utc).strftime("%Y-%m-%d")
    events = [e for e in events if e["day"] >= lim][-600:]
    rows.sort(key=lambda r: (ORDER.index(r["crit"][0]), r["rank"] or 999))
    out = {"updated": now.isoformat(timespec="seconds"), "day": today, "universe": len(uni), "ath_source": have_ath,
           "today": rows, "events": events, "ath_mem": ath_mem}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"new_highs: {len(uni)} coins checked, {len(rows)} at a new high today, {len(events)} events kept")
    return 0


if __name__ == "__main__":
    sys.exit(main())
