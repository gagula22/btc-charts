"""paper_sos.py — the fourth paper account: 4-hour range breakouts (SOS / SOW) on 55 coins (approved by Moshe, 2026-12-28).

PAPER ONLY: no exchange, no keys, no real money. State: data/paper/sos.json; page: paper.html, first tab (assets/papersos.js).
The three older accounts (scripts/paper_bot.py) are untouched. Called every 15 minutes by scripts/paper_intraday.py.

The rules (decided by Moshe unless marked *; the research is summarised in docs/BOT-SOS.md). Do not change without asking him:
  * Bitcoin decides the direction: its last 5 closed 4-hour candles all above the simple 89 average (SMA, never EMA) = uptrend =
    longs only; anything else = shorts only. Never against Bitcoin.
  * Setup: a trading range of 15-21 days (90-126 candles of 4 hours) and a 4-hour candle that closes out of it: above the top with
    high volume (SOS, long) or below the bottom (SOW, short: the exact mirror image). The definition is locked in find().
  * Entry: at the market price of the first run after that candle closed (the study entered at the next candle's open).
    A run that comes more than 2 hours late does not enter (*), it only logs the signal.
  * Stop: beyond the breakout candle and the broken line, plus half an ATR. It NEVER moves.
  * Exits: 50% at 3 times the risk, the other 50% at 20 times the risk or after 30 days, whichever comes first.
  * 100$ start, a fixed 5$ risk per trade, at most 2 open trades, one per coin; total size at most 3x the balance (*).
  * More signals than free places in the same candle: the larger coin first, i.e. the order of COINS (*; the study found no
    difference between tie-break rules).
  * Costs as in the other accounts: fee 0.05% per side, slippage 0.03% on market fills. Funding is ignored.
  * Every 15-minute candle since the last run is walked in order; a candle that touches both stop and target counts as a stop.
Standard library only (the data loop installs nothing). Not investment advice.
"""
import concurrent.futures as cf
import json
import math
import os
import sys
import urllib.request

import paper_bot as PB

M15, HOUR, H4, DAY = PB.M15, PB.HOUR, 4 * PB.HOUR, 24 * PB.HOUR
ACCT = "sos"
NAME = "פריצות מטווח 4 שעות"
# order = market cap on 2026-12-27, used only to choose between simultaneous signals
COINS = ["BTC", "ETH", "BNB", "XRP", "SOL", "TRX", "HYPE", "ZEC", "DOGE", "LINK", "ADA", "XLM", "BCH", "LTC", "NEAR", "UNI", "AVAX", "SUI",
         "HBAR", "TAO", "SHIB", "ENA", "PEPE", "QNT", "AAVE", "JST", "WLD", "ALGO", "DOT", "ICP", "ETC", "ARB", "JUP", "CAKE", "INJ", "ATOM",
         "STRK", "DASH", "VET", "FIL", "RAY", "STX", "ETHFI", "PYTH", "APT", "SUN", "TIA", "SEI", "CRV", "XTZ", "FET", "LUNC", "LDO", "GNO", "BONK"]
HL = {"HYPE"}  # not on Binance spot: candles from Hyperliquid
CFG = {"start": 100.0, "risk_usd": 5.0, "slots": 2, "lev_cap": 3.0, "fee": 0.0005, "slip": 0.0003, "tp1_r": 3.0, "tp2_r": 20.0,
       "tp1_frac": 0.5, "max_hold_d": 30, "late_h": 2.0, "halt_below": 10.0}
RULE = {"max_h": 10, "max_net": 0.35, "touches": 2, "vol": 2.0, "close": 0.7, "rng": 1.0, "buf": 0.5, "sp_back": 3, "sp_reb": 0.4, "sp_deep": 0.33}
LENS = range(126, 89, -6)  # 21 days down to 15 days
NEED = 300                 # 4-hour candles per coin (range 126 + 20 days for the volume average + spare)
# the study (601 longs / 382 shorts, 2019-2026, same exits), in units of risk after costs
PAST = {"long": 0.72, "short": -0.03}


def rnd(x):
    return float(f"{x:.8g}")


# ---------------------------------------------------------------- prices
def _hl(coin, iv, start, end):
    body = json.dumps({"type": "candleSnapshot", "req": {"coin": coin, "interval": iv, "startTime": int(start), "endTime": int(end)}}).encode()
    req = urllib.request.Request("https://api.hyperliquid.xyz/info", data=body, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return [[x["t"], x["o"], x["h"], x["l"], x["c"], x["v"], x["T"]] for x in json.loads(r.read())]


def fetch(coin, iv, start, end):
    """Candles of one coin from start to end (ms), the still open one included (its close = the price now)."""
    step = {"15m": M15, "4h": H4, "1d": DAY}[iv]
    out, s = [], int(start)
    for _ in range(8):
        if coin in HL:
            rows = _hl(coin, iv, s, end)
        else:
            import market_py
            rows = market_py._get(f"symbol={coin}USDT&interval={iv}&startTime={s}&endTime={int(end)}&limit=1000")
        out += [{"t": int(x[0]), "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4]), "v": float(x[5])} for x in rows]
        if len(rows) < 1000:
            break
        s = int(rows[-1][0]) + step
    return out


# ---------------------------------------------------------------- the setup
def mirror(k):
    return [{"t": x["t"], "o": -x["o"], "h": -x["l"], "l": -x["h"], "c": -x["c"], "v": x["v"]} for x in k]


def _visits(mask):
    return sum(1 for i, m in enumerate(mask) if m and (i == 0 or not mask[i - 1]))


def atr20(k, i):
    """Average true range of the 20 candles BEFORE candle i."""
    if i < 21:
        return 0.0
    return sum(max(k[j]["h"] - k[j]["l"], abs(k[j]["h"] - k[j - 1]["c"]), abs(k[j]["l"] - k[j - 1]["c"])) for j in range(i - 20, i)) / 20


def vol_ratio(k, i):
    """Volume of candle i against the average of the same hour of the day in the 20 days before it."""
    hr = k[i]["t"] // HOUR % 24
    v = [k[j]["v"] for j in range(i - 1, -1, -1) if k[j]["t"] // HOUR % 24 == hr][:20]
    return k[i]["v"] / (sum(v) / 20) if len(v) == 20 and sum(v) > 0 else None


def range_ok(k, i, L, atr):
    """The trading range of the L candles before candle i, or None when it is not a proper range."""
    w = k[i - L:i]
    top, bot = max(x["h"] for x in w), min(x["l"] for x in w)
    hgt = top - bot
    if hgt <= 0 or hgt > RULE["max_h"] * math.sqrt(L / 60) * atr or abs(k[i - 1]["c"] - k[i - L]["c"]) > RULE["max_net"] * hgt:
        return None
    if _visits([x["h"] > top - .25 * hgt for x in w]) < RULE["touches"] or _visits([x["l"] < bot + .25 * hgt for x in w]) < RULE["touches"]:
        return None
    return top, bot, hgt


def has_spring(k, i, L, hgt):
    """A false break of an earlier support inside the range, after its first third, closed back within 3 candles."""
    a = i - L
    s = min(range(a, i), key=lambda j: k[j]["l"])
    if s - a < L // 3 or s >= i - 1:
        return False
    b = min(range(a, s - 4), key=lambda j: k[j]["l"])
    sup = k[b]["l"]
    before = min(x["l"] for x in k[a:s])
    if before < sup and before < k[s]["l"]:
        return False
    if max(x["h"] for x in k[b:s]) - sup < RULE["sp_reb"] * hgt or sup - k[s]["l"] > RULE["sp_deep"] * hgt or k[s]["l"] >= sup:
        return False
    return any(k[m]["c"] > sup for m in range(s, min(s + RULE["sp_back"], i)))


def find(k, i):
    """Is candle i (closed) an SOS out of a 15-21 day range? A range with a Spring is preferred, then the longest one.
    -> {"top","bot","hgt","atr","vr","L","spring"} or None. For shorts pass mirror(k): the prices come back negated."""
    if i < 127:
        return None
    c, atr = k[i], atr20(k, i)
    size = c["h"] - c["l"]
    if not atr > 0 or c["c"] <= c["o"] or size < RULE["rng"] * atr or c["c"] - c["l"] < RULE["close"] * size:
        return None
    vr = vol_ratio(k, i)
    if vr is None or vr < RULE["vol"]:
        return None
    first = None
    for L in LENS:
        top = max(x["h"] for x in k[i - L:i])
        if not (c["c"] > top and k[i - 1]["c"] <= top):
            continue
        r = range_ok(k, i, L, atr)
        if not r:
            continue
        got = {"top": r[0], "bot": r[1], "hgt": r[2], "atr": atr, "vr": vr, "L": L, "spring": has_spring(k, i, L, r[2])}
        if got["spring"]:
            return got
        first = first or got
    return first


def signal_of(k, i):
    """-> the breakout of candle i in either direction, prices positive: {"side","stop","far","lo","hi","vr","L","spring"} or None."""
    for side, x in ((1, k), (-1, mirror(k))):
        e = find(x, i)
        if e:
            stop = min(x[i]["l"], e["top"]) - RULE["buf"] * e["atr"]
            lo, hi = sorted((abs(e["top"]), abs(e["bot"])))
            return {"side": side, "stop": side * stop, "far": side * (e["top"] + e["hgt"]), "lo": lo, "hi": hi, "vr": e["vr"], "L": e["L"], "spring": e["spring"]}
    return None


def btc_trend(k):
    """k = closed 4-hour Bitcoin candles -> {"dir","c","sma","above"}: above = how many of the last 5 closes were over their SMA 89."""
    c = [x["c"] for x in k]
    sma = lambda j: sum(c[j - 88:j + 1]) / 89  # noqa: E731
    n = len(c)
    above = sum(1 for j in range(n - 5, n) if c[j] > sma(j))
    return {"dir": 1 if above == 5 else -1, "c": c[-1], "sma": sma(n - 1), "above": above}


def range_now(k):
    """The range the coin is in right now (closed candles), for the table on the page: (days, bottom, top) or None."""
    n, a = len(k), atr20(k, len(k) - 1)
    for L in LENS:
        r = range_ok(k, n, L, a) if n >= L and a > 0 else None
        if r:
            return round(L / 6), r[1], r[0]
    return None


# ---------------------------------------------------------------- state
def new_state(now_ms, btc):
    st = {"v": 1, "acct": ACCT, "name": NAME, "cfg": dict(CFG), "start_ts": now_ms, "start_equity": CFG["start"], "cash": CFG["start"], "price0": btc,
          "pos": [], "trades": [], "signals": [], "scan": None, "pending": [], "curve": [[now_ms, CFG["start"], btc]], "mark": {"t": now_ms, "p": btc},
          "saved_h": 0, "updated": now_ms, "halted": False, "log": [], "n": 0, "capped": 0}
    PB.event(st, now_ms, "start", p=btc)
    return st


def floating(st, p):
    px = p.get("px") or p["entry"]
    return p["side"] * (px - p["entry"]) * p["qty"] - p["qty"] * p["entry"] * st["cfg"]["fee"]


def equity(st):
    return st["cash"] + sum(floating(st, p) for p in st["pos"])


def reduce(st, p, t, px, qty, why):
    cfg = st["cfg"]
    qty = min(qty, p["qty"])
    fee = qty * (p["entry"] + px) * cfg["fee"]
    pnl = p["side"] * (px - p["entry"]) * qty - fee
    st["cash"] += pnl
    p["pnl"] += pnl
    p["fees"] += fee
    p["qty"] -= qty
    p["legs"].append({"t": int(t), "px": rnd(px), "q": rnd(qty), "why": why, "pnl": round(pnl, 3)})
    PB.event(st, t, why, c=p["c"], side=p["side"], p=rnd(px), pnl=round(pnl, 3))
    if p["qty"] <= p["qty0"] * 1e-9:
        close(st, p, t, why)


def close(st, p, t, why):
    risk = p["qty0"] * abs(p["entry"] - p["stop"])
    avg = sum(g["px"] * g["q"] for g in p["legs"]) / sum(g["q"] for g in p["legs"])
    st["trades"].append({k: p.get(k) for k in ("c", "side", "ev", "spring", "vr", "L", "rng", "entry", "stop", "tp1", "tgt", "tp1_hit", "legs", "why", "chart_plan", "notional", "capped", "ma50", "ev_t", "t_sig")} | {
        "i": len(st["trades"]) + 1, "t_in": p["t_fill"], "t_out": int(t), "exit": rnd(avg), "qty": p["qty0"], "risk": round(risk, 3), "pnl": round(p["pnl"], 3), "r": round(p["pnl"] / risk, 3),
        "fees": round(p["fees"], 3), "reason": why, "hold_h": round((int(t) - p["t_fill"]) / HOUR, 1), "eq_after": round(st["cash"], 3), "chart_out": None, "tries": 0})
    st["pos"].remove(p)
    if st["cash"] < st["cfg"]["halt_below"]:
        st["halted"] = True


def walk(st, p, candles):
    """Moves one open trade over closed 15-minute candles, oldest first. Stop first; in the entry candle only the stop counts."""
    cfg, s = st["cfg"], p["side"]
    for c in candles:
        if c["t"] <= p["proc"] or c["t"] + M15 <= p["t_fill"]:
            continue
        p["proc"] = c["t"]
        if (c["l"] <= p["stop"]) if s > 0 else (c["h"] >= p["stop"]):
            px = min(p["stop"], c["o"]) if s > 0 else max(p["stop"], c["o"])
            if c["t"] < p["t_fill"]:
                px = p["stop"]  # the open of the entry candle was before the entry
            reduce(st, p, max(c["t"], p["t_fill"]), px * (1 - s * cfg["slip"]), p["qty"], "stop")
            return
        if c["t"] >= p["t_fill"]:
            for key, why in (("tp1", "tp1"), ("tgt", "target")):
                if key == "tp1" and p["tp1_hit"]:
                    continue
                if (c["h"] >= p[key]) if s > 0 else (c["l"] <= p[key]):
                    px = max(p[key], c["o"]) if s > 0 else min(p[key], c["o"])
                    if key == "tp1":
                        p["tp1_hit"] = True
                    reduce(st, p, c["t"], px, p["qty0"] * cfg["tp1_frac"] if key == "tp1" else p["qty"], why)
                    if p not in st["pos"]:
                        return
        if c["t"] + M15 >= p["deadline"]:
            reduce(st, p, c["t"] + M15, c["c"] * (1 - s * cfg["slip"]), p["qty"], "time")
            return


# ---------------------------------------------------------------- entries
def pf(p):
    return f"{p:,.0f}" if p >= 1000 else f"{p:,.2f}" if p >= 1 else f"{p:.{min(10, 3 - math.floor(math.log10(p)))}f}" if p > 0 else "0"


def iso(x):
    return "\u2066" + str(x) + "\u2069"


def why_text(c, g, trend):
    up = g["side"] > 0
    L = [(f"ביטקוין במגמת עלייה: {iso(5)} סגירות רצופות לפחות מעל ממוצע {iso(89)} בגרף {iso(4)} שעות. לכן מותר רק לונג." if up else
          f"ביטקוין במגמת ירידה לפי ממוצע {iso(89)} בגרף {iso(4)} שעות. לכן מותר רק שורט."),
         f"{c} נסחר {iso(round(g['L'] / 6))} ימים בטווח בין {iso('$' + pf(g['lo']))} ל-{iso('$' + pf(g['hi']))}.",
         f"נר {'SOS נסגר מעל תקרת' if up else 'SOW נסגר מתחת לתחתית'} הטווח, בנפח פי {iso(format(g['vr'], '.1f'))} מהממוצע לאותה שעה ביממה."]
    if g["spring"]:
        L.append("הייתה שבירת שווא מתחת לטווח (Spring) לפני הפריצה." if up else "הייתה פריצת שווא מעל הטווח (UTAD) לפני השבירה.")
    else:
        L.append("לא היה Spring לפני הפריצה. זה נרשם, אבל לא מונע כניסה." if up else "לא הייתה פריצת שווא מעל הטווח (UTAD) לפני השבירה. זה נרשם, אבל לא מונע כניסה.")
    if up and trend.get("ma50") and trend["c"] < trend["ma50"]:
        L.append(f"לתשומת לב: ביטקוין נמצא מתחת לממוצע {iso(50)} הימים שלו. בעבר, במצב כזה פריצות למעלה הפסידו בממוצע.")
    return L


def try_enter(st, c, g, price, trend, bar, now_ms):
    """Applies the account's rules to one breakout; every breakout is logged with what was done about it."""
    cfg, s = st["cfg"], g["side"]
    e = price * (1 + s * cfg["slip"])
    room = cfg["lev_cap"] * st["cash"] - sum(p["qty"] * p["entry"] for p in st["pos"])
    act = None
    if s != trend["dir"]:
        act = "against"
    elif st["halted"]:
        act = "halted"
    elif now_ms - (bar + H4) > cfg["late_h"] * HOUR:
        act = "late"
    elif any(p["c"] == c for p in st["pos"]):
        act = "same"
    elif len(st["pos"]) >= cfg["slots"]:
        act = "full"
    elif not (g["stop"] < e < g["far"] if s > 0 else g["far"] < e < g["stop"]):
        act = "levels"
    elif room < 1:
        act = "room"
    if act is None:
        dist = abs(e - g["stop"])
        qty = cfg["risk_usd"] / dist
        capped = qty * e > room
        if capped:
            qty = room / e
        st["n"] += 1
        st["pos"].append({"i": st["n"], "c": c, "side": s, "ev": "sos" if s > 0 else "sow", "entry": rnd(e), "stop": rnd(g["stop"]), "tp1": rnd(e + s * cfg["tp1_r"] * dist),
                          "tgt": rnd(e + s * cfg["tp2_r"] * dist), "qty": qty, "qty0": qty, "tp1_hit": False, "legs": [], "pnl": 0.0, "fees": 0.0, "notional": round(qty * e, 2),
                          "capped": capped, "rng": [rnd(g["lo"]), rnd(g["hi"])], "L": g["L"], "vr": round(g["vr"], 2), "spring": g["spring"], "ev_t": bar, "t_sig": bar,
                          "t_fill": now_ms, "proc": now_ms // M15 * M15 - 1, "deadline": now_ms + cfg["max_hold_d"] * DAY, "px": rnd(price), "why": why_text(c, g, trend),
                          "ma50": bool(trend.get("ma50") and trend["c"] > trend["ma50"]), "chart_plan": None, "ctry": 0})
        act = "entered"
        PB.event(st, now_ms, "fill", c=c, side=s, p=rnd(e))
    st["signals"] = ([{"t": bar + H4, "c": c, "side": s, "p": rnd(price), "act": act}] + st["signals"])[:40]


def scan(st, now_ms, get):
    """Once per closed 4-hour candle: Bitcoin's direction, then all the coins. Coins whose prices failed are tried again for 2 hours."""
    bar = now_ms // H4 * H4 - H4
    old = st["scan"] or {}
    todo = COINS if old.get("bar") != bar else [c for c in COINS if c in st["pending"]]
    if not todo or (old.get("bar") == bar and now_ms - (bar + H4) > st["cfg"]["late_h"] * HOUR):
        return False

    def one(c):
        try:
            k = get(c, "4h", bar - (NEED - 1) * H4, now_ms)
            k, live = [x for x in k if x["t"] <= bar], [x for x in k if x["t"] > bar]
            return c, k if k and k[-1]["t"] == bar else None, live[-1]["c"] if live else None
        except Exception as e:  # noqa: BLE001  one coin never stops the others
            print(f"paper sos {c}: {e}", file=sys.stderr)
            return c, None, None
    if old.get("bar") == bar:
        trend = old["btc"]
    else:
        _, kb, _p = one("BTC")
        if not kb or len(kb) < 100:
            print("paper sos: no Bitcoin candles, the scan waits for the next run", file=sys.stderr)
            return False
        trend = btc_trend(kb)
        try:
            d = [x["c"] for x in get("BTC", "1d", now_ms - 60 * DAY, now_ms) if x["t"] + DAY <= now_ms][-50:]
            trend["ma50"] = sum(d) / 50 if len(d) == 50 else None
        except Exception:  # noqa: BLE001  information only
            trend["ma50"] = None
    with cf.ThreadPoolExecutor(6) as ex:
        got = list(ex.map(one, todo))
    rows = {r["c"]: r for r in old.get("rows", [])} if old.get("bar") == bar else {}
    pend = []
    for c, k, live in got:  # in the order of COINS = the larger coin first
        if not k:
            pend.append(c)
            continue
        r, g = range_now(k), signal_of(k, len(k) - 1)
        rows[c] = {"c": c, "p": rnd(k[-1]["c"])} | ({"days": r[0], "lo": rnd(r[1]), "hi": rnd(r[2])} if r else {}) | ({"brk": g["side"]} if g else {})
        if g:
            try_enter(st, c, g, live or k[-1]["c"], trend, bar, now_ms)
    st["pending"] = pend
    st["scan"] = {"bar": bar, "t": now_ms, "btc": trend, "rows": [rows[c] for c in COINS if c in rows], "miss": pend}
    return True


# ---------------------------------------------------------------- statistics, charts, one step
def verdict(T):
    """After 30 closed trades: is the account doing what the study promised? (90% interval of the average result)"""
    n = len(T)
    if n < 30:
        return None
    r = [t["r"] for t in T]
    m = sum(r) / n
    se = math.sqrt(sum((x - m) ** 2 for x in r) / (n - 1) / n)
    want = sum(PAST["long" if t["side"] > 0 else "short"] for t in T) / n
    lo, hi = m - 1.645 * se, m + 1.645 * se
    return {"n": n, "avg": round(m, 3), "want": round(want, 3), "lo": round(lo, 3), "hi": round(hi, 3), "k": "weak" if hi < max(want, 0) else "good" if lo > 0 else "unknown"}


def stats(st):
    eq = equity(st)
    s = PB.stats({**st, "pos": None, "cash": eq})
    s["realized"] = round(st["cash"] - st["start_equity"], 3)
    s["verdict"] = verdict(st["trades"])
    return s


def make_chart(st, kind, ob, now_ms, get):
    """Entry chart ("plan") or closing chart ("out") from real 4-hour candles."""
    import paper_chart
    e, s, R = ob["entry"], ob["side"], abs(ob["entry"] - ob["stop"])
    info = {"side": s, "entry": e, "stop": ob["stop"], "rng": ob["rng"], "range_n": ob["L"], "det_ms": H4, "t_sig": ob["ev_t"], "ev_t": ob["ev_t"], "ev_label": "SOS" if s > 0 else "SOW",
            "sym": ob["c"] + "/USDT", "src": "Hyperliquid" if ob["c"] in HL else "Binance", "tp1": None, "tgt": ob["tp1"], "r2": 3.0, "lab_tgt": "מימוש ראשון", "title": f"{ob['c']}: עסקה #{ob['i']}",
            "leg_names": {"tp1": "50%", "target": "50%", "time": "אחרי 30 ימים", "stop": "סטופ"}}
    if kind == "plan":
        info["t_fill"], end = ob["t_fill"], now_ms
    else:
        end = ob["t_out"] + 4 * H4
        last = ob["legs"][-1]["px"]
        far = s * (last - e) / R
        if ob["tp1_hit"] and far > 3.2:  # the second half ended beyond the first target
            info.update(tp1=ob["tp1"], r1=3.0, lab_tp1="מימוש ראשון", tgt=last, r2=far, lab_tgt="מימוש שני" if ob["reason"] == "target" else "סגירה אחרי 30 ימים")
        info.update(t_fill=ob["t_in"], t_out=ob["t_out"], legs=ob["legs"], pnl=ob["pnl"], result=f"{'רווח' if ob['pnl'] >= 0 else 'הפסד'} {iso('$' + format(abs(ob['pnl']), '.2f'))}",
                    result2=f"על סיכון של {iso('$' + format(ob['risk'], '.2f'))}")
    k = get(ob["c"], "4h", ob["ev_t"] - (ob["L"] + 4) * H4, min(end, now_ms))
    svg = paper_chart.render(info, k, H4, "4h")
    os.makedirs(os.path.join(PB.PDIR, "charts"), exist_ok=True)
    name = f"charts/sos-{ob['c']}-{ob['ev_t']}-{kind}.svg"
    with open(os.path.join(PB.PDIR, name), "w", encoding="utf-8") as f:
        f.write(svg)
    return name


def charts(st, now_ms, get):
    for ob, key, tries, kind in [(p, "chart_plan", "ctry", "plan") for p in st["pos"]] + [(t, "chart_out", "tries", "out") for t in st["trades"]]:
        if not ob.get(key) and ob.get(tries, 0) < 3:
            try:
                ob[key] = make_chart(st, kind, ob, now_ms, get)
            except Exception as e:  # noqa: BLE001  a picture never stops the bot
                ob[tries] = ob.get(tries, 0) + 1
                print(f"paper sos chart: {e}", file=sys.stderr)


def step(now_ms, get=None, draw=True):
    """One run (every 15 minutes): follow the open trades, scan after each closed 4-hour candle, write when something changed or hourly."""
    get = get or fetch
    st = PB.load(ACCT)
    try:
        btc = get("BTC", "15m", now_ms - 2 * M15, now_ms)[-1]["c"]
    except Exception as e:  # noqa: BLE001
        print(f"paper sos: prices unavailable ({e})", file=sys.stderr)
        return None
    st = st or new_state(now_ms, btc)
    before = json.dumps([[(p["i"], p["tp1_hit"], p["qty"], p["chart_plan"]) for p in st["pos"]], len(st["trades"]), [t["chart_out"] for t in st["trades"]], len(st["pending"])])
    st["mark"] = {"t": now_ms, "p": btc}
    for p in list(st["pos"]):
        try:
            k = get(p["c"], "15m", p["proc"] // M15 * M15, now_ms)
        except Exception as e:  # noqa: BLE001  the next run catches up from p["proc"]
            print(f"paper sos {p['c']}: {e}", file=sys.stderr)
            continue
        if k:
            p["px"] = rnd(k[-1]["c"])
            walk(st, p, [c for c in k if c["t"] + M15 <= now_ms])
    new = scan(st, now_ms, get)
    if draw:
        charts(st, now_ms, get)
    after = json.dumps([[(p["i"], p["tp1_hit"], p["qty"], p["chart_plan"]) for p in st["pos"]], len(st["trades"]), [t["chart_out"] for t in st["trades"]], len(st["pending"])])
    hour = now_ms // HOUR
    if not new and after == before and st["saved_h"] == hour:
        # nothing to report. The walked candles are not saved either: the next run simply walks them again.
        return st
    st["saved_h"] = hour
    st["curve"].append([now_ms, round(equity(st), 4), btc])
    if len(st["curve"]) > 3000:
        st["curve"] = st["curve"][:1] + st["curve"][1:-800:2] + st["curve"][-800:]
    st["stats"] = stats(st)
    st["updated"] = now_ms
    PB.save(st)
    return st


# ---------------------------------------------------------------- the watchdog's checks and the 10-trade review
PIN = {k: CFG[k] for k in CFG}


def check(st, now_ms, charts_dir=None):
    """Problems (Hebrew) for scripts/paper_watchdog.py: stuck, or the account broke its own rules."""
    P, a = [], "חשבון הפריצות"
    if not st:
        return [f"{a}: אין קובץ מצב (הבוט עוד לא רץ, או שהקובץ נמחק)"]
    for k, v in PIN.items():
        if st["cfg"].get(k) != v:
            P.append(f"{a}: הכלל '{k}' שונה ל-{st['cfg'].get(k)} (היה {v}) בלי אישור")
    age = (now_ms - st["updated"]) / HOUR
    if age > 3:
        P.append(f"{a}: הקובץ לא התעדכן {age:.1f} שעות (נתקע?)")
    sc = st.get("scan")
    if (now_ms - ((sc or {}).get("bar", st["start_ts"] - 2 * H4) + 2 * H4)) > 3 * HOUR:
        P.append(f"{a}: הסריקה של 55 המטבעות לא רצה אחרי הנר האחרון (נתקע?)")
    if len((sc or {}).get("miss", [])) > 10 and now_ms - sc["t"] > 2 * HOUR:
        P.append(f"{a}: חסרים מחירים ל-{len(sc['miss'])} מטבעות")
    if len(st["pos"]) > CFG["slots"]:
        P.append(f"{a}: {len(st['pos'])} עסקאות פתוחות, מותר {CFG['slots']}")
    if len({p["c"] for p in st["pos"]}) < len(st["pos"]):
        P.append(f"{a}: שתי עסקאות פתוחות באותו מטבע")
    for p in st["pos"]:
        if now_ms - p["deadline"] > 2 * HOUR:
            P.append(f"{a}: העסקה ב-{p['c']} עברה את 30 הימים (תקועה)")
    for n, t in enumerate(sorted(st["trades"], key=lambda t: t["i"]), 1):
        P += [f"{a} עסקה #{t['i']} ({t['c']}): {x}" for x in bad_trade(t)]
        if charts_dir and t.get("chart_out") and not os.path.exists(os.path.join(charts_dir, t["chart_out"])):
            P.append(f"{a} עסקה #{t['i']}: קובץ הגרף חסר")
    want = st["start_equity"] + sum(t["pnl"] for t in st["trades"]) + sum(p["pnl"] for p in st["pos"])
    if abs(st["cash"] - want) > 0.05 + 0.002 * len(st["trades"]):
        P.append(f"{a}: היתרה {st['cash']:.2f} לא שווה להון ההתחלתי ועסקאות ({want:.2f})")
    return P


def bad_trade(t):
    s, d, out = t["side"], abs(t["entry"] - t["stop"]) or 1e-12, []
    if s * (t["entry"] - t["stop"]) <= 0:
        out.append("הסטופ בצד הלא נכון")
    if abs(s * (t["tp1"] - t["entry"]) / d - CFG["tp1_r"]) > .01 or abs(s * (t["tgt"] - t["entry"]) / d - CFG["tp2_r"]) > .01:
        out.append("היעדים אינם פי 3 ופי 20 מהסיכון")
    if t["risk"] > CFG["risk_usd"] + .02:
        out.append(f"הסיכון היה ${t['risk']:.2f}, מותר $5")
    if t["ev"] != ("sos" if s > 0 else "sow"):
        out.append("האירוע לא מתאים לכיוון")
    if t["hold_h"] > CFG["max_hold_d"] * 24 + 1:
        out.append("הוחזקה יותר מ-30 ימים")
    return out


def review(st, n):
    """The review of closed trades 10(n-1)+1 .. 10n, in the shape paper.js already shows. Rule-based; it never changes a rule."""
    T = st["trades"][10 * (n - 1):10 * n]
    rows, viol = [], 0
    for t in T:
        bad = bad_trade(t)
        viol += bool(bad)
        if t["reason"] == "target":
            v, w = "הצליחה", "הגיעה גם לפי 3 וגם לפי 20 מהסיכון."
        elif t["reason"] == "time":
            v, w = ("הצליחה" if t["pnl"] > 0 else "נכשלה"), ("חצי מומש בפי 3, והשאר נסגר אחרי 30 ימים." if t["tp1_hit"] else "לא הגיעה לפי 3 ונסגרה אחרי 30 ימים.")
        elif t["tp1_hit"]:
            v, w = "חלקית", "חצי מומש בפי 3, ואחר כך המחיר חזר לסטופ."
        else:
            v, w = "נכשלה", "המחיר הגיע לסטופ לפני פי 3."
        rows.append({"i": t["i"], "side": t["side"], "ev": t["ev"], "pnl": round(t["pnl"], 2), "r": round(t["r"], 2), "reason": t["reason"], "verdict": v, "why": f"{t['c']}: {w}",
                     "plan_ok": not bad, "violations": bad, "notes": []})
    avg = sum(t["r"] for t in T) / len(T)
    tp1 = sum(1 for t in T if t["tp1_hit"])
    L = [f"{viol} מתוך {len(T)} עסקאות חרגו מהכללים. זו תקלה בבוט, לא בשוק." if viol else f"כל {len(T)} העסקאות עמדו בכללים.",
         f"{tp1} מתוך {len(T)} הגיעו לפי 3 מהסיכון. בבדיקה ההיסטורית היו כ-3 מכל 10."]
    for s, nm, past in ((1, "לונג", PAST["long"]), (-1, "שורט", PAST["short"])):
        q = [t["r"] for t in T if t["side"] == s]
        if q:
            L.append(f"{nm}: {len(q)} עסקאות, ממוצע {iso(format(sum(q) / len(q), '+.2f'))} יחידות סיכון. בבדיקה ההיסטורית: {iso(format(past, '+.2f'))}.")
    return {"id": f"{ACCT}-{n}", "acct": ACCT, "name": st["name"], "n": n, "ts": st["updated"], "first": T[0]["i"], "last": T[-1]["i"], "t_from": min(t["t_in"] for t in T), "t_to": T[-1]["t_out"],
            "count": len(T), "wins": sum(1 for t in T if t["pnl"] > 0), "win_rate": sum(1 for t in T if t["pnl"] > 0) / len(T), "pnl": round(sum(t["pnl"] for t in T), 2), "avg_r": round(avg, 2),
            "tp1_rate": tp1 / len(T), "fees": round(sum(t["fees"] for t in T), 2), "plan_violations": viol, "rows": rows, "lessons": L,
            "recs": [{"text": "לתקן את החריגה מהכללים לפני כל דבר אחר." if viol else "אין שינוי מוצע: 10 עסקאות הן מעט מדי. ממשיכים עד 30 ואז משווים לבדיקה ההיסטורית.", "status": "הצעה"}]}


def add_reviews(st, path=None):
    import paper_review as PR
    path, new = path or PR.RPATH, []
    while len(st["trades"]) >= 10 * (st.get("reviewed", 0) + 1):
        st["reviewed"] = st.get("reviewed", 0) + 1
        new.append(review(st, st["reviewed"]))
    if new:
        doc = {"v": 1, "reviews": []}
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                doc = json.load(f)
        doc["reviews"] = new[::-1] + doc["reviews"]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(doc, f, ensure_ascii=False, indent=1)
        PB.save(st)
    return len(new)
