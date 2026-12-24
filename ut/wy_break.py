"""Name a new high in Wyckoff terms. Candle = [day, o, h, l, c, vol]. Uses only candles up to `now`."""
import statistics as st

def clusters(idx, gap=4):
    out = []
    for i in idx:
        if not out or i - out[-1][-1] > gap: out.append([i])
        else: out[-1].append(i)
    return out

def trading_range(k, i):
    """Longest sideways range that ended right before candle i. None = there is no range, so no Wyckoff event can be named."""
    for L in range(150, 29, -5):
        a = i - L
        if a < 60: continue
        s = k[a:i]; hi = max(x[2] for x in s); lo = min(x[3] for x in s); H = hi - lo
        if H <= 0 or hi / lo > 2.2: continue
        c = [x[4] for x in s]
        up = clusters([j for j, x in enumerate(s) if x[2] >= hi - .15 * H]); dn = clusters([j for j, x in enumerate(s) if x[3] <= lo + .15 * H])
        if len(up) < 2 or len(dn) < 2: continue
        # sideways: the line through the closes moves less than 40% of the height
        n = len(c); mx = (n - 1) / 2; my = sum(c) / n
        slope = sum((j - mx) * (v - my) for j, v in enumerate(c)) / sum((j - mx) ** 2 for j in range(n))
        if abs(slope * n) > .4 * H: continue
        # alternation: top and bottom visited in turn
        seq = [t for _, t in sorted([(u[0], 'u') for u in up] + [(d[0], 'd') for d in dn])]
        if sum(p != q for p, q in zip(seq, seq[1:])) < 2: continue
        return {"a": a, "L": L, "hi": hi, "lo": lo, "H": H, "up": [a + u[0] for u in up], "dn": [a + d[0] for d in dn]}
    return None

def before(k, r):
    """Trend that led into the range: the move over the 60 days before it, against the range height."""
    s = k[max(0, r["a"] - 60):r["a"]]; mid = (r["hi"] + r["lo"]) / 2
    lo, hi = min(x[3] for x in s), max(x[2] for x in s)
    down, up = hi - mid, mid - lo
    if down > r["H"] and down > 1.5 * up: return "down"
    if up > r["H"] and up > 1.5 * down: return "up"
    return "?"

def weakness(k, r):
    """After the first two visits to the top: did supply show (a low in the bottom 20%, or under an earlier low) in the second half?"""
    half = r["a"] + r["L"] // 2
    return any(d >= half for d in r["dn"])

def name(k, i, now=None, wait=3):
    """Event at candle i, judged with the candles up to `now` (default: i itself)."""
    now = len(k) - 1 if now is None else now
    r = trading_range(k, i); e = k[i]
    if not r or e[2] <= r["hi"]: return {"t": "none", "r": r}
    R = r["hi"]; av = st.mean(x[5] for x in k[i - 20:i]); rv = e[5] / av if av else 0
    base = {"r": r, "rv": rv, "ctx": before(k, r), "pen": (e[2] - R) / r["H"]}
    back = next((j for j in range(i, min(now, i + wait) + 1) if k[j][4] <= R), None)
    if back is None:
        t = "sos" if rv >= 1.5 and (e[4] - e[3]) / ((e[2] - e[3]) or 1) >= .5 else "weakbreak"
        return {**base, "t": t}
    top = max(x[2] for x in k[i:back + 1]); mid = (r["hi"] + r["lo"]) / 2
    late = r["L"] >= 40 and len(r["up"]) >= 3 and weakness(k, r)
    t = {"down": "uta", "up": "utad" if late else "ut", "?": "false"}[base["ctx"]]
    state = "open"
    for j in range(back + 1, now + 1):
        if k[j][4] > top: state = "cancel"; break
        if k[j][4] < (r["lo"] if t == "utad" else mid): state = "ok"; break
    return {**base, "t": t, "state": state, "back": back, "top": top, "mid": mid, "at": j if state != "open" else None}
