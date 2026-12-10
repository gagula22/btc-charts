"""Back-test of the analyst engine's rules (scripts/analyst.py) on the history stored in data/.

Run from the repo root:  python3 tools/backtest_engine.py  [> report.txt]

What it can test offline (daily data only):
  L1 cycle & value: risk-metric tiers, weekly regime (Bull Market Support Band / 200-week MA), price vs realized price
     (price / MVRV), Fear & Greed extremes, and DCA variants (plain / Cowen tiers / tiers spread in a bear regime).
  L2 daily direction: the technical daily score (same formula as snapshot.js trackRecord) with and without the weekly veto
     and a confidence threshold, 7-day horizon.
Not testable here: Wyckoff events, derivatives and the 4H layer (no 4H history in data/; Binance is not reachable).
Caveat: data/risk_sum.json is computed with today's fit of the whole history, so it knows the future (look-ahead bias);
risk-tier results are an upper bound, not a promise.
"""
import json
import math
import os
import statistics as st

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def series(name):
    d = json.load(open(os.path.join(ROOT, "data", name + ".json")))
    s = d.get("series", d) if isinstance(d, dict) else d
    return {int(t) // 86400: float(v) for t, v in s if v is not None}


P, MV, RS, FG = series("price"), series("mvrv"), series("risk_sum"), series("fng_hist")
days = sorted(d for d in P if P[d] > 0)
start = days.index(next(d for d in days if d >= 15706))  # 2013-01-01
px = [P[d] for d in days]


def sma(a, n):
    out, s = [None] * len(a), 0.0
    for i, v in enumerate(a):
        s += v
        if i >= n:
            s -= a[i - n]
        if i >= n - 1:
            out[i] = s / n
    return out


def ema(a, n):
    out, k, e = [None] * len(a), 2 / (n + 1), None
    for i, v in enumerate(a):
        e = v if e is None else v * k + e * (1 - k)
        out[i] = e if i >= n - 1 else None
    return out


def rsi(a, n=14):
    out, g, l = [None] * len(a), 0.0, 0.0
    for i in range(1, len(a)):
        ch = a[i] - a[i - 1]
        up, dn = max(ch, 0), max(-ch, 0)
        if i <= n:
            g += up / n
            l += dn / n
            if i == n:
                out[i] = 100 - 100 / (1 + g / l) if l else 100
        else:
            g = (g * (n - 1) + up) / n
            l = (l * (n - 1) + dn) / n
            out[i] = 100 - 100 / (1 + g / l) if l else 100
    return out


# weekly closes (every 7th day aligned to the last day) for the weekly regime
wk_idx = list(range(len(px) - 1, -1, -7))[::-1]
wcl = [px[i] for i in wk_idx]
w20, w21, w200 = sma(wcl, 20), ema(wcl, 21), sma(wcl, 200)
regime = [None] * len(px)  # +1 above BMSB and 200W, -1 below both, 0 in between (as of the last weekly close)
j = -1
for i in range(len(px)):
    while j + 1 < len(wk_idx) and wk_idx[j + 1] <= i:
        j += 1
    if j < 0 or w20[j] is None or w21[j] is None:
        continue
    bm = wcl[j] > max(w20[j], w21[j]), wcl[j] < min(w20[j], w21[j])
    m2 = None if w200[j] is None else wcl[j] > w200[j]
    if m2 is None:
        regime[i] = 1 if bm[0] else -1 if bm[1] else 0
    else:
        regime[i] = 1 if bm[0] and m2 else -1 if bm[1] and not m2 else 0


def fwd(i, h):
    return px[i + h] / px[i] - 1 if i + h < len(px) else None


def summ(rets):
    r = [x for x in rets if x is not None]
    if not r:
        return "—"
    return f"n={len(r):4d}  median {st.median(r) * 100:+6.1f}%  positive {sum(x > 0 for x in r) / len(r) * 100:5.1f}%"


out = []
pr = out.append
pr("=== L1: risk-metric tiers (risk_sum), forward returns ===  (look-ahead bias: upper bound)")
tiers = [(0, .1), (.1, .2), (.2, .3), (.3, .4), (.4, .5), (.5, .6), (.6, .7), (.7, .8), (.8, 1.01)]
for lo, hi in tiers:
    idx = [i for i in range(start, len(px)) if days[i] in RS and lo <= RS[days[i]] < hi]
    pr(f"risk {lo:.1f}-{hi:.1f}  ({len(idx)} days)")
    for h in (30, 90, 365):
        pr(f"   {h:3d}d: {summ([fwd(i, h) for i in idx])}")

pr("\n=== L1: low risk (<0.2) split by weekly regime ===")
for rg, nm in ((-1, "bear (below BMSB and 200W)"), (0, "transition"), (1, "bull")):
    idx = [i for i in range(start, len(px)) if days[i] in RS and RS[days[i]] < .2 and regime[i] == rg]
    pr(f"{nm}: {len(idx)} days")
    for h in (30, 90, 365):
        pr(f"   {h:3d}d: {summ([fwd(i, h) for i in idx])}")

pr("\n=== L1: price vs realized price (price / MVRV) ===")
for lo, hi, nm in ((0, .9, "more than 10% below realized"), (.9, 1, "0-10% below realized"), (1, 1.5, "0-50% above"), (1.5, 99, "more than 50% above")):
    idx = [i for i in range(start, len(px)) if days[i] in MV and lo <= MV[days[i]] < hi]
    pr(f"{nm}: {len(idx)} days")
    for h in (30, 90, 365):
        pr(f"   {h:3d}d: {summ([fwd(i, h) for i in idx])}")
below = [(days[i], MV[days[i]]) for i in range(start, len(px)) if days[i] in MV]
pr("deepest MVRV (price/realized) in each bear market: "
   + ", ".join(f"{y}: {min(v for d, v in below if 1970 + d / 365.25 >= y and 1970 + d / 365.25 < y + 1):.2f}" for y in (2015, 2019, 2020, 2022) if any(1970 + d / 365.25 >= y and 1970 + d / 365.25 < y + 1 for d, _ in below)))

pr("\n=== L1: Fear & Greed ===")
for lo, hi, nm in ((0, 16, "<=15 extreme"), (16, 26, "16-25"), (26, 75, "26-74"), (75, 101, ">=75 greed")):
    idx = [i for i in range(len(px)) if days[i] in FG and lo <= FG[days[i]] < hi]
    pr(f"{nm}: {len(idx)} days")
    for h in (30, 90, 365):
        pr(f"   {h:3d}d: {summ([fwd(i, h) for i in idx])}")

pr("\n=== L1: DCA variants, $100 a week since 2014 (final value of the bought BTC at today's price, per $ invested) ===")
MULT = [(.1, 5), (.2, 4), (.3, 3), (.4, 2), (.5, 1), (.6, 0)]
s14 = days.index(next(d for d in days if d >= 16071))
for nm, rule in (("plain DCA", "plain"), ("Cowen tiers (sell above 0.6)", "tiers"), ("tiers, sell only above 0.7", "t07"), ("tiers, no selling", "nosell"), ("Cowen tiers, bear regime spread x0.5 + catch-up when regime turns", "spread")):
    btc = inv = bank = cash = 0.0
    for i in range(s14, len(px), 7):
        r = RS.get(days[i])
        if r is None:
            continue
        m = 1 if rule == "plain" else next((k for lim, k in MULT if r < lim), -1)
        if rule == "t07" and m == -1 and r < .7:
            m = 0
        if rule == "nosell" and m == -1:
            m = 0
        amt = 100 * m
        if rule == "spread" and m > 0 and regime[i] == -1:
            bank += amt * 0.5
            amt *= 0.5
        if rule == "spread" and regime[i] in (0, 1) and bank > 0:
            amt += bank
            bank = 0
        if amt > 0:
            btc += amt / px[i]
            inv += amt
        elif amt < 0 and btc > 0:  # sell 1% of the stack a week above the sell line; the cash is kept
            cash += btc * 0.01 * px[i]
            btc *= 0.99
    if bank:
        btc += bank / px[-1]
        inv += bank
    val = btc * px[-1] + cash
    pr(f"{nm:70s} invested ${inv:,.0f}  value ${val:,.0f} (cash ${cash:,.0f})  x{val / inv:.2f}")

pr("\n=== L2: daily technical direction (trackRecord formula), 7-day horizon ===")
m50, m200, r14 = sma(px, 50), sma(px, 200), rsi(px)
e12, e26 = ema(px, 12), ema(px, 26)
macd = [None if a is None or b is None else a - b for a, b in zip(e12, e26)]
sig = ema([x or 0 for x in macd], 9)
hist = [None if m is None else m - s for m, s in zip(macd, sig)]
rows = []
for i in range(max(start, 210), len(px) - 7):
    if None in (m50[i], m200[i], r14[i], hist[i], hist[i - 1], regime[i]):
        continue
    ab = (px[i] > m50[i]) + (px[i] > m200[i])
    sMa = 2 if ab == 2 else -2 if ab == 0 else 1 if ab >= 1 else -1
    sR = 1 if r14[i] >= 55 else -1 if r14[i] <= 45 else 0
    h, hp = hist[i], hist[i - 1]
    sM = 2 if h > 0 and h >= hp else 1 if h > 0 else -1 if h < 0 and h > hp else -2
    sc = (sMa * 2 + sR + sM * 1.5) / 9
    rows.append((i, sc, regime[i], fwd(i, 7)))
base = sum(r[3] > 0 for r in rows) / len(rows)
pr(f"baseline: price higher after 7 days on {base * 100:.1f}% of {len(rows)} days")


def hit(sel, d):
    s = [r for r in rows if sel(r)]
    if not s:
        return "—"
    ok = sum((r[3] > 0) if d > 0 else (r[3] < 0) for r in s)
    return f"{ok / len(s) * 100:5.1f}% of {len(s)}"


for th in (0.15, 0.3, 0.5):
    pr(f"|score| >= {th}:  bull {hit(lambda r: r[1] >= th, 1)}   bear {hit(lambda r: r[1] <= -th, -1)}")
    pr(f"   with weekly veto (only with regime):  bull {hit(lambda r: r[1] >= th and r[2] >= 0, 1)}   bear {hit(lambda r: r[1] <= -th and r[2] <= 0, -1)}")
    pr(f"   against the regime (vetoed cases):     bull {hit(lambda r: r[1] >= th and r[2] < 0, 1)}   bear {hit(lambda r: r[1] <= -th and r[2] > 0, -1)}")
pr("regime alone as the daily direction:  " + f"bull {hit(lambda r: r[2] > 0, 1)}   bear {hit(lambda r: r[2] < 0, -1)}")
pr("baseline inside the bear regime: price higher after 7 days " + hit(lambda r: r[2] < 0, 1))
print("\n".join(out))
