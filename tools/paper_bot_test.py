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
    st["pos"] = {"side": side, "qty": 0.001, "entry": 87000.0, "stop": 86000.0, "tgt": 90000.0, "t_sig": T0, "t_fill": T0, "ev": ev, "phase": "D", "eq0": st["cash"], "capped": False, "deadline": T0 + 9 * 10 ** 9}
    PB.close_pos(st, T0 + 5 * H, 87000.0 + (pnl * 1000), reason)
    st["trades"][-1].update(pnl=pnl, r=r)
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
chop = dn[:199] + [{**dn[0], "c": 300}]  # a falling market with a single spike above the EMA50: not a clean direction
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
print("OK — paper bot")
