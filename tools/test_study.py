"""tools/test_study.py — which of the 15 tests of the stock screen really raise the odds? A study only: it changes nothing on the site (asked by Moshe 2026-12-22).

Every stock that passed the first screen on each session of the last ~two years, with its tests as they were on that day, and the trade of the book:
buy one cent above the last candle (within 5 sessions), stop one cent under the pullback, target 3 times the risk, up to 60 days.
Result in R: +3 at the target, -1 at the stop (worse when it gapped under it), otherwise the close of the last day. No fees.
For every test: the average R when it passed against when it failed, with a 90% range from resampling whole weeks (stocks of one week move together),
and the same difference in each half of the period. Run on GitHub (Yahoo is not reachable elsewhere): python tools/test_study.py
Limits: only companies that exist today and are worth over $300M today; old earnings dates are unknown.
"""
import collections
import datetime as dt
import json
import os
import random
import statistics as st
import sys
from multiprocessing import Pool

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import stock_market as m  # noqa: E402
import stock_scan as scan  # noqa: E402

DAYS = 60
SPY = {}


def result(b, i, e, s):
    """-> (how, R, stop distance in %) or None when it was never bought."""
    end = (dt.date.fromisoformat(b["d"][i]) + dt.timedelta(days=DAYS)).isoformat()
    if b["d"][-1] < end:
        return "young"
    buy = None
    for k in range(i + 1, len(b["d"])):
        if b["d"][k] > end:
            break
        o, h, low = b["o"][k], b["h"][k], b["l"][k]
        if buy is None:
            if low <= s and o < e:
                return None
            if h < e:
                if k - i >= 5:
                    return None
                continue
            buy = max(e, o)
            risk = buy - s
        if low <= s:
            return "stop", min((min(o, s) - buy) / risk, -1.0) if o < s else -1.0, risk / buy * 100
        if h >= buy + 3 * risk:
            return "3R", 3.0, risk / buy * 100
        last = b["c"][k]
    return None if buy is None else ("open", (last - buy) / risk, risk / buy * 100)


def one(job):
    sym, b = job
    out = []
    for i in range(300, len(b["d"]) - 1):
        lo = max(0, i - 519)
        x = {k: v[lo:i + 1] for k, v in b.items()}
        p, hi, low = x["c"][-1], max(x["h"][-252:]), min(x["l"][-252:])
        if p < 0.75 * hi or p < 1.3 * low or p <= 3 or not scan.gagula1({}, x)[0] or scan.looks_like_deal(x):
            continue
        j = SPY["pos"].get(b["d"][i])
        if j is None or j < 210:
            continue
        spy = {k: SPY["b"][k][max(0, j - 519):j + 1] for k in ("d", "o", "h", "l", "c")}
        r = scan.evaluate(x, None, spy)
        if not r:
            continue
        w = result(b, i, r["entry"], r["stop"])
        if w in (None, "young"):
            if w is None:
                out.append((b["d"][i], sym, None, None, None, scan.grade(r), "", ""))
            continue
        c = spy["c"]
        q = dict(r["q"], spy50=c[-1] > st.mean(c[-50:]), spy200=c[-1] > st.mean(c[-200:]), high5=r["off_high"] <= 5)
        out.append((b["d"][i], sym, w[0], round(w[1], 2), round(w[2], 2), scan.grade(r), "".join(str(int(r["tests"][t] is not False)) for t in scan.TESTS), "".join(str(int(bool(q.get(k)))) for k in QK)))
    return out


QK = ["third", "tight", "low80", "volume", "stop5", "rs", "spy50", "spy200", "high5"]


def week(d):
    return dt.date.fromisoformat(d).isocalendar()[:2]


def stats(rows):
    n = len(rows)
    w, s = sum(r[2] == "3R" for r in rows), sum(r[2] == "stop" for r in rows)
    return {"n": n, "win": round(100 * w / (w + s), 1) if w + s else None, "R": round(sum(r[3] for r in rows) / n, 3) if n else None}


def compare(rows, has, reps=400):
    """Average R with minus without, and its 90% range over resampled weeks."""
    by = collections.defaultdict(lambda: [0, 0.0, 0, 0.0])
    for r in rows:
        z, k = by[week(r[0])], 0 if has(r) else 2
        z[k] += 1
        z[k + 1] += r[3]
    cells = list(by.values())

    def diff(cs):
        a = [sum(c[k] for c in cs) for k in range(4)]
        return a[1] / a[0] - a[3] / a[2] if a[0] and a[2] else None
    rnd, d = random.Random(7), []
    for _ in range(reps):
        v = diff([cells[rnd.randrange(len(cells))] for _ in cells])
        if v is not None:
            d.append(v)
    d.sort()
    v = diff(cells)
    return None if v is None or len(d) < 50 else [round(v, 3), round(d[int(0.05 * len(d))], 3), round(d[int(0.95 * len(d))], 3)]


def main():
    com = scan.candles(["GLD", "SLV", "CPER", "CORN", "USO", "BNO", "UNG", "SRUUF", "URA", "SPY"])
    print("COM", json.dumps({k: {**m.state(b), "ch": m.sec.change(b["c"]), "last": b["d"][-1], "n": len(b["c"])} for k, b in com.items()}))
    spy = com["SPY"]
    SPY.update(b=spy, pos={d: i for i, d in enumerate(spy["d"])})
    q = {}
    for n in m.sec.ETF:
        q.update(scan.ask(("eq", "sector", n), ("gt", "intradaymarketcap", 300_000_000), ("gt", "avgdailyvol3m", 100_000), ("gt", "intradayprice", 3)))
    syms = [s for s, x in q.items() if x.get("quoteType") == "EQUITY" and x.get("exchange") in scan.EXCH and "-P" not in s]
    bars = scan.candles(syms)
    with Pool() as p:
        rows = [r for part in p.imap_unordered(one, list(bars.items()), chunksize=8) for r in part]
    seen, took = len(rows), [r for r in rows if r[2]]
    took.sort()
    days = sorted({r[0] for r in took})
    mid = days[len(days) // 2]
    print("STUDY", json.dumps({"stocks": len(bars), "rows": seen, "bought": len(took), "from": days[0], "to": days[-1], "mid": mid, "all": stats(took)}))
    halves = [[r for r in took if r[0] < mid], [r for r in took if r[0] >= mid]]

    def line(name, has):
        a, b = [r for r in took if has(r)], [r for r in took if not has(r)]
        print("LINE", json.dumps({"k": name, "pass": stats(a), "fail": stats(b), "diff": compare(took, has), "halves": [compare(h, has, 200) for h in halves]}))
    for i, t in enumerate(scan.TESTS):
        if t != "earn":
            line(t, lambda r, i=i: r[6][i] == "1")
    for i, t in enumerate(QK):
        line("q:" + t, lambda r, i=i: r[7][i] == "1")
    for n in range(6, 16):
        print("COUNT", n, json.dumps(stats([r for r in took if r[6].count("1") == n])))
    cuts = sorted(r[4] for r in took)
    for a, b in ((0, .2), (.2, .4), (.4, .6), (.6, .8), (.8, 1)):
        lo, hi = cuts[int(a * (len(cuts) - 1))], cuts[int(b * (len(cuts) - 1))]
        print("STOP", round(lo, 1), round(hi, 1), json.dumps(stats([r for r in took if lo <= r[4] <= hi])))
    first, last = [], {}
    for r in took:
        g, d = r[5], dt.date.fromisoformat(r[0])
        if (r[1], g) not in last or (d - last[(r[1], g)]).days >= 30:
            last[(r[1], g)] = d
            first.append(r)
    for g in ("pass", "watch", "no"):
        z = [r for r in first if r[5] == g]
        print("GRADE", g, json.dumps({"all": stats(z), "halves": [stats([r for r in z if r[0] < mid]), stats([r for r in z if r[0] >= mid])]}))
    for k in sorted({r[0][:7] for r in took}):
        print("MONTH", k, json.dumps(stats([r for r in took if r[0][:7] == k])))
    import base64
    import gzip
    z = base64.b64encode(gzip.compress("\n".join(",".join(map(str, r)) for r in took).encode())).decode()
    print("SIZE", len(z))
    for i in range(0, len(z), 60000):
        print("BLOB", z[i:i + 60000])


if __name__ == "__main__":
    main()
