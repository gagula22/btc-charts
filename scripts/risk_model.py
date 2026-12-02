"""Risk model (inspired by Into The Cryptoverse's 0-1 risk metric; our own, documented formula).

Writes (every data cycle, called from fetch_data.py main()):
  data/risk_price.json    BTC price risk 0-1        {"series": [[day, value], ...]}
  data/risk_onchain.json  BTC on-chain risk 0-1
  data/risk_sum.json      BTC summary risk 0-1 (average of price and on-chain risk)
  data/risk_stbr.json     Short-term bubble risk: price / 20-week simple moving average
  data/risk_meta.json     log-regression fit + bands, component series (weekly), band statistics
                          (time in each band, what happened 30/90/365 days later), the current reading,
                          and the multi-asset risk table (crypto, stock indices, metals, dollar).

The model, in plain words
-------------------------
1. Logarithmic regression: log10(price) = a + b * log10(days since 3 Jan 2009) over the whole history.
   The residual (how far price is above / below the fair-value line, in log units) is the base.
2. Diminishing returns: every halving epoch's highest and lowest residual (completed epochs only) are fitted
   with a straight line in log-time. These two lines are the "top" and "bottom" envelopes; they slope towards
   each other, so each cycle needs a smaller excess to count as high risk.
3. Price risk = 0.65 * position between the envelopes (0 bottom .. 1 top)
              + 0.35 * percentile of ln(price / 200-day SMA) in all history up to that day (how stretched).
4. On-chain risk: the same envelope normalisation applied to ln(MVRV) and ln(market cap / thermocap)
   (CoinMetrics + blockchain.com data already in data/), averaged.
5. Summary risk = average of price risk and on-chain risk.
6. Other assets (risk table): no halving cycles, so a generic version: 0.5 * position of log price between the
   rolling 4-year low and high + 0.5 * percentile of ln(price / 200-day SMA). Confidence 1-9 grows with years of
   history (like ITC's "confidence"); BTC gets 9 because the full model is used.

All values are clipped to 0..1. The fit uses the whole history (the same way ITC and Bitbo fit their curves),
so old values are a description of the past, not a back-tested signal.
"""
import json
import math
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
GENESIS = datetime(2009, 1, 3, tzinfo=timezone.utc).timestamp()
HALVINGS = [datetime(2012, 11, 28, tzinfo=timezone.utc).timestamp(), datetime(2016, 7, 9, tzinfo=timezone.utc).timestamp(),
            datetime(2020, 5, 11, tzinfo=timezone.utc).timestamp(), datetime(2024, 4, 20, tzinfo=timezone.utc).timestamp()]
DAY = 86400
UA = "Mozilla/5.0 (btc-charts risk model)"


# ---------------- helpers ----------------
def load(name):
    with open(os.path.join(DATA, name + ".json"), encoding="utf-8") as f:
        return [(int(t), float(v)) for t, v in json.load(f)["series"] if v is not None]


def write(name, obj):
    path = os.path.join(DATA, name)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        if isinstance(obj, list):
            f.write('{"series":[\n' + ",\n".join(f"[{t},{v}]" for t, v in obj) + "\n]}\n")
        else:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def r4(x):
    return None if x is None or not math.isfinite(x) else float(f"{x:.4g}")


def ols(xs, ys):
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    b = sxy / sxx if sxx else 0.0
    return my - b * mx, b


def sma(vals, n):
    out, s = [], 0.0
    for i, v in enumerate(vals):
        s += v
        if i >= n:
            s -= vals[i - n]
        out.append(s / n if i >= n - 1 else None)
    return out


def expanding_pct(vals, min_n=200):
    """percentile of each value among all values up to that day (no look-ahead). Insertion into a sorted list."""
    import bisect
    srt, out = [], []
    for v in vals:
        if v is None:
            out.append(None)
            continue
        bisect.insort(srt, v)
        out.append(bisect.bisect_left(srt, v) / (len(srt) - 1) if len(srt) >= min_n else None)
    return out


def lt(t):
    return math.log10(max((t - GENESIS) / DAY, 1.0))


def epochs_of(ts):
    """index ranges of the halving epochs (complete ones only) inside the time list"""
    edges = [ts[0]] + HALVINGS
    out = []
    for a, b in zip(edges[:-1], edges[1:]):
        idx = [i for i, t in enumerate(ts) if a <= t < b]
        if len(idx) > 200:
            out.append(idx)
    return out


def envelope_norm(ts, vals):
    """position of each value between a falling 'top' line and a rising/falling 'bottom' line, both fitted in
    log-time through the max / min of every completed halving epoch (diminishing returns)."""
    eps = epochs_of(ts)
    hi = [max((i for i in e if vals[i] is not None), key=lambda i: vals[i]) for e in eps]
    lo = [min((i for i in e if vals[i] is not None), key=lambda i: vals[i]) for e in eps]
    ua, ub = ols([lt(ts[i]) for i in hi], [vals[i] for i in hi])
    la, lb = ols([lt(ts[i]) for i in lo], [vals[i] for i in lo])
    out, top, bot = [], [], []
    for t, v in zip(ts, vals):
        u, l0 = ua + ub * lt(t), la + lb * lt(t)
        if u - l0 < 0.2:  # never let the envelopes cross
            mid = (u + l0) / 2
            u, l0 = mid + 0.1, mid - 0.1
        top.append(u)
        bot.append(l0)
        out.append(None if v is None else min(1.0, max(0.0, (v - l0) / (u - l0))))
    return out, top, bot, {"top": [ua, ub], "bottom": [la, lb], "peaks": [ts[i] for i in hi], "troughs": [ts[i] for i in lo]}


def align(base_ts, series):
    d = dict(series)
    out, last = [], None
    for t in base_ts:
        if t in d:
            last = d[t]
        out.append(last)
    return out


# ---------------- live parameters ----------------
# The browser recomputes today's risk from the live BTC price with these numbers (assets/app.js riskLive).
# Everything that does not depend on today's price is frozen at the last complete UTC day.
def live_params(ts, P, ext, mv, mt, a, b):
    today = int(time.time()) // DAY * DAY
    n = len([t for t in ts if t < today]) or len(ts) - 1
    hp = P[:n]
    ex = sorted(x for x in ext[:n] if x is not None)
    q = [ex[min(len(ex) - 1, round(i * (len(ex) - 1) / 200))] for i in range(201)]
    k = max(i for i in range(n) if mv[i] is not None)
    j = max(i for i in range(n) if mt[i] is not None)
    return {"t_base": ts[n - 1], "sum199": sum(hp[-199:]), "sum139": sum(hp[-139:]), "ext_q": [round(x, 5) for x in q],
            "real_price": P[k] / math.exp(mv[k]), "thermo_k": math.exp(mt[j]) / P[j], "a": a, "b": b}


def env_at(e, t, v):
    ua, ub = e["top"]
    la, lb = e["bottom"]
    u, l0 = ua + ub * lt(t), la + lb * lt(t)
    if u - l0 < 0.2:
        mid = (u + l0) / 2
        u, l0 = mid + 0.1, mid - 0.1
    return min(1.0, max(0.0, (v - l0) / (u - l0)))


def live_calc(L, price, t):
    """mirror of the browser formula (used to check that both give the same numbers)"""
    res = math.log10(price) - (L["a"] + L["b"] * lt(t))
    band = env_at(L["env"], t, res)
    e = math.log(price / ((L["sum199"] + price) / 200))
    q = L["ext_q"]
    import bisect
    i = bisect.bisect_left(q, e)
    pct = 0.0 if i == 0 else 1.0 if i >= len(q) else (i - 1 + (e - q[i - 1]) / ((q[i] - q[i - 1]) or 1)) / (len(q) - 1)
    pr = min(1.0, max(0.0, 0.65 * band + 0.35 * pct))
    oc = (env_at(L["env_mv"], t, math.log(price / L["real_price"])) + env_at(L["env_mt"], t, math.log(L["thermo_k"] * price))) / 2
    return {"price": pr, "onchain": oc, "sum": (pr + oc) / 2, "stbr": price / ((L["sum139"] + price) / 140)}


# ---------------- BTC ----------------
def btc_model():
    price = [(t, v) for t, v in load("price") if v > 0 and t >= datetime(2010, 9, 1, tzinfo=timezone.utc).timestamp()]
    ts = [t for t, _ in price]
    P = [v for _, v in price]
    logp = [math.log10(v) for v in P]
    xs = [lt(t) for t in ts]
    a, b = ols(xs, logp)
    res = [y - (a + b * x) for x, y in zip(xs, logp)]
    band, top, bot, env = envelope_norm(ts, res)
    s200 = sma(P, 200)
    ext = [math.log(p / s) if s else None for p, s in zip(P, s200)]
    extp = expanding_pct(ext)
    price_risk = []
    for bd, e in zip(band, extp):
        price_risk.append(None if bd is None else min(1.0, max(0.0, 0.65 * bd + 0.35 * (e if e is not None else bd))))

    # on-chain: ln(MVRV) and ln(market cap / thermocap)
    mv = align(ts, [(t, math.log(v)) for t, v in load("mvrv") if v > 0])
    rev = load("miners_revenue")
    cum, thermo = 0.0, []
    for t, v in rev:
        cum += v
        thermo.append((t, cum))
    th = align(ts, thermo)
    mc = align(ts, load("market_cap"))
    mt = [math.log(m / h) if m and h else None for m, h in zip(mc, th)]
    n_mv, _, _, env_mv = envelope_norm(ts, mv)
    n_mt, _, _, env_mt = envelope_norm(ts, mt)
    live = live_params(ts, P, ext, mv, mt, a, b)
    onchain = []
    for x1, x2 in zip(n_mv, n_mt):
        vals = [x for x in (x1, x2) if x is not None]
        onchain.append(sum(vals) / len(vals) if vals else None)
    summary = [None if p is None else (p if o is None else (p + o) / 2) for p, o in zip(price_risk, onchain)]

    s140 = sma(P, 140)
    stbr = [p / s if s else None for p, s in zip(P, s140)]

    # fair value and bands in price terms (the envelopes and the 0.2 / 0.8 risk lines)
    fair = [10 ** (a + b * x) for x in xs]
    band_lines = {}
    for name, f in (("top", 1.0), ("high", 0.8), ("low", 0.2), ("bottom", 0.0)):
        band_lines[name] = [10 ** (a + b * x + bt + f * (tp - bt)) for x, tp, bt in zip(xs, top, bot)]
    # extend the lines one year ahead (fair value path)
    fut_t = [ts[-1] + DAY * k for k in range(7, 366, 7)]
    fut = {"t": fut_t, "fair": [10 ** (a + b * lt(t)) for t in fut_t]}
    for name, f in (("top", 1.0), ("high", 0.8), ("low", 0.2), ("bottom", 0.0)):
        ua, ub = env["top"]
        la, lb = env["bottom"]
        fut[name] = [10 ** (a + b * lt(t) + (la + lb * lt(t)) + f * ((ua + ub * lt(t)) - (la + lb * lt(t)))) for t in fut_t]

    return {"ts": ts, "P": P, "price": price_risk, "onchain": onchain, "sum": summary, "stbr": stbr,
            "fair": fair, "bands": band_lines, "fut": fut, "fit": {"a": a, "b": b}, "env": env,
            "live": dict(live, env=env, env_mv=env_mv, env_mt=env_mt),
            "components": {"band": band, "ext": extp, "mvrv": n_mv, "mcap_thermo": n_mt}}


def band_stats(ts, P, risk):
    """time spent in each 0.1 band and what price did 30 / 90 / 365 days later (median, share positive)"""
    rows = []
    idx_by_t = {t: i for i, t in enumerate(ts)}
    for k in range(10):
        lo_, hi_ = k / 10, (k + 1) / 10
        days = [i for i, r in enumerate(risk) if r is not None and (lo_ <= r < hi_ or (k == 9 and r == 1.0))]
        row = {"band": [lo_, hi_], "days": len(days)}
        for h in (30, 90, 365):
            rets = []
            for i in days:
                j = idx_by_t.get(ts[i] + h * DAY)
                if j is not None:
                    rets.append(P[j] / P[i] - 1)
            rets.sort()
            row[f"r{h}"] = r4(rets[len(rets) // 2]) if rets else None
            row[f"p{h}"] = r4(sum(1 for r in rets if r > 0) / len(rets)) if rets else None
            row[f"n{h}"] = len(rets)
            row[f"w{h}"] = r4(rets[max(0, len(rets) // 10)]) if rets else None  # 10th percentile (bad case)
        rows.append(row)
    total = sum(r["days"] for r in rows) or 1
    for r in rows:
        r["share"] = r4(r["days"] / total)
    return rows


# ---------------- other assets (risk table) ----------------
def generic_risk(series):
    """0.5 * position of log price between the rolling 4-year low/high + 0.5 * percentile of ln(price/SMA200)"""
    ts = [t for t, _ in series]
    P = [v for _, v in series]
    lp = [math.log(v) for v in P]
    win = 4 * 365
    pos = []
    from collections import deque
    mx, mn = deque(), deque()
    for i, v in enumerate(lp):
        while mx and lp[mx[-1]] <= v:
            mx.pop()
        mx.append(i)
        while mn and lp[mn[-1]] >= v:
            mn.pop()
        mn.append(i)
        while mx[0] <= i - win:
            mx.popleft()
        while mn[0] <= i - win:
            mn.popleft()
        h, l0 = lp[mx[0]], lp[mn[0]]
        pos.append((v - l0) / (h - l0) if h - l0 > 1e-9 and i >= 200 else None)
    s200 = sma(P, 200)
    ext = expanding_pct([math.log(p / s) if s else None for p, s in zip(P, s200)])
    risk = [None if a is None or e is None else min(1.0, max(0.0, 0.5 * a + 0.5 * e)) for a, e in zip(pos, ext)]
    return ts, P, risk


def http_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def crypto_history(sym):
    """daily closes: CoinMetrics community (long history) first, Binance public data second"""
    out = {}
    try:
        url = ("https://community-api.coinmetrics.io/v4/timeseries/asset-metrics"
               f"?assets={sym.lower()}&metrics=PriceUSD&frequency=1d&page_size=10000&start_time=2010-01-01")
        pages = 0
        while url and pages < 5:
            j = http_json(url)
            for r in j.get("data", []):
                v = r.get("PriceUSD")
                if v:
                    t = datetime.strptime(r["time"][:10], "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
                    out[int(t)] = float(v)
            url = j.get("next_page_url")
            pages += 1
    except Exception:  # noqa: BLE001
        out = {}
    if len(out) < 400:
        out, start = {}, 1500000000000
        for _ in range(8):
            try:
                j = http_json(f"https://data-api.binance.vision/api/v3/klines?symbol={sym}USDT&interval=1d&limit=1000&startTime={start}")
            except Exception:  # noqa: BLE001
                break
            if not j:
                break
            for k in j:
                out[int(k[0]) // 1000 // DAY * DAY] = float(k[4])
            if len(j) < 1000:
                break
            start = int(j[-1][0]) + 86400000
            time.sleep(0.2)
    return sorted(out.items())


TABLE = [
    ("BTC", "Bitcoin", "crypto"), ("ETH", "Ethereum", "crypto"), ("SOL", "Solana", "crypto"), ("XRP", "XRP", "crypto"),
    ("BNB", "BNB", "crypto"), ("ADA", "Cardano", "crypto"), ("DOGE", "Dogecoin", "crypto"), ("LINK", "Chainlink", "crypto"),
    ("AVAX", "Avalanche", "crypto"), ("DOT", "Polkadot", "crypto"), ("LTC", "Litecoin", "crypto"), ("TRX", "TRON", "crypto"),
    ("XLM", "Stellar", "crypto"), ("HBAR", "Hedera", "crypto"), ("SUI", "Sui", "crypto"), ("TON", "Toncoin", "crypto"),
    ("XMR", "Monero", "crypto"), ("AAVE", "Aave", "crypto"),
    ("spx", "S&P 500", "index"), ("ndx", "NASDAQ", "index"), ("dji", "Dow Jones", "index"), ("dxy", "DXY (dollar)", "index"),
    ("gold", "Gold", "metal"), ("silver", "Silver", "metal"), ("platinum", "Platinum", "metal"), ("copper", "Copper", "metal"),
    ("mstr", "MicroStrategy", "stock"), ("tsla", "Tesla", "stock"),
]


# ---------------- cycle scenarios for the top altcoins (Cycles page, chart "cycscen") ----------------
# Top coins by market cap from data/markets.json (CoinGecko), without stablecoins / wrapped / exchange / gold tokens.
# For each: the 2022-23 cycle low, the peak after it, multiple vs bitcoin over the same cycle, drawdown from that peak,
# and beta / correlation to bitcoin (365 days of daily log returns). Recomputed at most every 6 hours.
SKIP = {"usdt", "usdc", "usds", "usde", "dai", "rlusd", "fdusd", "pyusd", "tusd", "usd1", "usdd", "susde", "bsc-usd", "usdtb", "usdf", "usdg",
        "figr_heloc", "wbt", "leo", "xaut", "paxg", "steth", "wbtc", "weth", "wsteth", "weeth", "cbbtc", "reth", "wbeth", "lbtc", "solvbtc",
        "bgb", "okb", "gt", "cro", "kcs", "ht", "bnsol", "jitosol", "msol", "buidl", "ustb", "ousg", "syrupusdc", "gho", "frax", "lusd"}


def _beta(a_ser, b_map, days=365):
    pts = sorted(a_ser)[-days - 1:]
    xs, ys = [], []
    for (t0, v0), (t1, v1) in zip(pts[:-1], pts[1:]):
        b0, b1 = b_map.get(t0), b_map.get(t1)
        if v0 > 0 and v1 > 0 and b0 and b1:
            ys.append(math.log(v1 / v0))
            xs.append(math.log(b1 / b0))
    if len(xs) < days * 0.6:
        return None, None
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    return sxy / sxx, sxy / math.sqrt(sxx * syy)


def cycle_alts(hist, btc_ts, btc_p, now):
    path = os.path.join(DATA, "cycle_alts.json")
    try:
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
        if time.time() - datetime.fromisoformat(old["updated"]).timestamp() < 6 * 3600:
            return
    except Exception:  # noqa: BLE001
        pass
    with open(os.path.join(DATA, "markets.json"), encoding="utf-8") as f:
        coins = json.load(f)["coins"]
    btc = dict(zip(btc_ts, btc_p))
    lo0, lo1 = datetime(2022, 5, 1, tzinfo=timezone.utc).timestamp(), datetime(2023, 6, 30, tzinfo=timezone.utc).timestamp()
    bl = min((t for t in btc_ts if lo0 <= t <= lo1), key=lambda t: btc[t])
    bpk = max((t for t in btc_ts if t > bl), key=lambda t: btc[t])
    rows = []
    for c in coins:
        sym = str(c.get("symbol", "")).lower()
        if sym in SKIP or sym == "btc" or "usd" in sym:
            continue
        S = sym.upper()
        try:
            ser = hist.get(S) or [(t, v) for t, v in crypto_history(S) if v and v > 0]
            hist[S] = ser
            if len(ser) < 300:
                continue
            m = dict(ser)
            ts = sorted(m)
            win = [t for t in ts if lo0 <= t <= lo1]
            listed = not win or ts[0] > lo0 + 30 * DAY
            lt0 = min(win, key=lambda t: m[t]) if win else min(ts[:30], key=lambda t: m[t])
            pk = max((t for t in ts if t > lt0), key=lambda t: m[t])
            bmult = btc[bpk] / btc[bl] if not listed else (max(btc[t] for t in btc_ts if t > lt0) / btc.get(lt0, btc[bl]))
            beta, corr = _beta(ser, btc)
            last = ts[-1]
            rows.append({"s": S, "n": c.get("name"), "rank": c.get("rank"), "mcap": c.get("mcap"), "price": round(m[last], 8), "t": last,
                         "low": round(m[lt0], 8), "lowT": lt0, "peak": round(m[pk], 8), "peakT": pk, "mult": round(m[pk] / m[lt0], 3),
                         "btcMult": round(bmult, 3), "dd": round(m[last] / m[pk] - 1, 4), "beta": beta and round(beta, 3), "corr": corr and round(corr, 3),
                         "listed": listed, "years": round(len(ts) / 365, 1)})
        except Exception:  # noqa: BLE001
            continue
        if len(rows) >= 20:
            break
    write("cycle_alts.json", {"updated": now, "btc": {"low": btc[bl], "lowT": bl, "peak": btc[bpk], "peakT": bpk}, "rows": rows})
    print(f"ok   cycle_alts      rows={len(rows)}")


def confidence(years):
    return max(1, min(9, int(years * 0.6) + 1))


def table_row(sym, name, kind, ts, P, risk, full_model=False):
    cur = next((r for r in reversed(risk) if r is not None), None)
    def back(days):
        target = ts[-1] - days * DAY
        for t, r in zip(reversed(ts), reversed(risk)):
            if t <= target and r is not None:
                return r4(r)
        return None
    years = (ts[-1] - ts[0]) / (365.25 * DAY)
    weekly = [r4(r) for r in risk[-365::7]]
    return {"s": sym.upper() if kind == "crypto" else sym, "n": name, "k": kind, "risk": r4(cur), "r7": back(7), "r30": back(30),
            "r90": back(90), "p": r4(P[-1]), "years": round(years, 1), "conf": 9 if full_model else confidence(years),
            "model": "full" if full_model else "generic", "spark": weekly}


def main(meta=None):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    try:
        m = btc_model()
        ts = m["ts"]
        for key, name in (("price", "risk_price"), ("onchain", "risk_onchain"), ("sum", "risk_sum"), ("stbr", "risk_stbr")):
            write(name + ".json", [(t, r4(v)) for t, v in zip(ts, m[key]) if v is not None])
        stats = band_stats(ts, m["P"], m["sum"])
        stats_p = band_stats(ts, m["P"], m["price"])
        cur = {k: r4(next(v for v in reversed(m[k]) if v is not None)) for k in ("price", "onchain", "sum", "stbr")}
        hist = {}
        for k in ("price", "onchain", "sum"):
            series = m[k]
            def ago(d, series=series):
                i = max(0, len(series) - 1 - d)
                return r4(series[i])
            hist[k] = {"d7": ago(7), "d30": ago(30), "d90": ago(90), "d365": ago(365),
                       "max365": r4(max(v for v in series[-365:] if v is not None)), "min365": r4(min(v for v in series[-365:] if v is not None))}
        # weekly component series for the "what drives it" view
        step = 7
        comp = {"t": ts[::step]}
        for k, v in m["components"].items():
            comp[k] = [r4(x) for x in v[::step]]
        bands = {"t": ts[::step], "fair": [r4(x) for x in m["fair"][::step]]}
        for k, v in m["bands"].items():
            bands[k] = [r4(x) for x in v[::step]]
        bands["t"].append(ts[-1])
        bands["fair"].append(r4(m["fair"][-1]))
        for k in m["bands"]:
            bands[k].append(r4(m["bands"][k][-1]))
        fut = {k: ([int(x) for x in v] if k == "t" else [r4(x) for x in v]) for k, v in m["fut"].items()}
        rows = [table_row("BTC", "Bitcoin", "crypto", ts, m["P"], m["sum"], full_model=True)]
        rows[0]["price_risk"] = cur["price"]
        rows[0]["onchain_risk"] = cur["onchain"]
        failed = []
        hist = {}
        alts_meta = {}
        for sym, name, kind in TABLE[1:]:
            try:
                ser = crypto_history(sym) if kind == "crypto" else load(sym)
                ser = [(t, v) for t, v in ser if v and v > 0]
                if kind == "crypto":
                    hist[sym] = ser
                if sym in ("ETH", "SOL", "BNB") and len(ser) > 400:  # daily price files for the Cycles page asset switch
                    write(f"px_{sym.lower()}.json", [(t, round(v, 6)) for t, v in ser])
                if len(ser) < 400:
                    raise RuntimeError("short history")
                a_ts, a_p, a_r = generic_risk(ser)
                rows.append(table_row(sym, name, kind, a_ts, a_p, a_r))
                if sym in ("ETH", "SOL", "BNB"):  # full risk history + band stats for the Risk page asset switch
                    write(f"risk_{sym.lower()}.json", [(t, r4(v)) for t, v in zip(a_ts, a_r) if v is not None])
                    def ago_a(dd, rr=a_r):
                        i = max(0, len(rr) - 1 - dd)
                        return r4(rr[i])
                    last = [v for v in a_r if v is not None]
                    alts_meta[sym] = {"current": r4(last[-1]), "years": round(len(a_ts) / 365, 1),
                                      "hist": {"d7": ago_a(7), "d30": ago_a(30), "d90": ago_a(90), "d365": ago_a(365),
                                               "max365": r4(max(v for v in a_r[-365:] if v is not None)), "min365": r4(min(v for v in a_r[-365:] if v is not None))},
                                      "stats": band_stats(a_ts, a_p, a_r)}
            except Exception as e:  # noqa: BLE001
                failed.append(f"{sym}: {str(e)[:60]}")
        write("risk_meta.json", {"updated": now, "current": cur, "hist": hist, "fit": m["fit"], "env": m["env"],
                                 "stats_sum": stats, "stats_price": stats_p, "components": comp, "bands": bands, "future": fut,
                                 "table": rows, "table_failed": failed, "live": m["live"], "alts": alts_meta, "last_price": r4(m["P"][-1]), "last_t": ts[-1]})
        try:
            cycle_alts(hist, ts, m["P"], now)
        except Exception as e:  # noqa: BLE001
            print(f"FAIL cycle_alts {e}", file=sys.stderr)
        chk = live_calc(m["live"], m["P"][-1], ts[-1])
        print("live check", {k: round(v, 4) for k, v in chk.items()}, "vs", cur)
        print(f"ok   risk            sum={cur['sum']} price={cur['price']} onchain={cur['onchain']} table={len(rows)} failed={len(failed)}")
        if meta is not None:
            meta["sources"]["risk"] = {"source": "risk model", "ok": True, "updated": now, "points": len(ts)}
    except Exception as e:  # noqa: BLE001
        print(f"FAIL risk {e}", file=sys.stderr)
        if meta is not None:
            prev = meta["sources"].get("risk", {})
            prev.update({"source": "risk model", "ok": False, "error": str(e)[:300], "failed_at": now})
            meta["sources"]["risk"] = prev


if __name__ == "__main__":
    main()
