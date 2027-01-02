#!/usr/bin/env python3
"""
Fetches free public data for the BTC charts site and writes it to data/*.json.

Runs every 15 minutes from GitHub Actions (.github/workflows/update-data.yml).
Uses only the Python standard library.

Output format for every series file:  {"series": [[unix_seconds, value], ...]}
One point per UTC day, sorted, values > 0 only where that makes sense.
If a source fails, the previous file is kept untouched (the site keeps working
on the last good data) and the failure is recorded in data/meta.json.
"""
import json
import re
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
UA = "Mozilla/5.0 (compatible; btc-charts-bot/1.0; +https://github.com)"

# blockchain.com charts API (free, no key)
BLOCKCHAIN = {
    "price": "market-price",          # BTC/USD daily
    "market_cap": "market-cap",       # USD
    "mvrv": "mvrv",                   # market value / realized value
    "hash_rate": "hash-rate",         # TH/s
    "miners_revenue": "miners-revenue",  # USD per day
    "supply": "total-bitcoins",       # BTC in circulation
    "difficulty": "difficulty",
    "fees_usd": "transaction-fees-usd",          # USD per day
    "fees_btc": "transaction-fees",              # BTC per day
    "n_tx": "n-transactions",                    # confirmed tx per day
    "addresses": "n-unique-addresses",           # unique addresses used per day
    "tx_volume_usd": "estimated-transaction-volume-usd",
    "block_size": "avg-block-size",              # MB
    "cost_per_tx": "cost-per-transaction",       # USD
    "utxo": "utxo-count",
    "trade_volume": "trade-volume",              # exchange volume USD
}

# Yahoo Finance chart API (free, no key)
YAHOO = {
    "dxy": "DX-Y.NYB", "spx": "^GSPC", "gold": "GC=F", "mstr": "MSTR",
    "ndx": "^IXIC", "dji": "^DJI", "rut": "^RUT", "silver": "SI=F", "oil": "CL=F",
    "copper": "HG=F", "tnx": "^TNX", "vix": "^VIX", "eurusd": "EURUSD=X", "tlt": "TLT",
    "aapl": "AAPL", "tsla": "TSLA", "nvda": "NVDA", "msft": "MSFT", "amzn": "AMZN",
    "googl": "GOOGL", "meta_stock": "META", "coin": "COIN", "mara": "MARA", "riot": "RIOT",
    "ibit": "IBIT", "fbtc": "FBTC", "gbtc": "GBTC", "arkb": "TBIT",
    "usdils": "ILS=X",
    "platinum": "PL=F", "palladium": "PA=F",   # top ticker metals (with gold, silver, copper)
}
# a fund that changed its symbol: the days up to the change stay from our own file, only later days come from the new symbol.
# ARKB (ARK 21Shares) became TBIT (21shares Bitcoin ETF) on 2026-12-15; the site keeps the key "arkb".
RENAMED = {"TBIT": 1797206400}  # 2026-12-14, the last day under the old symbol
# for these Yahoo symbols the daily dollar volume is saved too, as <key>_vol
WITH_VOLUME = {"ibit", "fbtc", "gbtc", "arkb"}


def get_json(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"{url}: {last}")


def get_text(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/csv,*/*"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3 * (i + 1))
    raise RuntimeError(f"{url}: {last}")


def to_daily(points, positive=True):
    """points: iterable of (unix_seconds, value). Keeps the last value per UTC day."""
    by_day = {}
    for t, v in points:
        if v is None:
            continue
        try:
            v = float(v)
        except (TypeError, ValueError):
            continue
        if v != v:  # NaN
            continue
        if positive and v <= 0:
            continue
        day = int(t) // 86400 * 86400
        by_day[day] = v
    return [[d, round(by_day[d], 6)] for d in sorted(by_day)]


def parse_blockchain(payload):
    return to_daily((p["x"], p["y"]) for p in payload.get("values", []))


def parse_yahoo(payload, field="close"):
    res = payload["chart"]["result"][0]
    ts = res.get("timestamp") or []
    quote = res["indicators"]["quote"][0]
    closes = quote.get("close") or []
    if field == "dollar_volume":
        vols = quote.get("volume") or []
        return to_daily((t, (c or 0) * (v or 0)) for t, c, v in zip(ts, closes, vols))
    adj = (res["indicators"].get("adjclose") or [{}])[0].get("adjclose")
    vals = adj if adj and len(adj) == len(ts) else closes
    return to_daily(zip(ts, vals))


def fetch_blockchain(name):
    last = None
    for span in ("all", "20years"):
        url = f"https://api.blockchain.info/charts/{name}?timespan={span}&sampled=false&format=json"
        try:
            series = parse_blockchain(get_json(url))
            if len(series) >= 30:
                return series
            last = RuntimeError(f"too few points ({len(series)})")
        except Exception as e:  # noqa: BLE001
            last = e
    raise last


# CoinMetrics community API (free, no key) — fallback for series blockchain.com no longer serves
COINMETRICS = {"mvrv": "CapMVRVCur"}
# NVT / NVT Signal are computed in the browser from market_cap and tx_volume_usd


def fetch_coinmetrics(metric):
    url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
           f"?assets=btc&metrics={metric}&frequency=1d&page_size=10000&start_time=2010-01-01")
    points = []
    pages = 0
    while url and pages < 20:
        payload = get_json(url)
        for row in payload.get("data", []):
            t = datetime.strptime(row["time"][:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
            points.append((t, row.get(metric)))
        url = payload.get("next_page_url")
        pages += 1
    return to_daily(points)


# Bitbo plots daily CLOSES; blockchain.com's market-price is a 24h average (3-10% off on volatile days),
# so price and market cap come from CoinMetrics first (PriceUSD / CapMrktCurUSD) and blockchain.com second.
CM_FIRST = {"price": "PriceUSD", "market_cap": "CapMrktCurUSD"}


REAL_TO = {}  # key -> the last day that came from blockchain.com itself (later days: FRESH_FALLBACK); kept in meta.json as real_to


def stored(key):
    try:
        with open(os.path.join(DATA, f"{key}.json"), encoding="utf-8") as f:
            return json.load(f)["series"]
    except (OSError, ValueError, KeyError):
        return []


def with_fallback(key, name):
    """blockchain.com first; for keys with a CoinMetrics equivalent, fall back to it."""
    if key in CM_FIRST:
        try:
            return fetch_coinmetrics(CM_FIRST[key]), "CoinMetrics"
        except Exception:  # noqa: BLE001
            pass
    try:
        try:
            series = fetch_blockchain(name)
            REAL_TO[key] = int(series[-1][0])
        except Exception:  # noqa: BLE001  - blockchain.com is down: go on from its last real day in our own file
            if key not in FRESH_FALLBACK or not REAL_TO.get(key):
                raise
            series = [p for p in stored(key) if p[0] <= REAL_TO[key]]
            if len(series) < 30:
                raise
        fresh, fb = extend_fresh(key, series)
        if key in FRESH_FALLBACK:  # days we already completed are never lost, also when the second source is down today
            have = {p[0]: p for p in stored(key) if p[0] > series[-1][0]}
            have.update({p[0]: p for p in fresh[len(series):]})
            fresh = series + [have[t] for t in sorted(have)]
        return fresh, "blockchain.com" + (" + " + fb if fb else "")
    except Exception as e:  # noqa: BLE001
        if key not in COINMETRICS:
            raise
        try:
            return fetch_coinmetrics(COINMETRICS[key]), "CoinMetrics"
        except Exception as e2:  # noqa: BLE001
            raise RuntimeError(f"blockchain.com: {e} | CoinMetrics: {e2}") from e2


# ---------------------------------------------------------------------------------------------------------------------
# Fresh-tail fallback (2026-12-13). blockchain.com sometimes stops publishing new daily points for days (8.12 → 13.12
# all its charts ended on 8.12 although the API answered "ok"), and the site went stale. When its newest point is more
# than a day old, the missing recent days are taken from another free source that answers GitHub's runners (checked in
# probe-onchain.yml) and scaled to blockchain.com's level (median ratio over the overlapping 30 days), so the series
# continues without a jump. The source shows as "blockchain.com + <fallback>".
# utxo and tx_volume_usd (2026-12-22): bitview.space, an open-source index of the whole chain (Bitcoin Research Kit), free, no key.
#   utxo: its count equals mempool.space's to the last unit and blockchain.com's at a constant ratio (1.007, spread 0.0001): exact.
#   tx_volume_usd: blockchain.com subtracts change with a method of its own that nobody else publishes. The nearest series is the
#   value sent from P2SH addresses (correlation 0.91 over 800 days; in a back test of 14-day gaps the typical error was 18% for a day
#   and 9% for the average of the gap; total transfer volume: 24% and 10%). So these days are an ESTIMATE; the site says so (est_from).
_FB_CACHE = {}


def _cm(metric):
    if metric not in _FB_CACHE:
        start = datetime.fromtimestamp(time.time() - 120 * 86400, timezone.utc).strftime("%Y-%m-%d")
        url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
               f"?assets=btc&metrics={metric}&frequency=1d&page_size=1000&start_time={start}")
        rows = get_json(url).get("data", [])
        _FB_CACHE[metric] = {int(datetime.strptime(r["time"][:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()): float(r[metric])
                             for r in rows if r.get(metric) not in (None, "")}
    return _FB_CACHE[metric]


def _mempool(kind):
    if kind not in _FB_CACHE:
        if kind == "difficulty":
            j = get_json("https://mempool.space/api/v1/mining/hashrate/3m")
            pts = sorted((int(d["time"]), float(d["difficulty"])) for d in j.get("difficulty", []))
            out, i, cur = {}, 0, None
            day = int(time.time() - 100 * 86400) // 86400 * 86400
            while day <= time.time():
                while i < len(pts) and pts[i][0] <= day + 86399:
                    cur = pts[i][1]; i += 1
                if cur is not None:
                    out[day] = cur
                day += 86400
            _FB_CACHE[kind] = out
        else:  # block_size: mean block size per day, MB
            j = get_json("https://mempool.space/api/v1/mining/blocks/sizes-weights/3m")
            acc = {}
            for b in j.get("sizes", []):
                d = int(b["timestamp"]) // 86400 * 86400
                a = acc.setdefault(d, [0.0, 0]); a[0] += b["avgSize"] / 1e6; a[1] += 1
            _FB_CACHE[kind] = {d: a[0] / a[1] for d, a in acc.items()}
    return _FB_CACHE[kind]


def _binance_qv():
    if "bqv" not in _FB_CACHE:
        k = get_json("https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=120")
        _FB_CACHE["bqv"] = {int(x[0]) // 1000 // 86400 * 86400: float(x[7]) for x in k}
    return _FB_CACHE["bqv"]


BV0 = 1230768000  # 2009-01-01, day 0 of bitview.space


def _bitview(name):
    """Last 90 days of a daily bitview.space series -> {day: value}."""
    j = get_json(f"https://bitview.space/api/series/{name}/day1?start=-90")
    return {BV0 + 86400 * (int(j["start"]) + i): float(v) for i, v in enumerate(j["data"]) if v}


def _utxo():
    try:
        return _bitview("utxo_count")
    except Exception as e:  # noqa: BLE001
        print(f"bitview utxo: {e}; trying mempool.space", file=sys.stderr)
    # the number at the end of a day = the set size in that day's last block; 5 days known from blockchain.com + the last 6 days
    real, today, out = REAL_TO.get("utxo", 0), int(time.time()) // 86400 * 86400, {}
    for d in sorted({real - 86400 * i for i in range(5)} | {today - 86400 * i for i in range(1, 7)}):
        h = int(get_json(f"https://mempool.space/api/v1/mining/blocks/timestamp/{d + 86399}")["height"])
        v = get_json(f"https://mempool.space/api/v1/blocks/{h}")[0]["extras"].get("utxoSetSize")
        if v:
            out[d] = float(v)
        time.sleep(0.4)
    return out


def _mul(a, b):
    return {d: a[d] * b[d] for d in a if d in b}


SUBSIDY = 3.125  # BTC per block since the April 2024 halving (next halving ~2028)
FRESH_FALLBACK = {
    "hash_rate": ("CoinMetrics", lambda: _cm("HashRate")),
    "n_tx": ("CoinMetrics", lambda: _cm("TxCnt")),
    "addresses": ("CoinMetrics", lambda: _cm("AdrActCnt")),
    "fees_btc": ("CoinMetrics", lambda: _cm("FeeTotNtv")),
    "fees_usd": ("CoinMetrics", lambda: _mul(_cm("FeeTotNtv"), _cm("PriceUSD"))),
    "supply": ("CoinMetrics", lambda: _cm("SplyCur")),
    "miners_revenue": ("CoinMetrics", lambda: _mul({d: _cm("BlkCnt")[d] * SUBSIDY + _cm("FeeTotNtv").get(d, 0) for d in _cm("BlkCnt")}, _cm("PriceUSD"))),
    "cost_per_tx": ("CoinMetrics", lambda: {d: v / _cm("TxCnt")[d] for d, v in _mul({d: _cm("BlkCnt")[d] * SUBSIDY + _cm("FeeTotNtv").get(d, 0) for d in _cm("BlkCnt")}, _cm("PriceUSD")).items() if _cm("TxCnt").get(d)}),
    "difficulty": ("mempool.space", lambda: _mempool("difficulty")),
    "block_size": ("mempool.space", lambda: _mempool("block_size")),
    "trade_volume": ("Binance", _binance_qv),
    "utxo": ("bitview.space", _utxo),
    "tx_volume_usd": ("bitview.space", lambda: _bitview("p2sh_transfer_volume_sum_24h_usd")),
}


def extend_fresh(key, series):
    """Append the days blockchain.com has not published yet from FRESH_FALLBACK, scaled to its level. Returns (series, tag)."""
    if key not in FRESH_FALLBACK or not series:
        return series, None
    today = int(time.time()) // 86400 * 86400
    last = int(series[-1][0])
    if today - last <= 86400:  # yesterday is there: nothing missing
        return series, None
    name, fn = FRESH_FALLBACK[key]
    try:
        fb = fn()
    except Exception as e:  # noqa: BLE001
        print(f"fresh-fallback {key}: {e}", file=sys.stderr)
        return series, None
    bc = {int(t): v for t, v in series}
    ratios = sorted(bc[d] / fb[d] for d in bc if d in fb and fb[d] and d > last - 30 * 86400 and bc[d])
    if len(ratios) < 5:
        return series, None
    r = ratios[len(ratios) // 2]
    tail = [[d, round(fb[d] * r, 6)] for d in sorted(fb) if last < d < today]  # whole days only (today is still partial)
    if not tail:
        return series, None
    return series + tail, name


_YCACHE = {}


def yahoo_payload(symbol):
    if symbol in _YCACHE:
        return _YCACHE[symbol]
    sym = urllib.request.quote(symbol, safe="")
    # explicit period1/period2: with range=max Yahoo silently downsamples to monthly/quarterly points
    url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}"
           f"?period1=0&period2={int(time.time())}&interval=1d&includeAdjustedClose=true")
    try:
        payload = get_json(url)
    except Exception:  # noqa: BLE001
        payload = get_json(url.replace("query1", "query2"))
    _YCACHE[symbol] = payload
    return payload


def fetch_yahoo(symbol, field="close"):
    time.sleep(0.4)  # be gentle with Yahoo
    return parse_yahoo(yahoo_payload(symbol), field)


HISTORY_FROM = 1104537600  # 2005-01-01: no chart shows anything before 2009; older rows only made the site slower to load


def after_rename(key, symbol, new):
    """Our stored days up to the change of the symbol + Yahoo's days after it."""
    cut = RENAMED.get(symbol)
    if not cut:
        return new
    with open(os.path.join(DATA, f"{key}.json"), encoding="utf-8") as f:
        old = [p for p in json.load(f)["series"] if p[0] <= cut]
    new = [p for p in new if p[0] > cut]
    if not new:
        raise RuntimeError(f"no days after the change of the symbol to {symbol}")
    return old + new


def write_series(key, series):
    path = os.path.join(DATA, f"{key}.json")
    if not key.endswith("_seed"):
        series = [p for p in series if p[0] >= HISTORY_FROM]
    # one point per line keeps git diffs small (only the newest lines change between runs)
    body = ",\n".join(json.dumps(p, separators=(",", ":")) for p in series)
    with open(path, "w", encoding="utf-8") as f:
        f.write('{"series":[\n' + body + '\n]}\n')


# ---------- CoinMarketCap indices (Fear & Greed, Altcoin Season, global metrics, CMC20) ----------
# Uses the free CMC API key from the repo secret CMC_API_KEY when present; otherwise tries the keyless
# public-api route (rate-limited). Fetched at most every 25 minutes to stay well inside 15,000 credits/month.
CMC_ENDPOINTS = {
    "fng": "/v3/fear-and-greed/latest",
    "alt": "/v1/altcoin-season-index/latest",
    "global": "/v1/global-metrics/quotes/latest?convert=USD",
    "cmc20": "/v3/index/cmc20-latest",
}


def fetch_cmc(meta):
    path = os.path.join(DATA, "cmc.json")
    prev = {}
    try:
        with open(path, encoding="utf-8") as f:
            prev = json.load(f)
    except Exception:  # noqa: BLE001
        pass
    key = re.sub(r"[^A-Za-z0-9-]", "", os.environ.get("CMC_API_KEY", ""))  # drop invisible RTL marks / spaces from a pasted key
    last = prev.get("fetched", 0)
    if time.time() - last < 25 * 60 and prev.get("auth") == ("key" if key else "keyless"):
        return None  # fresh enough (re-fetch at once when the access method changes)
    out = {"fetched": int(time.time()), "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "auth": "key" if key else "keyless", "data": dict(prev.get("data", {}))}
    got, errors = 0, []
    for name, ep in CMC_ENDPOINTS.items():
        url = ("https://pro-api.coinmarketcap.com" + ep) if key else ("https://pro-api.coinmarketcap.com/public-api" + ep)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json", **({"X-CMC_PRO_API_KEY": key} if key else {})})
            with urllib.request.urlopen(req, timeout=40) as r:
                j = json.loads(r.read().decode("utf-8"))
            if j.get("data") is None:
                raise RuntimeError(str(j.get("status", {}).get("error_message")))
            out["data"][name] = j["data"]
            got += 1
        except Exception as e:  # noqa: BLE001
            errors.append(f"{name}: {str(e)[:120]}")
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    if got:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False)
        meta["sources"]["cmc"] = {"source": "CoinMarketCap", "ok": True, "updated": now, "points": got, "auth": out["auth"],
                                  **({"partial": errors} if errors else {})}
    else:
        m = meta["sources"].get("cmc", {})
        m.update({"source": "CoinMarketCap", "ok": False, "error": "; ".join(errors)[:300], "failed_at": now, "auth": out["auth"]})
        meta["sources"]["cmc"] = m
    print(f"cmc  {got}/{len(CMC_ENDPOINTS)} ({out['auth']}) {'; '.join(errors)}")
    return got


# ---------- CoinGecko snapshots for the browser (top-100 markets with 7d sparkline, public-company BTC treasuries) ----------
def fetch_coingecko_snapshots(meta):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    jobs = {
        "markets": "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=120&page=1&sparkline=true&price_change_percentage=24h",
        "treasuries": "https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin",
        "categories": "https://api.coingecko.com/api/v3/coins/categories?order=market_cap_change_24h_desc",
    }
    for name, url in jobs.items():
        try:
            j = get_json(url)
            if name == "markets":
                out = []
                for c in j:
                    sp = ((c.get("sparkline_in_7d") or {}).get("price") or [])
                    out.append({"id": c["id"], "symbol": c["symbol"], "name": c["name"], "image": c.get("image"), "rank": c.get("market_cap_rank"),
                                "price": c.get("current_price"), "ch24": c.get("price_change_percentage_24h"), "mcap": c.get("market_cap"),
                                "spark": [round(x, 8) for x in sp[::4]] if sp else []})
                body = {"updated": now, "coins": out}
            elif name == "categories":
                body = {"updated": now, "categories": [{k: c.get(k) for k in ("id", "name", "market_cap", "market_cap_change_24h", "volume_24h", "top_3_coins")} for c in j if c.get("market_cap")]}
            else:
                body = {"updated": now, **j}
            with open(os.path.join(DATA, name + ".json"), "w", encoding="utf-8") as f:
                json.dump(body, f, ensure_ascii=False, separators=(",", ":"))
            meta["sources"]["cg_" + name] = {"source": "CoinGecko", "ok": True, "updated": now}
        except Exception as e:  # noqa: BLE001
            m = meta["sources"].get("cg_" + name, {}); m.update({"source": "CoinGecko", "ok": False, "error": str(e)[:200], "failed_at": now})
            meta["sources"]["cg_" + name] = m


# ---------- Altcoin Season Index, full history (computed here, refreshed every 6 h) ----------
# For every day: share of the altcoins (from a fixed list of large, long-lived coins that had at least 90 days of
# history on that day) whose 90-day return beat Bitcoin's. Daily USD closes from CoinMetrics community API (back to
# 2010-2014 for the oldest coins); CryptoCompare, then Binance spot (from 2017) as fallbacks. Note: survivorship bias - coins that died are not in the list.
ALT_LIST = ["ETH", "XRP", "LTC", "DOGE", "BCH", "XLM", "XMR", "DASH", "ETC", "ZEC", "ADA", "TRX", "BNB", "EOS", "NEO", "XTZ", "LINK",
            "ATOM", "VET", "IOTA", "XEM", "WAVES", "QTUM", "ZRX", "BAT", "OMG", "ICX", "ONT", "NANO", "DGB", "SC", "LSK", "STEEM", "MKR",
            "DCR", "ALGO", "HBAR", "FIL", "SOL", "AVAX", "DOT", "UNI", "AAVE", "NEAR", "MATIC", "SHIB", "TON", "SUI", "APT", "ARB",
            "OP", "INJ", "HYPE", "TAO", "SEI", "ICP", "KAS", "RNDR", "GRT", "SAND", "MANA", "CRV", "THETA", "FTM", "KSM", "EGLD"]


def _cc_series(sym):
    url = f"https://min-api.cryptocompare.com/data/v2/histoday?fsym={sym}&tsym=USD&allData=true"
    j = get_json(url, tries=2)
    rows = (j.get("Data") or {}).get("Data") or []
    return {int(r["time"]) // 86400 * 86400: float(r["close"]) for r in rows if r.get("close")}


def _cm_series(sym):
    url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
           f"?assets={sym.lower()}&metrics=PriceUSD&frequency=1d&page_size=10000&start_time=2010-01-01")
    out, pages = {}, 0
    while url and pages < 5:
        j = get_json(url, tries=2)
        for r in j.get("data", []):
            v = r.get("PriceUSD")
            if v:
                t = datetime.strptime(r["time"][:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
                out[int(t)] = float(v)
        url = j.get("next_page_url")
        pages += 1
    time.sleep(0.5)
    return out


def _bn_series(sym):
    out, start = {}, 1500000000000
    while True:
        j = get_json(f"https://data-api.binance.vision/api/v3/klines?symbol={sym}USDT&interval=1d&limit=1000&startTime={start}", tries=2)
        if not j:
            break
        for k in j:
            out[int(k[0]) // 1000 // 86400 * 86400] = float(k[4])
        if len(j) < 1000:
            break
        start = int(j[-1][0]) + 86400000
        time.sleep(0.2)
    return out


def fetch_altseason_history(meta):
    path = os.path.join(DATA, "altseason.json")
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
            if old.get("source") == "CoinMetrics" and time.time() - old.get("fetched", 0) < 6 * 3600 and '"d150"' in open(os.path.join(DATA, "breadth.json"), encoding="utf-8").read(200000):
                return
    except Exception:  # noqa: BLE001
        pass
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    src = None
    for name, fn in (("CoinMetrics", _cm_series), ("CryptoCompare", _cc_series), ("Binance", _bn_series)):
        try:
            btc = fn("BTC")
            if len(btc) < 500:
                raise RuntimeError("btc too short")
            series = {}
            for s in ALT_LIST:
                try:
                    d = fn(s)
                    if len(d) > 120:
                        series[s] = d
                except Exception:  # noqa: BLE001
                    pass
                time.sleep(0.25)
            if len(series) < 15:
                raise RuntimeError(f"only {len(series)} coins")
            src = name
            break
        except Exception as e:  # noqa: BLE001
            print(f"altseason via {name} failed: {e}", file=sys.stderr)
    if not src:
        m = meta["sources"].get("altseason", {}); m.update({"source": "altseason", "ok": False, "failed_at": now}); meta["sources"]["altseason"] = m
        return
    days = sorted(btc)
    first = {s: min(d) for s, d in series.items()}
    out = []
    for t in days:
        t0 = t - 90 * 86400
        b1, b0 = btc.get(t), btc.get(t0)
        if not (b1 and b0):
            continue
        rb = b1 / b0 - 1
        n = beat = 0
        for s, d in series.items():
            if first[s] > t0:
                continue
            a1, a0 = d.get(t), d.get(t0)
            if a1 and a0 and a0 > 0:
                n += 1
                if a1 / a0 - 1 > rb:
                    beat += 1
        if n >= 10:
            out.append([t, round(beat / n * 100, 1), n])
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"fetched": int(time.time()), "updated": now, "source": src, "coins": len(series), "series": out}, f, separators=(",", ":"))
    # market breadth (2026-12-08, Benjamin Cowen's "market breadth"): % of these coins above their own 200-day and 50-day average
    try:
        br = []
        prev = {s: [] for s in series}
        for t in days:
            n200 = a200 = n50 = a50 = 0
            for s_, d in series.items():
                v = d.get(t)
                if not v:
                    continue
                q = prev[s_]; q.append(v)
                if len(q) > 200:
                    q.pop(0)
                if len(q) >= 50:
                    n50 += 1; a50 += v > sum(q[-50:]) / 50
                if len(q) >= 200:
                    n200 += 1; a200 += v > sum(q) / 200
            if n200 >= 10:
                br.append([t, round(a200 / n200 * 100, 1), round(a50 / n50 * 100, 1) if n50 else None, n200])
        # per-coin status today (Moshe, 2026-12-08: show which coins meet the criteria): distance from the 200-/50-day average
        coins = []
        for s_, q in prev.items():
            d = series[s_]
            last_t = max(d)
            if last_t < days[-1] - 3 * 86400 or len(q) < 200:
                continue
            v = d[last_t]
            m200, m150, m50 = sum(q) / 200, sum(q[-150:]) / 150, sum(q[-50:]) / 50
            coins.append({"s": s_, "p": v, "d200": round((v / m200 - 1) * 100, 1), "d150": round((v / m150 - 1) * 100, 1), "d50": round((v / m50 - 1) * 100, 1)})
        coins.sort(key=lambda c: -c["d200"])
        with open(os.path.join(DATA, "breadth.json"), "w", encoding="utf-8") as f:
            json.dump({"updated": now, "source": src, "coins": coins, "series": br}, f, separators=(",", ":"))
        meta["sources"]["breadth"] = {"source": src, "ok": True, "updated": now, "points": len(br)}
    except Exception as e:  # noqa: BLE001
        print(f"breadth failed: {e}", file=sys.stderr)
    meta["sources"]["altseason"] = {"source": src, "ok": True, "updated": now, "points": len(out), "first": out[0][0] if out else None}
    print(f"altseason {len(out)} days via {src}, {len(series)} coins")


# ---------- macro (FRED) + market-cap series (CoinMetrics) + dominance history (CoinMarketCap) ----------
# Saved as normal series files so the site loads them like the rest. Refreshed every 2 hours.
FRED = {"us_m2": "M2SL", "us_m1": "M1SL", "fed_bs": "WALCL", "fed_funds": "DFF", "cpi": "CPIAUCSL", "mortgage30": "MORTGAGE30US",
        # FX for global M2 (Look Into Bitcoin "Global Liquidity"); the M2 series themselves come from fetch_global_m2
        "fx_usd_eur": "DEXUSEU", "fx_jpy_usd": "DEXJPUS", "fx_cny_usd": "DEXCHUS", "fx_usd_gbp": "DEXUSUK",
        # macro indicators (2026-12-02, ITC-style macro page): jobs, inflation, yield curve, liquidity, credit, growth, housing
        "mx_unrate": "UNRATE", "mx_sahm": "SAHMREALTIME", "mx_payems": "PAYEMS", "mx_claims": "ICSA",
        "mx_corecpi": "CPILFESL", "mx_corepce": "PCEPILFE", "mx_t10y2y": "T10Y2Y", "mx_t10y3m": "T10Y3M",
        "mx_rrp": "RRPONTSYD", "mx_nfci": "NFCI", "mx_hy": "BAMLH0A0HYM2", "mx_real10": "DFII10",
        "mx_debtgdp": "GFDEGDQ188S", "mx_gdp": "GDPC1", "mx_umich": "UMCSENT", "mx_house": "CSUSHPINSA",
        "mx_houst": "HOUST", "mx_credit": "TOTALSL", "mx_usrec": "USREC"}
CM_CAPS = {"eth_cap": ("eth", "CapMrktCurUSD"), "usdt_cap": ("usdt", "CapMrktCurUSD"), "usdc_cap": ("usdc", "CapMrktCurUSD"),
           "adr_bal": ("btc", "AdrBalCnt"),   # addresses with a non-zero balance
           "ex_bal": ("btc", "SplyExNtv"),    # BTC held on exchanges (CoinMetrics community)
           # Ethereum on-chain for the on-chain asset switch (2026-12-02): realized price = price / MVRV
           "eth_mvrv": ("eth", "CapMVRVCur"), "eth_aa": ("eth", "AdrActCnt"), "eth_tx": ("eth", "TxCnt"),
           "eth_fee": ("eth", "FeeTotNtv"), "eth_sply": ("eth", "SplyCur")}


def _fred(series_id):
    url = f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series_id}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        lines = r.read().decode("utf-8").strip().splitlines()[1:]
    pts = []
    for ln in lines:
        d, _, v = ln.partition(",")
        try:
            t = datetime.strptime(d, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
            pts.append((t, float(v)))
        except ValueError:
            continue
    return to_daily(pts, positive=False)


def fetch_macro(meta):
    stamp = os.path.join(DATA, "macro_stamp.json")
    try:
        with open(stamp, encoding="utf-8") as f:
            fresh = time.time() - json.load(f).get("fetched", 0) < 2 * 3600
        # a newly added series is fetched right away instead of waiting for the 2-hour stamp
        if fresh and all(os.path.exists(os.path.join(DATA, k + ".json")) for k in list(FRED) + list(CM_CAPS)):
            return
    except Exception:  # noqa: BLE001
        pass
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    jobs = [(k, "FRED", (lambda s=s: _fred(s))) for k, s in FRED.items()]
    jobs += [(k, "CoinMetrics", (lambda a=a, m=m: fetch_coinmetrics_asset(a, m))) for k, (a, m) in CM_CAPS.items()]
    for key, source, fn in jobs:
        try:
            series = fn()
            if len(series) < 30:
                raise RuntimeError(f"too few points ({len(series)})")
            write_series(key, series)
            meta["sources"][key] = {"source": source, "ok": True, "updated": now, "points": len(series), "last": series[-1][0]}
        except Exception as e:  # noqa: BLE001
            m = meta["sources"].get(key, {}); m.update({"source": source, "ok": False, "error": str(e)[:200], "failed_at": now}); meta["sources"][key] = m
        time.sleep(0.5)
    # Fear & Greed full daily history (alternative.me)
    try:
        j = get_json("https://api.alternative.me/fng/?limit=0&format=json")
        pts = [(int(r["timestamp"]), float(r["value"])) for r in j.get("data", [])]
        series = to_daily(pts)
        if len(series) < 30:
            raise RuntimeError(f"too few points ({len(series)})")
        write_series("fng_hist", series)
        meta["sources"]["fng_hist"] = {"source": "alternative.me", "ok": True, "updated": now, "points": len(series), "last": series[-1][0]}
    except Exception as e:  # noqa: BLE001
        m = meta["sources"].get("fng_hist", {}); m.update({"source": "alternative.me", "ok": False, "error": str(e)[:200], "failed_at": now}); meta["sources"]["fng_hist"] = m
    fetch_global_m2(meta, now)
    with open(stamp, "w", encoding="utf-8") as f:
        json.dump({"fetched": int(time.time())}, f)


# ---------- Global M2 components (local currency, monthly) ----------
# OECD's series on FRED stopped in 2018-2023, so history is a seed (TradingView ECONOMICS:<CC>M2, loaded
# 2026-12-01, data/m2_<cc>_seed.json). The euro area is extended live from the ECB API (EUR millions);
# China, Japan and the UK keep the seed until it is refreshed.
def fetch_global_m2(meta, now):
    for key in ("m2_ez", "m2_jp", "m2_cn", "m2_gb"):
        try:
            with open(os.path.join(DATA, key + "_seed.json"), encoding="utf-8") as f:
                rows = {int(t): v for t, v in json.load(f)["series"]}
            src = "TradingView seed"
            if key == "m2_ez":
                try:
                    txt = get_text("https://data-api.ecb.europa.eu/service/data/BSI/M.U2.Y.V.M20.X.1.U2.2300.Z01.E?format=csvdata&startPeriod=2010-01")
                    lines = txt.strip().splitlines(); head = lines[0].split(",")
                    it, iv = head.index("TIME_PERIOD"), head.index("OBS_VALUE")
                    ecb = {}
                    for ln in lines[1:]:
                        c = ln.split(",")
                        y, m = c[it].split("-")
                        ecb[int(datetime(int(y), int(m), 1, tzinfo=timezone.utc).timestamp())] = float(c[iv]) * 1e6
                    common = [t for t in ecb if t in rows]
                    k = (rows[common[-1]] / ecb[common[-1]]) if common else 1.0
                    for t, v in ecb.items():
                        if t not in rows or t > max(rows):
                            rows[t] = v * k
                    src = "TradingView seed + ECB"
                except Exception as e:  # noqa: BLE001
                    src = f"TradingView seed (ECB failed: {str(e)[:80]})"
            series = sorted([t, v] for t, v in rows.items())
            write_series(key, series)
            meta["sources"][key] = {"source": src, "ok": True, "updated": now, "points": len(series), "last": series[-1][0]}
        except Exception as e:  # noqa: BLE001
            m = meta["sources"].get(key, {}); m.update({"source": "seed", "ok": False, "error": str(e)[:200], "failed_at": now}); meta["sources"][key] = m


# ---------- BTC dominance (daily snapshots from CMC global metrics) ----------
# The free CMC plan has no historical global metrics, so every run stores today's snapshot
# [t, btc %, eth %, stablecoin %] in data/dom_daily.json. Older history comes from the weekly
# seed data/btc_dom_seed.json (TradingView CRYPTOCAP:BTC.D, loaded once on 2026-12-01).
def update_dominance(meta):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    try:
        with open(os.path.join(DATA, "cmc.json"), encoding="utf-8") as f:
            cj = json.load(f).get("data") or {}
        g = cj.get("global") or {}
        alt_idx = (cj.get("alt") or {}).get("altcoin_index")  # CoinMarketCap Altcoin Season Index, kept daily for the altcoins page (2026-12-08)
        q = (g.get("quote") or {}).get("USD") or {}
        btc, eth, tot = g.get("btc_dominance"), g.get("eth_dominance"), q.get("total_market_cap")
        st = q.get("stablecoin_market_cap")
        if not (btc and tot):
            raise RuntimeError("no dominance in cmc.json")
        day = int(time.time() // 86400 * 86400)
        path = os.path.join(DATA, "dom_daily.json")
        try:
            with open(path, encoding="utf-8") as f:
                rows = json.load(f).get("series", [])
        except Exception:  # noqa: BLE001
            rows = []
        rows = [r for r in rows if r[0] != day]
        rows.append([day, round(btc, 4), round(eth or 0, 4), round(100 * st / tot, 4) if st else None, alt_idx if isinstance(alt_idx, (int, float)) else None])
        rows.sort(key=lambda r: r[0])
        write_series("dom_daily", rows)
        meta["sources"]["dom_daily"] = {"source": "CoinMarketCap", "ok": True, "updated": now, "points": len(rows), "last": day}
    except Exception as e:  # noqa: BLE001
        m = meta["sources"].get("dom_daily", {}); m.update({"source": "CoinMarketCap", "ok": False, "error": str(e)[:200], "failed_at": now}); meta["sources"]["dom_daily"] = m


# ---------- Difficulty retarget estimate (mempool.space) ----------
# Bitbo plots "estimated days until the next retarget" over the last 30 days. Every run appends
# mempool.space's live estimate; on the first run the past 30 days are rebuilt from block heights
# (remaining blocks x average block time of the epoch so far).
def _block_time(height):
    h = get_json(f"https://mempool.space/api/v1/blocks/{height}")
    return int(h[0]["timestamp"])


def update_retarget(meta):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    path = os.path.join(DATA, "retarget.json")
    try:
        try:
            with open(path, encoding="utf-8") as f:
                rows = json.load(f).get("series", [])
        except Exception:  # noqa: BLE001
            rows = []
        t_now = int(time.time())
        if len(rows) < 20:  # backfill: one point every 6 hours for 30 days
            starts = {}
            for k in range(120, 0, -1):
                ts = t_now - k * 6 * 3600
                b = get_json(f"https://mempool.space/api/v1/mining/blocks/timestamp/{ts}")
                hgt = int(b["height"])
                ep = hgt - hgt % 2016
                if ep not in starts:
                    starts[ep] = _block_time(ep)
                done = hgt - ep
                if done <= 0:
                    continue
                per = (ts - starts[ep]) / done
                rows.append([ts, round((2016 - done) * per / 86400, 4)])
                time.sleep(0.2)
        da = get_json("https://mempool.space/api/v1/difficulty-adjustment")
        rows.append([t_now, round(da["remainingTime"] / 86400000, 4)])
        rows = sorted({r[0]: r for r in rows if r[0] >= t_now - 45 * 86400}.values(), key=lambda r: r[0])
        write_series("retarget", rows)
        meta["sources"]["retarget"] = {"source": "mempool.space", "ok": True, "updated": now, "points": len(rows), "last": t_now}
    except Exception as e:  # noqa: BLE001
        m = meta["sources"].get("retarget", {}); m.update({"source": "mempool.space", "ok": False, "error": str(e)[:200], "failed_at": now}); meta["sources"]["retarget"] = m


def fetch_coinmetrics_asset(asset, metric):
    url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
           f"?assets={asset}&metrics={metric}&frequency=1d&page_size=10000&start_time=2010-01-01")
    points, pages = [], 0
    while url and pages < 5:
        payload = get_json(url)
        for row in payload.get("data", []):
            t = datetime.strptime(row["time"][:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
            points.append((t, row.get(metric)))
        url = payload.get("next_page_url")
        pages += 1
    return to_daily(points)


def main():
    os.makedirs(DATA, exist_ok=True)
    meta_path = os.path.join(DATA, "meta.json")
    try:
        with open(meta_path, encoding="utf-8") as f:
            meta = json.load(f)
    except Exception:  # noqa: BLE001
        meta = {}
    meta.setdefault("sources", {})
    REAL_TO.update({k: v.get("real_to") or v["last"] for k, v in meta["sources"].items() if k in FRESH_FALLBACK and v.get("last")
                    and (v.get("real_to") or v.get("source") == "blockchain.com")})

    jobs = [(k, "blockchain.com", lambda k=k, n=n: with_fallback(k, n)) for k, n in BLOCKCHAIN.items()]
    jobs += [(k, "Yahoo Finance", lambda k=k, s=s: after_rename(k, s, fetch_yahoo(s))) for k, s in YAHOO.items()]
    jobs += [(k + "_vol", "Yahoo Finance", lambda k=k, s=YAHOO[k]: after_rename(k + "_vol", s, fetch_yahoo(s, "dollar_volume"))) for k in sorted(WITH_VOLUME)]

    # forget sources that are no longer fetched (keeps meta.json honest)
    keys = {k for k, _, _ in jobs}
    meta["sources"] = {k: v for k, v in meta["sources"].items() if k in keys or k in ("cmc", "altseason", "breadth") or k.startswith("cg_") or k in FRED or k in CM_CAPS or k in ("oc_bg", "oc_chains", "fng_hist", "dom_daily", "retarget", "m2_ez", "m2_jp", "m2_cn", "m2_gb")}

    ok = 0
    for key, source, fn in jobs:
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        try:
            series = fn()
            if isinstance(series, tuple):
                series, source = series
            if len(series) < 30:
                raise RuntimeError(f"too few points ({len(series)})")
            write_series(key, series)
            meta["sources"][key] = {"source": source, "ok": True, "updated": now,
                                    "points": len(series), "last": series[-1][0],
                                    **({"real_to": REAL_TO[key]} if key in REAL_TO and source.startswith("blockchain.com") else {})}
            ok += 1
            print(f"ok   {key:15s} {len(series)} points")
        except Exception as e:  # noqa: BLE001
            prev = meta["sources"].get(key, {})
            prev.update({"source": source, "ok": False, "error": str(e)[:300], "failed_at": now})
            meta["sources"][key] = prev
            print(f"FAIL {key:15s} {e}", file=sys.stderr)

    try:
        fetch_macro(meta)
    except Exception as e:  # noqa: BLE001
        print(f"macro failed: {e}", file=sys.stderr)
    try:
        fetch_altseason_history(meta)
    except Exception as e:  # noqa: BLE001
        print(f"altseason failed: {e}", file=sys.stderr)
    try:
        fetch_coingecko_snapshots(meta)
    except Exception as e:  # noqa: BLE001
        print(f"coingecko snapshots failed: {e}", file=sys.stderr)
    try:
        fetch_cmc(meta)
    except Exception as e:  # noqa: BLE001
        print(f"cmc  failed: {e}", file=sys.stderr)
    update_dominance(meta)
    update_retarget(meta)
    try:  # chain activity for BTC / ETH / SOL / BNB from DefiLlama (scripts/fetch_chains.py)
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import fetch_chains
        fetch_chains.main(meta)
    except Exception as e:  # noqa: BLE001
        print(f"chains failed: {e}", file=sys.stderr)
    try:  # on-chain cohorts from BGeometrics (scripts/fetch_onchain.py): supply in profit, CDD, HODL waves
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import fetch_onchain
        fetch_onchain.main(meta)
    except Exception as e:  # noqa: BLE001
        print(f"onchain failed: {e}", file=sys.stderr)
    try:  # risk model (scripts/risk_model.py): BTC 0-1 risk, log regression, risk table
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import risk_model
        risk_model.main(meta)
    except Exception as e:  # noqa: BLE001
        print(f"risk failed: {e}", file=sys.stderr)
    try:  # bubbles page: stocks + news headlines (scripts/fetch_bubbles.py)
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import fetch_bubbles
        fetch_bubbles.main(meta)
    except Exception as e:  # noqa: BLE001
        print(f"bubbles failed: {e}", file=sys.stderr)
    meta["updated"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(f"{ok}/{len(jobs)} sources updated")
    # Fail the run only if everything failed (so a single flaky source doesn't spam errors)
    return 0 if ok else 1


if __name__ == "__main__":
    try:
        code = main()
    finally:  # also after a crash halfway: the bundle must match the files that will be committed
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import build_bundle
            build_bundle.main()
        except Exception as e:  # noqa: BLE001
            print(f"bundle failed: {e}", file=sys.stderr)
    sys.exit(code)
