"""tools/paper_bot_test.py — offline test of scripts/paper_bot.py (2026-12-15).

Synthetic 15-minute candles, no network. Covers: first run, limit order sizing (2% risk), fill / target / stop, a candle that
touches both stop and target (= stop), the fill candle (stop only), order expiry, leverage cap, market entry, time stop,
short side, signal withdrawn, invalid plans (counted once), cool-down, running the same candles twice (idempotent),
statistics, the e-mail lines, and the real engine (analyst.py) producing a GO plan from a hand-made snapshot.
Run: python3 tools/paper_bot_test.py  → ends with "OK — paper bot".
"""
import os
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import paper_bot as PB  # noqa: E402

PB.PDIR = tempfile.mkdtemp()
PB.CHARTS = False
M, H = PB.M15, PB.HOUR
T0 = 1_800_000_000_000 - (1_800_000_000_000 % M)


def cd(i, o, h, l, c):  # candle number i after T0
    return {"t": T0 + i * M, "o": o, "h": h, "l": l, "c": c}


def flat(i, p=89000):
    return cd(i, p, p + 50, p - 50, p)


def GO(side=1, entry=87000.0, stop=86050.0, tgt=92000.0, ev="lps"):
    return {"go": True, "verdict": "GO", "dir": side, "plan": {"side": side, "entry": entry, "stop": stop, "tgt": tgt}, "ev": ev, "phase": "D"}


NOGO = {"go": False, "verdict": "NO-GO", "dir": 0}


def fresh_state(price=89000, i0=0):
    st = PB.new_state("btc", T0 + i0 * M + 1000, price)
    st["proc"] = T0 + i0 * M - M
    st["cfg"]["tp1_frac"] = 0  # the old single-target tests; two targets are tested below
    return st


def now(i):
    return T0 + i * M + 5000


def close(a, b, tol=1e-6):
    return abs(a - b) <= tol * max(1, abs(b))


# 1) limit order sizing: risk = 2% of 100$ = 2$, distance 950 → 0.0021053 BTC, notional $183 (1.8x)
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
o = st["order"]
assert o and not st["pos"], o
assert close(o["qty"], 2 / 950), o["qty"]
assert not o["capped"] and close(o["qty"] * 87000, 183.16, 1e-3)
print("order:", round(o["qty"], 6), "BTC, notional", round(o["qty"] * 87000, 1))

# 2) the order fills (candle 3 trades down to 86990), then the target (candle 6)
PB.walk(st, [flat(1), flat(2), cd(3, 87500, 87600, 86990, 87100)])
assert st["pos"] and not st["order"] and close(st["pos"]["entry"], 87000)
PB.walk(st, [flat(4, 87100), flat(5, 87200), cd(6, 87300, 92100, 87200, 92000)])
assert not st["pos"] and len(st["trades"]) == 1, st["pos"]
t = st["trades"][0]
fees = o["qty"] * 87000 * 0.0005 + o["qty"] * 92000 * 0.0005
assert t["reason"] == "target" and close(t["pnl"], 5000 * o["qty"] - fees, 1e-4), t
assert 5.1 < t["r"] < 5.3, t["r"]
assert close(st["cash"], 100 + t["pnl"]) and st["cool_until"] > 0
print("target:", t["pnl"], "R", t["r"])

# 3) cool-down: no new order for 12 hours after a close
PB.maybe_order(st, GO(), now(7), 89000)
assert st["order"] is None
PB.maybe_order(st, GO(), T0 + 6 * M + 12 * H + M, 89000)
assert st["order"] is not None
print("cool-down ok")

# 4) stop: gap candle opens below the stop → exits at the open minus slippage; R close to −1
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.walk(st, [cd(1, 87100, 87200, 86990, 87100), cd(2, 87100, 87150, 87000, 87100), cd(3, 85800, 85900, 85700, 85800)])
t = st["trades"][0]
assert t["reason"] == "stop" and close(t["exit"], round(85800 * (1 - 0.0003), 2)), t
assert t["r"] < -1.0 and t["pnl"] < -2.0, t  # a gap makes the loss bigger than 2%
print("gap stop:", t["pnl"], "R", t["r"])

# 5) a candle that touches both stop and target counts as a stop
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.walk(st, [cd(1, 87100, 87200, 86990, 87100), cd(2, 87100, 92500, 85900, 90000)])
assert st["trades"][0]["reason"] == "stop", st["trades"]

# 6) the fill candle: only the stop counts (target ignored), the target is taken from the next candle
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.walk(st, [cd(1, 87100, 92500, 86990, 92000)])
assert st["pos"] and not st["trades"], "target in the fill candle must be ignored"
PB.walk(st, [cd(2, 92000, 92100, 91900, 92000)])
assert st["trades"][0]["reason"] == "target"
print("fill candle ok")

# 7) the order expires after 24 hours without a fill
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.walk(st, [flat(i) for i in range(1, 100)])
assert st["order"] is None and st["canceled"] == 1 and not st["trades"]
assert st["log"][-1]["k"] == "expired"

# 8) leverage cap: a very tight stop would need >3x → size shrinks, flagged
st = fresh_state()
PB.maybe_order(st, GO(entry=87000, stop=86700, tgt=88500), now(0), 89000)
o = st["order"]
assert o["capped"] and close(o["qty"] * 87000, 300), o
print("capped notional:", round(o["qty"] * 87000, 1))

# 9) market entry: the price is already below the long entry level
st = fresh_state(86900)
PB.maybe_order(st, GO(), now(0), 86900)
assert st["pos"] and st["order"] is None and st["pos"]["entry"] > 86900 and st["log"][-1].get("market")

# 10) time stop after 10 days
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.walk(st, [cd(1, 87100, 87200, 86990, 87100)] + [cd(i, 88000, 88100, 87900, 88000) for i in range(2, 10 * 96 + 5)])
t = st["trades"][0]
assert t["reason"] == "time" and 239 <= t["hold_h"] <= 241 and close(t["exit"], round(88000 * 0.9997, 2), 1e-4), t
print("time stop after", t["hold_h"], "hours")

# 11) short side: mirror image
st = fresh_state(88000)
PB.maybe_order(st, GO(-1, entry=91000, stop=92000, tgt=86000, ev="lpsy"), now(0), 88000)
o = st["order"]
assert o["side"] == -1 and close(o["qty"], 2 / 1000)
PB.walk(st, [cd(1, 90500, 91100, 90400, 90900), cd(2, 90900, 91000, 85900, 86500)])
t = st["trades"][0]
assert t["side"] == -1 and t["reason"] == "target" and t["pnl"] > 9 and 4.5 < t["r"] < 5.1, t
print("short:", t["pnl"], "R", t["r"])

# 12) the signal disappears → the pending order is withdrawn (no cool-down)
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
PB.maybe_order(st, NOGO, now(4), 89000)
assert st["order"] is None and st["canceled"] == 1 and st["cool_until"] == 0
PB.maybe_order(st, GO(), now(5), 89000)
assert st["order"] is not None

# 13) invalid plans are skipped and counted once
st = fresh_state()
bad = GO(entry=87000, stop=87500, tgt=92000)  # stop on the wrong side
for i in range(5):
    PB.maybe_order(st, bad, now(i), 89000)
assert st["order"] is None and st["skipped"] == 1, st["skipped"]
PB.maybe_order(st, GO(entry=87000, stop=86050, tgt=87500), now(6), 89000)  # reward smaller than risk
assert st["order"] is None and st["skipped"] == 2

# 14) the same candles twice change nothing
st = fresh_state()
PB.maybe_order(st, GO(), now(0), 89000)
cs = [cd(1, 87100, 87200, 86990, 87100), cd(2, 87100, 92100, 87100, 92000)]
PB.walk(st, cs)
import copy  # noqa: E402
snap = copy.deepcopy(st)
PB.walk(st, cs)
assert st == snap

# 15) step(): first run creates the state, next runs walk the candles; failed prices leave everything untouched
state_file = PB.path("btc")
if os.path.exists(state_file):
    os.remove(state_file)
calls = []


def fake(since, now_ms):
    calls.append(since)
    cs = [c for c in CAND if c["t"] >= since and c["t"] + M <= now_ms]
    return cs, 89000.0


CAND = [flat(i) for i in range(0, 12)]
PB.signal = lambda S: GO() if S == "go" else NOGO  # the engine is tested separately below
s1 = PB.step("go", T0 + 8 * M + 3000, "btc", fetch=fake)
assert s1 and s1["stats"]["n"] == 0 and s1["order"] and os.path.exists(state_file)
CAND += [cd(12, 87100, 87200, 86990, 87100), cd(13, 87100, 92100, 87100, 92000)] + [flat(i) for i in range(14, 20)]
s2 = PB.step("go", T0 + 20 * M + 3000, "btc", fetch=fake)
assert s2["stats"]["n"] == 1 and s2["stats"]["wins"] == 1 and s2["pos"] is None, s2["stats"]
assert s2["stats"]["equity"] > 100 and len(s2["curve"]) == 3
before = PB.load("btc")


def broken(since, now_ms):
    raise RuntimeError("Binance down")


assert PB.step("go", T0 + 30 * M, "btc", fetch=broken) is None and PB.load("btc") == before
print("step ok, equity", s2["stats"]["equity"])

# 16) statistics over several trades
st = fresh_state()
for pnl, r, reason, side, ev in ((4.0, 2.0, "target", 1, "lps"), (-2.0, -1.0, "stop", 1, "spring"), (-2.1, -1.05, "stop", -1, "lpsy"), (6.0, 3.0, "target", 1, "lps")):
    st["trades"].append({"i": len(st["trades"]) + 1, "side": side, "ev": ev, "phase": "D", "pnl": pnl, "r": r, "reason": reason, "hold_h": 5.0, "fees": 0.1, "capped": False})
st["curve"] = [[T0, 100.0, 89000], [T0 + H, 104.0, 89000], [T0 + 2 * H, 99.0, 89000], [T0 + 3 * H, 108.0, 89000]]
st["mark"] = {"t": T0, "p": 89000 * 1.1}
s = PB.stats(st)
assert s["n"] == 4 and s["wins"] == 2 and close(s["win_rate"], 0.5)
assert close(s["expectancy_r"], (2 - 1 - 1.05 + 3) / 4) and close(s["profit_factor"], 10 / 4.1)
assert s["max_losing_streak"] == 2 and close(s["max_dd"], 5 / 104) and close(s["bh_ret"], 0.1)
assert s["by_ev"]["LPS"]["n"] == 2 and s["by_side"]["short"]["n"] == 1 and s["by_reason"]["stop"]["n"] == 2
print("stats ok: PF", round(s["profit_factor"], 2), "DD", round(s["max_dd"] * 100, 1), "%")

# 17) e-mail lines
PB.save(PB.load("btc") or st)
txt = "\n".join(PB.mail_lines())
assert "בוט הדמה" in txt and "paper.html" in txt and "פחות מ-30 עסקאות" in txt, txt

# 18) the real engine: a hand-made snapshot with a daily + 4H bullish agreement and an LPS event gives a GO plan
del PB.signal
import importlib  # noqa: E402
importlib.reload(PB)
PB.PDIR = tempfile.mkdtemp()
PB.CHARTS = False
S = {"p": 89000, "rs": 0.35, "rp": 60000, "bal": 40000, "tfx": [
    {"tf": "h4", "bias": 1, "conf": 1, "score": 0.3, "pos": 5, "neg": 2, "lv": {"sup": 87000, "res": 92000, "atr": 900},
     "wy": {"ev": "lps", "phase": "D", "sup": 86500, "res": 92000}, "sigs": []},
    {"tf": "d1", "bias": 1, "conf": 2, "score": 0.4, "pos": 7, "neg": 2, "lv": {"sup": 85000, "res": 95000}, "wy": {}, "sigs": []},
    {"tf": "w1", "bias": 1, "conf": 1, "score": 0.2, "pos": 4, "neg": 2, "lv": {}, "wy": {}, "sigs": []}]}
sg = PB.signal(S)
assert sg and sg["go"] and sg["plan"]["side"] == 1 and sg["ev"] == "lps" and sg["plan"]["stop"] < sg["plan"]["entry"] < sg["plan"]["tgt"], sg
S["tfx"][1]["bias"], S["tfx"][1]["conf"] = 0, 0
sg2 = PB.signal(S)
assert sg2 and not sg2["go"], sg2
assert PB.signal(None) is None and PB.signal({"tfx": []}) is None
print("engine signal:", sg["plan"])

# 19) day accounts: the intraday Wyckoff port (scripts/intraday_wy.py)
import intraday_wy as IW  # noqa: E402


def range_candles(extra, n=130, base=89000.0, vol=100.0):
    """A 130-candle sideways range (89000 ± 300, ATR about 100) followed by `extra` (the last 6 candles decide the event)."""
    c = []
    for i in range(n - 6):
        mid = base + (150 if i % 8 < 4 else -150)
        c.append({"t": 1_800_000_000 + i * 900, "o": mid, "h": mid + 60, "l": mid - 60, "c": mid, "v": vol})
    for j in range(6):
        e = extra[j] if j < len(extra) else (base, base + 50, base - 50, base, vol)
        o, h, l, cl, v = e
        c.append({"t": 1_800_000_000 + (n - 6 + j) * 900, "o": o, "h": h, "l": l, "c": cl, "v": v})
    return c


quiet = range_candles([])
w = IW.wyckoff(quiet)
assert w and w["ev"] is None and w["phase"] == "B" and 88000 < w["sup"] < 89000 < w["res"] < 90000, w
assert IW.signal(quiet, 1)["verdict"] == "WAIT" and IW.signal(quiet, 0)["verdict"] == "NO-GO"
assert IW.wyckoff(quiet[:80]) is None
sup = w["sup"]
spring = range_candles([(sup + 20, sup + 40, sup - 90, sup + 30, 150)])  # a dip under the range low that closes back inside
g = IW.signal(spring, 1)
assert g["go"] and g["ev"] == "spring" and g["plan"]["side"] == 1 and g["plan"]["entry"] == sup and g["plan"]["tgt"] == w["res"] and g["plan"]["stop"] < sup - 90, g
assert not IW.signal(spring, -1)["go"] and IW.signal(spring, -1)["verdict"] == "NO-GO"  # against the bigger picture
assert IW.signal(spring, 0)["verdict"] == "NO-GO"
res = w["res"]
ut = range_candles([(res - 20, res + 90, res - 40, res - 30, 150)])
g = IW.signal(ut, -1)
assert g["go"] and g["ev"] == "ut" and g["plan"]["side"] == -1 and g["plan"]["entry"] == res and g["plan"]["tgt"] == sup and g["plan"]["stop"] > res + 90, g
sos = range_candles([(res - 10, res + 120, res - 20, res + 100, 400)])  # a close above the range on 4x volume
g = IW.signal(sos, 1)
assert g["go"] and g["ev"] == "sos" and g["plan"]["entry"] == res and close(g["plan"]["stop"], res - IW.atr(sos)), g
lps = range_candles([(res - 10, res + 120, res - 20, res + 100, 400), (res + 100, res + 130, res + 5, res + 110, 100)] + [(res + 110, res + 140, res + 90, res + 120, 100)] * 4)  # then a retest that holds
g = IW.signal(lps, 1)
assert g["go"] and g["ev"] == "lps" and g["plan"]["entry"] == lps[-1]["c"] and g["ev_t"] == int(lps[-6]["t"] * 1000), g
# all three bigger pictures (daily, 4H, 1H) must agree
assert IW.signal(spring, (1, 1, 1))["go"]
for bad in ((1, 1, 0), (1, 1, -1), (0, 1, 1), (1, -1, 1)):
    r = IW.signal(spring, bad)
    assert not r["go"] and r["verdict"] == "NO-GO" and r["dir"] == 0, (bad, r)
assert IW.signal(quiet, (1, 1, 1))["verdict"] == "WAIT" and IW.signal(quiet, (1, 1, 0))["verdict"] == "NO-GO"
up = [{"t": i, "o": 100 + i, "h": 101 + i, "l": 99 + i, "c": 100 + i, "v": 1} for i in range(200)]
dn = [{**k, "c": 300 - k["c"]} for k in up]
assert IW.hour_dir(up) == 1 and IW.hour_dir(dn) == -1 and IW.hour_dir(up[:50]) == 0 and IW.hour_dir(None) == 0
chop = up[:199] + [{**up[0], "c": 150}]  # a rising market with a single drop under the EMA50: not a clean direction
assert IW.hour_dir(chop) == 0
print("intraday signals ok:", g["ev"], round(g["plan"]["stop"]), round(g["plan"]["tgt"]))

# 20) a day account end to end: an order waits (sticky) until the HTF direction flips, an event is taken once
dst = PB.new_state("btc-m15", T0 + 1000, 89000)
dst["proc"] = T0 - M
cfg = dst["cfg"]
assert cfg["ttl_h"] == 3 and cfg["lev_cap"] == 10 and cfg["thin"] and cfg["min_rr"] == 1.5
sg = {"go": True, "verdict": "GO", "dir": 1, "plan": {"side": 1, "entry": 88800.0, "stop": 88600.0, "tgt": 89300.0}, "ev": "spring", "phase": "C", "ev_t": 111}
PB.maybe_order(dst, sg, now(0), 89000)
assert dst["order"] and close(dst["order"]["qty"] * 200, 2.0, 1e-3) and dst["used_ev"] == 111
assert dst["order"]["qty"] * 88800 <= 10 * 100 + 1e-6 and not dst["order"]["capped"], dst["order"]
PB.maybe_order(dst, {**sg, "go": False, "verdict": "WAIT", "plan": None, "ev_t": None}, now(2), 89000)
assert dst["order"], "a day order must survive the event leaving the 6-candle window"
PB.maybe_order(dst, {"go": False, "verdict": "NO-GO", "dir": 0, "dirs": [1, 1, -1]}, now(3), 89000)
assert dst["order"] is None and dst["canceled"] == 1, "a flip of the bigger picture withdraws it"
PB.maybe_order(dst, sg, T0 + 5 * H, 89000)
assert dst["order"] is None, "the same event is not taken twice"
dst["used_ev"] = None
PB.maybe_order(dst, {**sg, "plan": {"side": 1, "entry": 88800.0, "stop": 88600.0, "tgt": 89000.0}, "ev_t": 112}, T0 + 6 * H, 89000)
assert dst["order"] is None and dst["skipped"] == 1, "reward/risk under 1.5 is skipped"

# 21) thin accounts do not write on a quiet quarter hour, but do once an hour and on events
PB.PDIR = tempfile.mkdtemp()
PB.CHARTS = False
CAND = [flat(i) for i in range(0, 40)]
calls = []
q = PB.step(None, T0 + 4 * M + 3000, "btc-m15", fetch=fake, sig_fn=lambda: {"go": False, "verdict": "WAIT", "dir": 1})
assert q and os.path.exists(PB.path("btc-m15")), "first run writes"
t_first = os.path.getmtime(PB.path("btc-m15"))
mt = os.stat(PB.path("btc-m15")).st_mtime_ns
q2 = PB.step(None, T0 + 5 * M + 3000, "btc-m15", fetch=fake, sig_fn=lambda: {"go": False, "verdict": "WAIT", "dir": 1})
assert q2 and os.stat(PB.path("btc-m15")).st_mtime_ns == mt, "no write on a quiet quarter hour"
q3 = PB.step(None, T0 + 5 * M + 3000, "btc-m15", fetch=fake, sig_fn=lambda: {"go": True, "verdict": "GO", "dir": 1, "plan": {"side": 1, "entry": 88800.0, "stop": 88600.0, "tgt": 89300.0}, "ev": "lps", "phase": "D", "ev_t": 5})
assert q3["order"] and os.stat(PB.path("btc-m15")).st_mtime_ns != mt, "an order is written at once"
q4 = PB.step(None, T0 + 2 * H, "btc-m15", fetch=fake, sig_fn=lambda: {"go": False, "verdict": "WAIT", "dir": 1})
assert q4["updated"] == T0 + 2 * H, "written again after an hour"
txt = "\n".join(PB.mail_lines())
assert "יומי 15 דקות" in txt, txt
# 22) two targets: tp1 = halfway to the final target (not closer than 1R), half the position closes there and the stop moves to the entry
def two(first):
    st = PB.new_state("btc", T0 + 1000, 89000)
    st["proc"] = T0 - M
    PB.maybe_order(st, GO(), now(0), 89000)
    assert close(st["order"]["tp1"], 89500), st["order"]["tp1"]
    PB.walk(st, [cd(1, 87100, 87200, 86990, 87100)] + first)
    return st


st = two([cd(2, 87100, 89600, 87050, 89500), cd(3, 89500, 89520, 86900, 87100)])  # tp1, then the price falls back through the entry
t = st["trades"][0]
q = t["qty"]
assert t["reason"] == "be" and t["tp1_hit"] and [g["why"] for g in t["legs"]] == ["tp1", "be"], t
assert t["legs"][0]["px"] == 89500 and close(t["legs"][0]["q"], q / 2, 1e-3) and close(t["legs"][1]["px"], 87000 * 0.9997, 1e-6), t["legs"]
assert 1.0 < t["r"] < 1.4, t["r"]  # about +1.25R minus costs, the rest was closed at the entry
st = two([cd(2, 87100, 92100, 87050, 92000)])  # one candle touches both targets
t = st["trades"][0]
assert t["reason"] == "target" and [g["why"] for g in t["legs"]] == ["tp1", "target"] and close(t["legs"][0]["q"] + t["legs"][1]["q"], t["qty"], 1e-6), t
assert close(t["pnl"], 0.5 * t["qty"] * 2500 + 0.5 * t["qty"] * 5000 - t["fees"], 1e-3) and 3.5 < t["r"] < 3.9, t
st = two([cd(2, 87100, 87200, 86000, 86500)])  # the stop before any target
t = st["trades"][0]
assert t["reason"] == "stop" and not t["tp1_hit"] and len(t["legs"]) == 1 and t["r"] < -1.0, t
st = two([cd(2, 87100, 89600, 86000, 89000)])  # tp1 and a stop in the same candle: the stop wins (conservative)
assert st["trades"][0]["reason"] == "stop" and not st["trades"][0]["tp1_hit"]
st = two([cd(2, 87100, 89600, 87050, 89550), flat(3, 89550), cd(4, 89550, 89560, 86900, 89400)])  # tp1; later a dip to the moved stop (the entry)
assert st["trades"][0]["reason"] == "be"
st = two([cd(2, 87100, 89600, 87050, 89550)])  # still open after tp1: half is left, the balance includes the realized half
p = st["pos"]
assert p and p["tp1_hit"] and close(p["qty"], p["qty0"] / 2, 1e-3) and p["stop"] == p["entry"]
eq = PB.total_equity(st, 89550)
assert eq > 100 + 0.5 * p["qty0"] * 2500 * 0.9, eq
print("two targets ok")
# 23) charts: the plan chart when the order is placed, the closing chart when the trade closes (synthetic candles stand in for Binance)
import xml.dom.minidom  # noqa: E402
PB.PDIR = tempfile.mkdtemp()
rc = [{"t": T0 + i * M - 100 * M, "o": 89000 + (i % 7) * 20, "h": 89100 + (i % 7) * 20, "l": 88900 + (i % 7) * 20, "c": 89040 + ((i * 3) % 7) * 20, "v": 100 + i} for i in range(260)]
fch = lambda iv, a, b: [k for k in rc if a <= k["t"] <= b]  # noqa: E731
cst = PB.new_state("btc-m15", T0 + 1000, 89000)
cst["proc"] = T0 - M
cst["cfg"]["tp1_frac"] = 0.5
PB.save(cst)
sgc = {"go": True, "verdict": "GO", "dir": 1, "dirs": [1, 1, 1], "plan": {"side": 1, "entry": 88800.0, "stop": 88600.0, "tgt": 89500.0}, "ev": "spring", "phase": "C", "ev_t": T0 - 3 * M, "sup": 88800.0, "res": 89300.0}
q = PB.step(None, T0 + 500, "btc-m15", fetch=lambda a, b: ([], 89000.0), sig_fn=lambda: sgc, chart_fn=fch)
assert q["order"] and q["order"]["chart"] and q["order"]["dirs"] == [1, 1, 1], q["order"]
svg = open(os.path.join(PB.PDIR, q["order"]["chart"]), encoding="utf-8").read()
xml.dom.minidom.parseString(svg)  # well-formed
assert "88,800" in svg and "יעד 2" in svg and "כניסה" in svg and "Binance" in svg
cc = [flat(i, 88700) for i in range(1, 4)] + [cd(4, 88790, 88800, 88700, 88790)]
cc[2] = cd(3, 88900, 88990, 88790, 88900)  # fills
q["order"]  # noqa: B018
CAND = [flat(i) for i in range(0, 4)] + [cd(4, 88950, 88850, 88790, 88810)]
cands = [cd(1, 89000, 89050, 88950, 89000), cd(2, 88950, 88960, 88790, 88900), cd(3, 88900, 89350, 88880, 89300), cd(4, 89300, 89600, 89200, 89550)]
q2 = PB.step(None, T0 + 6 * M, "btc-m15", fetch=lambda a, b: (cands, 89550.0), sig_fn=lambda: {"go": False, "verdict": "WAIT", "dir": 1}, chart_fn=fch)
assert q2["trades"] and q2["trades"][0]["chart_out"] and q2["trades"][0]["chart_plan"] == q["order"]["chart"], q2["trades"]
svg2 = open(os.path.join(PB.PDIR, q2["trades"][0]["chart_out"]), encoding="utf-8").read()
xml.dom.minidom.parseString(svg2)
assert "רווח" in svg2 and "יעד 1" in svg2
def boom(iv, a, b):
    raise RuntimeError("Binance down")
q2["trades"][0]["chart_out"] = None
PB.save(q2)
q3 = PB.step(None, T0 + 7 * M, "btc-m15", fetch=lambda a, b: ([], 89550.0), sig_fn=lambda: None, chart_fn=boom)
assert q3["trades"][0]["tries"] == 1 and q3["trades"][0]["chart_out"] is None, "a failed picture is retried, never fatal"
print("charts ok")
# 24) the watchdog: a healthy set passes, every kind of rule-breaking or stalling is caught
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import paper_watchdog as WD  # noqa: E402
NOW = T0 + 10 * 3600 * 1000
def healthy(acct):
    st = PB.new_state(acct, NOW - 1000, 89000)
    st["updated"] = NOW - 600000
    return st
sts = {a: healthy(a) for a in WD.ACCTS}
assert WD.check(sts, NOW) == [], WD.check(sts, NOW)
bad = healthy("btc-m15"); bad["updated"] = NOW - 5 * 3600 * 1000
assert any("לא התעדכן" in p for p in WD.check({**sts, "btc-m15": bad}, NOW)), "stale file"
bad = healthy("btc-m15"); bad["pos"] = {"deadline": NOW - 3 * 3600 * 1000}
assert any("תקועה" in p for p in WD.check({**sts, "btc-m15": bad}, NOW)), "stuck position"
bad = healthy("btc-m15"); bad["cfg"]["risk"] = 0.05
assert any("risk" in p for p in WD.check({**sts, "btc-m15": bad}, NOW)), "changed rule"
def tr(**kw):
    t = {"i": 1, "side": 1, "ev": "spring", "t_in": NOW - 5000, "t_out": NOW - 4000, "entry": 100.0, "stop": 99.0, "tp1": 101.5, "tgt": 103.0, "qty": 2.0, "qty0": 2.0,
         "lev": 2.0, "pnl": 1.0, "eq_after": 101.0, "dirs": [1, 1, 1], "chart_out": None}
    t.update(kw)
    return t
def with_trade(t, acct="btc-m15"):
    b = healthy(acct); b["trades"] = [t]; b["cash"] = b["start_equity"] + t["pnl"]
    return WD.check({**sts, acct: b}, NOW)
assert with_trade(tr()) == [], with_trade(tr())
assert any("3 " in p or "יומי" in p for p in with_trade(tr(dirs=[1, 1, -1]))), "day trade without agreement"
assert any("הסיכון עבר" in p for p in with_trade(tr(qty0=5.0, qty=5.0))), "risk above 2%"
assert any("מינוף" in p for p in with_trade(tr(lev=14.0))), "leverage"
assert any("סדר מחירים" in p for p in with_trade(tr(stop=101.0))), "geometry"
assert any("חפיפה" in p for p in WD.check({**sts, "btc-m15": {**healthy("btc-m15"), "trades": [tr(), tr(i=2, t_in=NOW - 4500, t_out=NOW - 3000)], "cash": 102.0}}, NOW)), "overlap"
assert any("לא שווה" in p for p in with_trade(tr(pnl=1.0), "btc-m15")[:0] or WD.check({**sts, "btc-m15": {**healthy("btc-m15"), "trades": [tr()], "cash": 150.0}}, NOW)), "money"
assert any("אין קובץ" in p for p in WD.check({**sts, "btc": None}, NOW))
print("watchdog ok")
# 25) entry summary and the 10-trade review
import json  # noqa: E402
import paper_review as PR  # noqa: E402
assert q["order"]["why"] and any("Spring" in x for x in q["order"]["why"]) and any("יומי" in x for x in q["order"]["why"]), q["order"].get("why")
assert q2["trades"][0]["why"], "the why text travels with the trade"
def mk(i, reason, pnl, r, ev="spring", side=1, hold=2.0, tp1=False, fees=0.1):
    return {"i": i, "side": side, "ev": ev, "t_in": T0 + i * 1000, "t_out": T0 + i * 1000 + 500, "entry": 100.0, "stop": 100.0 - side, "tp1": 100.0 + 1.5 * side, "tgt": 100.0 + 3 * side, "qty": 1.0, "qty0": 1.0, "lev": 2.0,
            "pnl": pnl, "r": r, "fees": fees, "reason": reason, "tp1_hit": tp1, "hold_h": hold, "eq_after": 100.0 + pnl, "dirs": [side] * 3, "capped": False}
batch = [mk(1, "stop", -1.0, -1.0, hold=0.3), mk(2, "stop", -1.0, -1.0, hold=0.2), mk(3, "stop", -1.0, -1.0, hold=0.2), mk(4, "target", 3.0, 3.0), mk(5, "be", 0.4, 0.4, tp1=True),
         mk(6, "be", 0.4, 0.4, tp1=True), mk(7, "time", 0.0, 0.0, ev="sow", side=-1), mk(8, "time", -0.2, -0.2, ev="sow", side=-1), mk(9, "target", 3.0, 3.0), mk(10, "stop", -1.0, -1.0, dirs=None) if False else mk(10, "stop", -1.0, -1.0)]
batch[9]["dirs"] = [1, 1, -1]
rv = PR.review("btc-m15", "יומי 15 דקות", PB.CFG, batch, 1)
assert rv["count"] == 10 and rv["plan_violations"] == 1 and not rv["rows"][9]["plan_ok"] and rv["rows"][3]["verdict"] == "הצליחה" and rv["rows"][4]["verdict"] == "חלקית", rv["rows"]
assert any("סטופים" in x for x in rv["lessons"]) and any("חריגה" in x["text"] for x in rv["recs"]) and rv["recs"][0]["status"] == "הצעה"
rp = os.path.join(tempfile.mkdtemp(), "reviews.json")
stx = PB.new_state("btc-m15", T0, 100); stx["trades"] = batch[:9]; saved = []
assert PR.update({"btc-m15": stx}, saved.append, rp) == 0 and not os.path.exists(rp), "no review before 10 trades"
stx["trades"] = batch
assert PR.update({"btc-m15": stx}, saved.append, rp) == 1 and stx["reviewed"] == 1 and saved
assert PR.update({"btc-m15": stx}, saved.append, rp) == 0, "one review per batch, never twice"
assert len(json.load(open(rp, encoding="utf-8"))["reviews"]) == 1
print("review ok")
# 26) the breakout account on 55 coins (scripts/paper_sos.py): setup, Bitcoin's direction, entries, exits, limits, watchdog, review
import math  # noqa: E402
import paper_sos as PS  # noqa: E402
H4 = PS.H4
BAR0 = T0 // PS.DAY * PS.DAY
def rng_series(brk=1, n=200, vol=5.0, base=100.0, depth=5.0):
    """n candles of a 96-candle range (after a slow drift), then one breakout candle in direction brk (0 = none)."""
    k, p = [], base
    for i in range(n):
        q = base + depth * math.sin(2 * math.pi * i / 32)
        k.append({"t": BAR0 + (i - n) * H4, "o": p, "h": max(p, q) + .6, "l": min(p, q) - .6, "c": q, "v": 10.0})
        p = q
    if brk:
        e = base + brk * (depth + 2.5)
        k.append({"t": BAR0, "o": p, "h": max(p, e) + .1, "l": min(p, e) - .1, "c": e, "v": 10.0 * vol})
    return k
up, dn = rng_series(1), rng_series(-1)
g, gd = PS.signal_of(up, len(up) - 1), PS.signal_of(dn, len(dn) - 1)
assert g and g["side"] == 1 and 90 <= g["L"] <= 126 and g["stop"] < g["hi"] < up[-1]["c"] < g["far"], g
assert gd and gd["side"] == -1 and gd["far"] < dn[-1]["c"] < gd["lo"] < gd["stop"], gd
assert PS.signal_of(rng_series(1, vol=1.5), 200) is None, "low volume is not a breakout"
assert PS.signal_of(rng_series(0), 199) is None and PS.range_now(rng_series(0))[0] in range(15, 22)
line = lambda f: [{"t": BAR0 + (i - 200) * H4, "o": f(i), "h": f(i), "l": f(i), "c": f(i), "v": 1.0} for i in range(201)]  # noqa: E731
assert PS.btc_trend(line(lambda i: 100 + i))["dir"] == 1 and PS.btc_trend(line(lambda i: 300 - i))["dir"] == -1
x = PS.btc_trend(line(lambda i: 100 + i if i != 198 else 50))
assert x["dir"] == -1 and x["above"] == 4, "4 of 5 closes above the average is still not an uptrend"
def world(btc_up, brk):
    """A fake exchange: Bitcoin trends, the coins in brk break out (1 / -1), the others stay in the range."""
    btc = line(lambda i: 50000 + 40 * i * (1 if btc_up else -1))
    def get(c, iv, a, b):
        if c == "HYPE":
            raise RuntimeError("down")
        if iv == "15m":
            return [{"t": BAR0 + H4, "o": z, "h": z, "l": z, "c": z, "v": 1.0} for z in [58000.0 if c == "BTC" else 107.5]]
        if iv == "1d":
            return [{"t": BAR0 - i * PS.DAY, "o": 1, "h": 1, "l": 1, "c": 60000.0, "v": 1} for i in range(60, 0, -1)]
        k = btc if c == "BTC" else rng_series(brk.get(c, 0)) if brk.get(c) else rng_series(0, n=201)[:0] + [dict(z, t=z["t"] + H4) for z in rng_series(0)]
        return k + [{"t": BAR0 + H4, "o": k[-1]["c"], "h": k[-1]["c"], "l": k[-1]["c"], "c": k[-1]["c"], "v": 0.1}]
    return get
def fresh(btc_up, brk, late=5 * 60000):
    f = PS.PB.path("sos")
    if os.path.exists(f):
        os.remove(f)
    return PS.step(BAR0 + H4 + late, world(btc_up, brk), draw=False)
z = fresh(True, {"DOGE": 1, "ETH": 1, "SOL": 1, "ADA": -1})
assert [p["c"] for p in z["pos"]] == ["ETH", "SOL"], "two places, the larger coins first"
acts = {a["c"]: a["act"] for a in z["signals"]}
assert acts == {"ETH": "entered", "SOL": "entered", "DOGE": "full", "ADA": "against"}, acts
assert z["pending"] == ["HYPE"] and len(z["scan"]["rows"]) == 54, "one failing coin does not stop the scan"
p = z["pos"][0]
d = p["entry"] - p["stop"]
assert close(p["qty"] * d, 5.0, 1e-4) and close(p["tp1"] - p["entry"], 3 * d, 1e-5) and close(p["tgt"] - p["entry"], 20 * d, 1e-5) and any("ביטקוין" in w for w in p["why"])
again = PS.step(BAR0 + H4 + 20 * 60000, world(True, {"DOGE": 1, "ETH": 1, "SOL": 1}), draw=False)
assert len(again["pos"]) == 2 and len(again["signals"]) == 4, "a candle is scanned once"
z = fresh(False, {"ETH": 1, "ADA": -1})
assert [(p["c"], p["side"]) for p in z["pos"]] == [("ADA", -1)] and z["pos"][0]["tgt"] < z["pos"][0]["tp1"] < z["pos"][0]["entry"] < z["pos"][0]["stop"]
z = fresh(True, {"ETH": 1}, late=3 * 3600000)
assert not z["pos"] and z["signals"][0]["act"] == "late"
def pos_state(side=1):
    s = PS.new_state(T0, 50000.0)
    s["pos"].append({"i": 1, "c": "ETH", "side": side, "ev": "sos" if side > 0 else "sow", "entry": 100.0, "stop": 100.0 - 5 * side, "tp1": 100.0 + 15 * side, "tgt": 100.0 + 100 * side, "qty": 1.0, "qty0": 1.0,
                     "tp1_hit": False, "legs": [], "pnl": 0.0, "fees": 0.0, "notional": 100.0, "capped": False, "rng": [90, 99], "L": 96, "vr": 3.0, "spring": False, "ev_t": T0, "t_sig": T0, "t_fill": T0 + 1000,
                     "proc": T0 - 1, "deadline": T0 + 1000 + 30 * PS.DAY, "px": 100.0, "why": [], "chart_plan": None, "ctry": 0})
    return s, s["pos"][0]
s, p = pos_state()
PS.walk(s, p, [cd(0, 100, 130, 99, 101), cd(1, 101, 116, 100, 115), cd(2, 115, 118, 99, 100)])
assert p["tp1_hit"] and close(p["qty"], .5) and p["stop"] == 95.0 and len(p["legs"]) == 1 and p["legs"][0]["px"] == 115, "half at 3x (not in the entry candle), the stop stays"
PS.walk(s, p, [cd(1, 101, 300, 1, 115), cd(3, 100, 101, 90, 92)])
t = s["trades"][0]
assert not s["pos"] and t["reason"] == "stop" and close(t["legs"][1]["px"], 95 * .9997) and 0.9 < t["r"] < 1.0, t
s, p = pos_state()
PS.walk(s, p, [cd(1, 100, 116, 94, 100)])
assert s["trades"][0]["reason"] == "stop" and -1.06 < s["trades"][0]["r"] < -1.0, "stop first when one candle touches both"
s, p = pos_state()
PS.walk(s, p, [cd(1, 100, 116, 99, 116), cd(2, 116, 201, 110, 200)])
assert s["trades"][0]["reason"] == "target" and 11.3 < s["trades"][0]["r"] < 11.5
s, p = pos_state(-1)
PS.walk(s, p, [cd(1, 100, 101, 84, 85), cd(30 * 96, 60, 61, 59, 60)])
assert s["trades"][0]["reason"] == "time" and 5.3 < s["trades"][0]["r"] < 5.5, s["trades"][0]["r"]
s["updated"], s["scan"] = NOW, {"bar": NOW - H4, "t": NOW, "miss": []}
assert PS.check(s, NOW + 1000) == [], PS.check(s, NOW + 1000)
assert any("לא התעדכן" in q for q in PS.check(s, NOW + 5 * PS.HOUR)) and PS.check(None, NOW)
s["trades"][0]["risk"] = 9.0
assert any("הסיכון" in q for q in PS.check(s, NOW + 1000))
s["trades"][0]["risk"] = 5.0
s["cfg"]["tp2_r"] = 9
assert any("tp2_r" in q for q in PS.check(s, NOW + 1000)), "changed rule"
s["trades"] = [{**s["trades"][0], "i": i + 1} for i in range(30)]
rp = os.path.join(tempfile.mkdtemp(), "reviews.json")
assert PS.add_reviews(s, rp) == 3 and PS.add_reviews(s, rp) == 0 and json.load(open(rp, encoding="utf-8"))["reviews"][0]["n"] == 3
assert PS.stats(s)["verdict"]["k"] == "good" and PS.verdict(s["trades"][:29]) is None
svg = PS.make_chart(s, "out", s["trades"][0], NOW, lambda c, iv, a, b: rng_series(0, n=100, base=.02, depth=.001) and [dict(q, t=T0 + (i - 98) * H4) for i, q in enumerate(rng_series(0, n=120))])
assert "ETH/USDT" in open(os.path.join(PB.PDIR, svg), encoding="utf-8").read()
print("breakout account ok")
print("OK — paper bot")
