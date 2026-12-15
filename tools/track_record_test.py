"""tools/track_record_test.py — offline test of scripts/track_record.py (2026-12-15).

Builds 60 days of synthetic hourly candles and a log of daily conclusions, then checks:
  * scoring at the true horizon, the flat band, the baseline and the edge;
  * GO plans resolved to win / loss;
  * the "weak" flag after 20+ scored calls with a negative edge (the self-correction);
  * that the e-mail lines and the page render.
Run: python3 tools/track_record_test.py  → ends with "OK — track record".
"""
import datetime as dt
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import track_record as TR  # noqa: E402

H, D = TR.HOUR, TR.DAY
t0 = 1_790_000_000_000 - (1_790_000_000_000 % H)
# a steady uptrend with a daily wave: up over 7 days, noisy hour to hour
candles = []
for i in range(24 * 60):
    p = 50000 * (1 + 0.004 * i / 24) + 400 * math.sin(i / 7)
    candles.append((t0 + i * H, p + 150, p - 150, p))
TR._cache["h"] = candles
TR._cache["d"] = []
now = t0 + 24 * 60 * H


def px(t):
    return next(c[3] for c in candles if c[0] <= t < c[0] + H)


# case A: the daily layer always says DOWN in an uptrend → must be "weak"
clog = []
for d in range(45):
    t = t0 + d * D + 5 * H
    clog.append({"t": t, "p": px(t), "s": 1, "m": -1, "l": 1, "h": 0, "cm": 2, "v": "WAIT"})
s = TR.evaluate(clog, now)
m = s["layers"]["m"]
assert m["n"] >= 20, m
assert m["hit"] < 0.2, m
assert TR.weak(s, "m"), m
assert s["layers"]["l"]["status"] in ("few", "strong", "neutral"), s["layers"]["l"]
assert s["layers"]["h"]["n"] == 0  # no hourly calls logged
print("weak daily layer:", f"hit {m['hit']:.2f} base {m['base']:.2f} edge {m['edge']:+.2f}", "→", m["status"])

# case B: the daily layer says UP → right; must not be weak; edge ≈ 0 because "always up" also wins in a pure uptrend
for c in clog:
    c["m"] = 1
s = TR.evaluate(clog, now)
m = s["layers"]["m"]
assert m["hit"] > 0.9 and not TR.weak(s, "m"), m
print("right daily layer:", f"hit {m['hit']:.2f} base {m['base']:.2f} edge {m['edge']:+.2f}", "→", m["status"])

# case C: GO plans — a long with a near target wins, a long with a stop above the price loses
tA = t0 + 3 * D
clog.append({"t": tA, "p": px(tA), "s": 1, "m": 1, "l": 1, "h": 0, "v": "GO", "plan": {"side": 1, "entry": px(tA), "stop": px(tA) * 0.9, "tgt": px(tA) * 1.01}})
tB = t0 + 4 * D
clog.append({"t": tB, "p": px(tB), "s": 1, "m": 1, "l": 1, "h": 0, "v": "GO", "plan": {"side": 1, "entry": px(tB), "stop": px(tB) * 1.5, "tgt": px(tB) * 2}})
s = TR.evaluate(clog, now)
assert s["go"]["win"] == 1 and s["go"]["loss"] == 1, s["go"]
print("GO plans:", s["go"])

# case D: flat band — a 6-hour call in a flat market is neither right nor wrong
flat = [(t0 + i * H, 50010, 49990, 50000) for i in range(24 * 3)]
TR._cache["h"] = flat
s = TR.evaluate([{"t": t0, "p": 50000, "h": 1, "s": 0, "m": 0, "l": 0}], t0 + 2 * D)
assert s["layers"]["h"]["flat"] == 1 and s["layers"]["h"]["n"] == 0, s["layers"]["h"]
TR._cache["h"] = candles

# output renders
s = TR.evaluate(clog, now)
md = "\n".join(TR.lines(s))
assert "כמה המסקנות צדקו" in md and "accuracy.html" in md
pg = TR.page(s, dt.datetime(2026, 12, 15, 7, 0))
assert pg.startswith("<!DOCTYPE html>") and "כמה מנוע המסקנות צדק" in pg and pg.count("<tr>") > 40
out = os.path.join(os.environ.get("TMPDIR", "/tmp"), "track_record_preview.html")
with open(out, "w", encoding="utf-8") as f:
    f.write(pg)
print("page preview:", out)
print("OK — track record")
