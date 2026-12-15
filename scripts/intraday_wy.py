"""intraday_wy.py — Wyckoff day-trading signals for the paper bot's 30-minute and 15-minute accounts (Moshe, 2026-12-15).

A Python port of the site's detector (assets/snapshot.js: wyckoff(), atr(), pivots(), levelsFor()) so the day accounts can run
from the 15-minute data loop without opening the site. Same rules: a 50-candle trading range that ended 6 candles ago, and an
event in the last 6 candles: Spring / Upthrust (a break that closes back inside), SOS / SOW (a close outside the range on volume
above 1.4x the average), and LPS / LPSY (the retest after SOS / SOW that held).

The verdict (same words as the 4-hour engine):
  GO     the event agrees with the higher-timeframe direction (the engine's 4-hour verdict direction, which already agrees with
         the daily: scripts/analyst.py h4_view "dir") — Wyckoff trades with the bigger picture, never against it;
  WAIT   there is a higher-timeframe direction but no entry event on this timeframe;
  NO-GO  no higher-timeframe direction (or the event is against it).
The plan of a GO (a = ATR 14 of this timeframe, range = [sup, res] of the 50 candles):
  Spring    long  limit at sup (the test of the spring), stop under the spring low - 0.5a, target res (the other end of the range)
  SOS       long  limit at res (the retest), stop res - 1a, target res + half the range height
  LPS       long  market (the retest already held), stop res - 1a, same target
  UT        short limit at res, stop over the upthrust high + 0.5a, target sup
  SOW       short limit at sup, stop sup + 1a, target sup - half the range height
  LPSY      short market, stop sup + 1a, same target
The bot rejects plans with reward/risk under 1.5 or a stop under 0.2% (30m) / 0.15% (15m) away.
Not investment advice.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
LONG, SHORT = ("spring", "sos", "lps"), ("ut", "sow", "lpsy")
PHASE = {"spring": "C", "ut": "C", "sos": "D", "sow": "D", "lps": "D", "lpsy": "D"}


def atr(c, n=14):
    tr = [(k["h"] - k["l"]) if i == 0 else max(k["h"] - k["l"], abs(k["h"] - c[i - 1]["c"]), abs(k["l"] - c[i - 1]["c"])) for i, k in enumerate(c)]
    return sum(tr[-n:]) / n if len(tr) >= n else float("nan")


def wyckoff(c):
    """The site's wyckoff(): {"sup","res","ev","ev_t","phase","pos"} or None when there are too few candles."""
    n = len(c)
    a = atr(c)
    W = 50
    i0, i1 = n - W - 6, n - 6
    if i0 < 60 or a != a:
        return None
    rng = c[i0:i1]
    sup, res = min(k["l"] for k in rng), max(k["h"] for k in rng)
    vavg = sum(k["v"] for k in c[n - 56:n - 6]) / 50
    last = c[n - 6:]
    p = c[-1]["c"]
    ev = None
    for j, k in enumerate(last):
        big = k["v"] > 1.4 * vavg
        if sup - 2.5 * a < k["l"] < sup and k["c"] > sup:
            ev = ("spring", j, k)
        elif res < k["h"] < res + 2.5 * a and k["c"] < res:
            ev = ("ut", j, k)
        elif k["c"] > res and big:
            ev = ("sos", j, k)
        elif k["c"] < sup and big:
            ev = ("sow", j, k)
    if ev and ev[0] == "sos" and p > res and any(k["l"] <= res + 0.5 * a for k in last[ev[1] + 1:]):
        ev = ("lps", ev[1], ev[2])
    if ev and ev[0] == "sow" and p < sup and any(k["h"] >= sup - 0.5 * a for k in last[ev[1] + 1:]):
        ev = ("lpsy", ev[1], ev[2])
    return {"sup": sup, "res": res, "atr": a, "p": p, "pos": (p - sup) / ((res - sup) or 1), "ev": ev[0] if ev else None,
            "ev_k": ev[2] if ev else None, "ev_t": int(ev[2]["t"] * 1000) if ev else None, "phase": PHASE.get(ev[0]) if ev else ("B" if sup <= p <= res else "E")}


def plan(wy, ev):
    a, sup, res, p = wy["atr"], wy["sup"], wy["res"], wy["p"]
    h = res - sup
    k = wy["ev_k"]
    if ev == "spring":
        return {"side": 1, "entry": sup, "stop": min(sup, k["l"]) - 0.5 * a, "tgt": res}
    if ev == "sos":
        return {"side": 1, "entry": res, "stop": res - a, "tgt": res + 0.5 * h}
    if ev == "lps":
        return {"side": 1, "entry": p, "stop": res - a, "tgt": res + 0.5 * h}
    if ev == "ut":
        return {"side": -1, "entry": res, "stop": max(res, k["h"]) + 0.5 * a, "tgt": sup}
    if ev == "sow":
        return {"side": -1, "entry": sup, "stop": sup + a, "tgt": sup - 0.5 * h}
    return {"side": -1, "entry": p, "stop": sup + a, "tgt": sup - 0.5 * h}  # lpsy


def signal(c, htf_dir):
    """c: closed candles (dicts t(sec), o, h, l, c, v), oldest first. htf_dir: +1 / -1 / 0 from the 4-hour engine."""
    wy = wyckoff(c)
    if not wy:
        return None
    out = {"go": False, "dir": htf_dir, "ev": wy["ev"], "phase": wy["phase"], "sup": wy["sup"], "res": wy["res"], "ev_t": wy["ev_t"]}
    ev = wy["ev"]
    if htf_dir == 0:
        out["verdict"] = "NO-GO"
    elif ev and ((htf_dir > 0 and ev in LONG) or (htf_dir < 0 and ev in SHORT)):
        out.update(go=True, verdict="GO", plan=plan(wy, ev))
    elif ev:
        out["verdict"] = "NO-GO"  # an event against the bigger picture
    else:
        out["verdict"] = "WAIT"
    return out


def htf_dir(S):
    """The higher-timeframe direction (+1 / -1 / 0) = the 4-hour verdict's direction, which must agree with the daily."""
    if not S or not S.get("tfx"):
        return 0
    import analyst
    cy = analyst.cycle_view(S)
    dv = analyst.daily_view(S, cy["regime"])
    return int(analyst.h4_view(S, dv["dir"])["dir"] or 0)
