"""python3 tools/stock_market_test.py -> "OK — stock market". Offline test of scripts/stock_market.py: states, runs, trades, counting."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import stock_market as m  # noqa: E402


def bars(c, w=1.0):
    return {"d": [f"2026-{1 + i // 28:02d}-{1 + i % 28:02d}" for i in range(len(c))], "o": c[:], "h": [x + w for x in c], "l": [x - w for x in c], "c": c[:]}


flat = [100.0] * 260
assert m.state(bars(flat))["state"] == "range" and m.state(bars(flat))["run"] < 0       # an unchanged day is not a rise
d = m.state(bars(flat + [99.0, 97.0, 90.0]))
assert d["state"] == "down" and d["run"] == -3 or d["run"] < -3, d
assert m.state(bars([50 + i * 0.2 for i in range(250)] + [98.0, 92.0]))["state"] == "pullback"
u = m.state(bars(flat + [104.0, 110.0, 118.0, 126.0]))
assert u["state"] == "stretched" and u["run"] == 4 and all(g > 0 for g in u["gap"]), u


def t(days, e=10.0, s=9.0):   # days after the signal: (open, high, low)
    b = {"o": [0] + [x[0] for x in days], "h": [0] + [x[1] for x in days], "l": [0] + [x[2] for x in days]}
    return m.trade(b, 0, range(1, len(days) + 1), e, s)


assert t([(9.8, 10.2, 9.5), (10.5, 13.1, 10.2)]) == "3R"
assert t([(9.8, 10.2, 9.5), (10.1, 10.3, 8.9)]) == "stop"
assert t([(9.8, 13.5, 8.9)]) == "none"            # under the stop before it was bought: no trade
assert t([(10.1, 13.5, 8.9)]) == "stop"           # both on one day: the loss counts
assert t([(9.5, 9.8, 9.2)] * 8) == "none" and t([(9.8, 10.2, 9.5)] * 3) == "open"
assert t([(11.0, 13.5, 10.8), (13, 17.1, 12.9)]) == "3R" and t([(11.0, 13.5, 10.8)]) == "open"   # a gap up: bought at the open, so the risk is bigger
rows = [{"sym": "A", "day": x, "full": True, "how": h} for x, h in (("2026-01-01", "3R"), ("2026-01-20", "stop"), ("2026-02-02", "stop"))]
assert [r["day"] for r in m.apart(rows)] == ["2026-01-01", "2026-02-02"] and m.summary(m.apart(rows)) == {"n": 2, "r3": 1, "stop": 1}
assert m.cut(bars(flat), "2026-01-03")["d"][-1] == "2026-01-03"
up = bars(flat + [105.0])
assert m.extreme(up) == (1, round((105 / 101 - 1) * 100, 2)) and m.extreme(bars(flat + [90.0]))[0] == -1 and m.extreme(bars(flat)) == (0, None) and m.extreme(bars([1.0] * 100)) == (0, None)
new = bars([100.0] * 270 + [102.0, 104.0, 103.0])            # passed 101 on the first of the three days, still above it two sessions later
assert m.held(new) == [new["d"][270], 2, round((103 / 101 - 1) * 100, 2), 3], m.held(new)
assert m.held(bars([100.0] * 270 + [102.0, 100.0, 103.0]))[3] == 2       # one of the three days closed back under it
assert m.held(bars([100.0] * 270 + [104.0, 100.5])) is False and m.held(bars([100.0] * 273)) is None     # fell back under it / never passed
assert m.held(bars([100.0] * 255 + [110.0] + [109.0] * 20)) is None and m.held(bars([1.0] * 100)) is None   # passed long before / too young
sums = lambda c: [sum(c[:i]) for i in range(len(c) + 1)]  # noqa: E731
up3 = [100.0] * 60 + [99.0, 103.0, 104.0, 105.0]
assert m.streak(up3, sums(up3), 50) == 3 and m.streak([100.0] * 60, sums([100.0] * 60), 50) == 0
assert m.streak([1.0 + i for i in range(60)], sums([1.0 + i for i in range(60)]), 50) == 11   # only the sessions that have a 50-day average
fall = {"d": [f"d{i:03d}" for i in range(100)], "c": [100.0] * 60 + [110.0, 100.0, 90.0, 95.0] + [96.0] * 36}
assert m.last_dip(fall) == ["d060", "d062", -18.2] and m.over(fall, "d060", "d062") == -18.2 and m.over(fall, "x", "d062") is None
print("OK — stock market")
