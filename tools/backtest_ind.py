"""Back-test of the six TradingView-style indicators (assets/indcalc.js) on full BTCUSDT candles from Binance.

Runs on GitHub Actions (workflow backtest.yml; Binance is not reachable from every machine):
    python3 tools/backtest_ind.py > tools/backtest_ind_report.txt
For every closed candle it computes each indicator exactly as indcalc.js + snapshot.js sigInd() do (only past data), turns
it into a vote (-2..+2) and checks the price after the horizon: 7 days on the daily chart, 6 candles (24 h) on the 4-hour
chart. It prints the hit rate of up-votes and down-votes against the base rate, plus the events (squeeze fired, CHoCH).
"""
import json
import math
import sys
import time
import urllib.request

HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"]


def klines(iv, start_ms):
    out, t = [], start_ms
    while True:
        js = None
        for h in HOSTS:
            try:
                with urllib.request.urlopen(f"{h}/api/v3/klines?symbol=BTCUSDT&interval={iv}&startTime={t}&limit=1000", timeout=30) as r:
                    js = json.loads(r.read())
                break
            except Exception as e:  # noqa: BLE001
                print(f"# {h} {iv}: {e}", file=sys.stderr)
        if js is None:
            raise SystemExit("Binance not reachable")
        if not js:
            break
        out += [{"t": x[0] / 1000, "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4]), "v": float(x[5])} for x in js]
        if len(js) < 1000:
            break
        t = js[-1][0] + 1
        time.sleep(0.2)
    return out[:-1]  # drop the candle that is still open


NaN = float("nan")
fin = math.isfinite


def sma(a, n):
    out, s = [NaN] * len(a), 0.0
    for i, v in enumerate(a):
        s += v
        if i >= n:
            s -= a[i - n]
        if i >= n - 1:
            out[i] = s / n
    return out


def ema(a, n):
    k, e, out = 2 / (n + 1), NaN, []
    for i, v in enumerate(a):
        if not fin(e):
            e = sum(a[i - n + 1:i + 1]) / n if i >= n - 1 else NaN
        else:
            e = v * k + e * (1 - k)
        out.append(e)
    return out


def rma(a, n):
    r, s, c, out = NaN, 0.0, 0, []
    for v in a:
        if not fin(r):
            s += v
            c += 1
            if c == n:
                r = s / n
        else:
            r = (r * (n - 1) + v) / n
        out.append(r)
    return out


def tr_(B):
    return [b["h"] - b["l"] if i == 0 else max(b["h"] - b["l"], abs(b["h"] - B[i - 1]["c"]), abs(b["l"] - B[i - 1]["c"])) for i, b in enumerate(B)]


def votes(B):
    n = len(B)
    c = [b["c"] for b in B]
    h = [b["h"] for b in B]
    l = [b["l"] for b in B]
    V = {k: [0] * n for k in ("obv", "adx", "sqz", "st", "ichi", "ms")}
    ev = {"sqz_fired": [], "choch": [], "bos": []}
    # OBV + CMF
    obv = [0.0]
    for i in range(1, n):
        obv.append(obv[-1] + (B[i]["v"] if c[i] > c[i - 1] else -B[i]["v"] if c[i] < c[i - 1] else 0))
    oe = ema(obv, 20)
    mfv = [((b["c"] - b["l"]) - (b["h"] - b["c"])) / (b["h"] - b["l"]) * b["v"] if b["h"] > b["l"] else 0 for b in B]
    for i in range(40, n):
        vv = sum(b["v"] for b in B[i - 19:i + 1])
        cmf = sum(mfv[i - 19:i + 1]) / vv if vv else 0
        s = (0.5 if obv[i] > oe[i] else -0.5) + (0.5 if cmf > 0.05 else -0.5 if cmf < -0.05 else 0)
        pc, oc = c[i] / c[i - 20] - 1, obv[i] - obv[i - 20]
        if pc > 0.01 and oc < 0:
            s -= 0.5
        elif pc < -0.01 and oc > 0:
            s += 0.5
        V["obv"][i] = 2 if s >= 1 else 1 if s > 0 else -2 if s <= -1 else -1 if s < 0 else 0
    # ADX
    up, dn = [0.0], [0.0]
    for i in range(1, n):
        u, d = h[i] - h[i - 1], l[i - 1] - l[i]
        up.append(u if u > d and u > 0 else 0)
        dn.append(d if d > u and d > 0 else 0)
    atr, pu, pd = rma(tr_(B), 14), rma(up, 14), rma(dn, 14)
    pdi = [100 * a / b if fin(a) and b else NaN for a, b in zip(pu, atr)]
    mdi = [100 * a / b if fin(a) and b else NaN for a, b in zip(pd, atr)]
    dx = [100 * abs(a - b) / (a + b) if fin(a) and fin(b) and a + b else 0 for a, b in zip(pdi, mdi)]
    adx = rma(dx, 14)
    for i in range(40, n):
        a, bull, rising = adx[i], pdi[i] > mdi[i], adx[i] > adx[i - 3]
        V["adx"][i] = (2 if bull else -2) if a >= 25 else (1 if bull else -1) if a >= 20 and rising else 0
    # TTM Squeeze
    m, rg = sma(c, 20), sma(tr_(B), 20)
    sd = [NaN] * n
    for i in range(19, n):
        w = c[i - 19:i + 1]
        mu = sum(w) / 20
        sd[i] = math.sqrt(max(0, sum(x * x for x in w) / 20 - mu * mu))
    on = [fin(m[i]) and fin(rg[i]) and m[i] - 2 * sd[i] > m[i] - 1.5 * rg[i] and m[i] + 2 * sd[i] < m[i] + 1.5 * rg[i] for i in range(n)]
    src = [NaN if i < 19 else c[i] - ((max(h[i - 19:i + 1]) + min(l[i - 19:i + 1])) / 2 + m[i]) / 2 for i in range(n)]
    val = [NaN] * n
    for i in range(38, n):
        y = src[i - 19:i + 1]
        if not all(fin(q) for q in y):
            continue
        sx, sy = sum(range(20)), sum(y)
        sxy, sxx = sum(k * y[k] for k in range(20)), sum(k * k for k in range(20))
        b = (20 * sxy - sx * sy) / (20 * sxx - sx * sx)
        val[i] = (sy - b * sx) / 20 + b * 19
    last_on = -1
    for i in range(40, n):
        if on[i - 1]:
            last_on = i - 1
        if not fin(val[i]):
            continue
        fired = not on[i] and last_on >= 0 and i - last_on <= 5
        if not on[i] and on[i - 1]:
            ev["sqz_fired"].append((i, 1 if val[i] > 0 else -1))
        rise = val[i] > val[i - 1]
        s = 0 if on[i] else (0.75 if val[i] > 0 else -0.75) if fired else (0.5 if rise else 0.25) if val[i] > 0 else (-0.5 if not rise else -0.25)
        V["sqz"][i] = 0 if on[i] else (2 if val[i] > 0 else -2) if fired else (1 if s >= 0.5 else -1 if s <= -0.5 else 0)
    # Supertrend
    at = rma(tr_(B), 10)
    fu = fd = NaN
    trd = 1
    for i in range(n):
        if not fin(at[i]):
            continue
        hl = (h[i] + l[i]) / 2
        bu, bd = hl - 3 * at[i], hl + 3 * at[i]
        pc = c[i - 1] if i else c[i]
        fu = max(bu, fu) if fin(fu) and pc > fu else bu
        fd = min(bd, fd) if fin(fd) and pc < fd else bd
        if trd == 1 and c[i] < fu:
            trd = -1
        elif trd == -1 and c[i] > fd:
            trd = 1
        V["st"][i] = trd
    # Ichimoku (current cloud = spans computed 25 bars ago)
    def mid(k, i):
        return (max(h[i - k + 1:i + 1]) + min(l[i - k + 1:i + 1])) / 2
    for i in range(80, n):
        tk, kj = mid(9, i), mid(26, i)
        j = i - 25
        sa, sb = (mid(9, j) + mid(26, j)) / 2, mid(52, j)
        top, bot = max(sa, sb), min(sa, sb)
        pos = 1 if c[i] > top else -1 if c[i] < bot else 0
        tkx = 1 if tk > kj else -1 if tk < kj else 0
        s = (1 if tkx > 0 else 0.5) if pos == 1 else (-1 if tkx < 0 else -0.5) if pos == -1 else 0
        V["ichi"][i] = 2 if s >= 1 else 1 if s > 0 else -2 if s <= -1 else -1 if s < 0 else 0
    # market structure: pivots 5/5 become known 5 bars later (no look-ahead)
    w = 5
    lastH = lastL = None
    trend, lastev = 0, None
    for i in range(n):
        p = i - w
        if p >= w:
            if all(h[p] > h[j] for j in range(p - w, p + w + 1) if j != p):
                lastH = [h[p], False]
            if all(l[p] < l[j] for j in range(p - w, p + w + 1) if j != p):
                lastL = [l[p], False]
        if lastH and not lastH[1] and c[i] > lastH[0]:
            kind = "choch" if trend == -1 else "bos"
            ev[kind].append((i, 1))
            lastev = (i, 1, kind)
            trend, lastH[1] = 1, True
        if lastL and not lastL[1] and c[i] < lastL[0]:
            kind = "choch" if trend == 1 else "bos"
            ev[kind].append((i, -1))
            lastev = (i, -1, kind)
            trend, lastL[1] = -1, True
        V["ms"][i] = 0 if not lastev else (2 * lastev[1] if lastev[2] == "choch" and i - lastev[0] <= 10 else trend)
    return V, ev


def report(name, B, H, start):
    V, ev = votes(B)
    c = [b["c"] for b in B]
    idx = [i for i in range(start, len(B) - H)]
    up = sum(c[i + H] > c[i] for i in idx) / len(idx)
    print(f"\n=== {name}: {len(B)} candles, horizon {H} candles, base rate up {up * 100:.1f}% / down {100 - up * 100:.1f}% ===")
    for k, a in V.items():
        bu = [i for i in idx if a[i] > 0]
        bd = [i for i in idx if a[i] < 0]
        su = [i for i in idx if a[i] >= 2]
        sdn = [i for i in idx if a[i] <= -2]
        f = lambda s, d: f"{sum((c[i + H] > c[i]) if d > 0 else (c[i + H] < c[i]) for i in s) / len(s) * 100:5.1f}% of {len(s):5d}" if s else "   —"
        med = lambda s: f"{sorted(c[i + H] / c[i] - 1 for i in s)[len(s) // 2] * 100:+5.2f}%" if s else "—"
        print(f"{k:5s} up-vote {f(bu, 1)} (median {med(bu)}) | down-vote {f(bd, -1)} (median {med(bd)}) | strong up {f(su, 1)} | strong down {f(sdn, -1)}")
    for k, lst in ev.items():
        for d in (1, -1):
            s = [i for i, x in lst if x == d and start <= i < len(B) - H]
            print(f"event {k:9s} {'up  ' if d > 0 else 'down'}: right {f(s, d)} (median {med(s)})")


if __name__ == "__main__":
    t0 = int(time.mktime((2017, 8, 17, 0, 0, 0, 0, 0, 0))) * 1000
    D1 = klines("1d", t0)
    report("BTCUSDT daily (7 days)", D1, 7, 120)
    H4 = klines("4h", t0)
    report("BTCUSDT 4-hour (24 hours)", H4, 6, 120)
    print(f"\nrun {time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime())}; source Binance spot klines; formulas = assets/indcalc.js")
