"""market_py.py — live market reads for the daily / weekly e-mails that the headless site does not give (Moshe, 2026-12-10):
  1. footprint() — the footprint of the LAST CLOSED 1-hour, 4-hour and daily candle, built from Binance 1-second candles,
     exactly like assets/footprint.js (rows, POC, value area, delta, 3:1 diagonal imbalances, stacked imbalances, unfinished
     auctions, delta flip) and read the same way (score → direction, explanation with prices, what to expect).
  2. hourly() — a 1-hour chart reading for the daily summary: trend (EMA 20/50/200), RSI, MACD, the six indicators of
     assets/indcalc.js (votes from tools/backtest_ind.py), key levels (recent swing high / low, last 24 h range).
Binance spot (data-api.binance.vision first; it is reachable from GitHub Actions). Everything is wrapped in try/except by
the caller: if Binance does not answer, the e-mail goes out without these parts and says so.
"""
import concurrent.futures as cf
import json
import math
import os
import sys
import time
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools"))
import backtest_ind as BI  # noqa: E402  (the indicator votes, same formulas as assets/indcalc.js)

HOSTS = ["https://data-api.binance.vision", "https://api.binance.com"]
SYM = "BTCUSDT"
RATIO, STACK = 3, 3


def _get(q):
    err = None
    for h in HOSTS:
        try:
            with urllib.request.urlopen(f"{h}/api/v3/klines?{q}", timeout=25) as r:
                return json.loads(r.read())
        except Exception as e:  # noqa: BLE001
            err = e
    raise RuntimeError(f"Binance: {err}")


def kl(iv, limit=500):
    return [{"t": x[0] / 1000, "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4]), "v": float(x[5]), "tb": float(x[9]), "ct": x[6] / 1000}
            for x in _get(f"symbol={SYM}&interval={iv}&limit={limit}")]


def seconds(frm, to):
    starts = list(range(int(frm), int(to), 1000))

    def one(st):
        for _ in range(3):
            try:
                return _get(f"symbol={SYM}&interval=1s&limit=1000&startTime={st * 1000}&endTime={min(st + 1000, int(to)) * 1000 - 1}")
            except Exception:  # noqa: BLE001
                time.sleep(1)
        return []
    with cf.ThreadPoolExecutor(6) as ex:
        parts = list(ex.map(one, starts))
    return [{"h": float(x[2]), "l": float(x[3]), "v": float(x[5]), "b": float(x[9])} for p in parts for x in p]


def nice(x):
    p = 10 ** math.floor(math.log10(x))
    m = x / p
    return (1 if m < 1.5 else 2 if m < 3 else 5 if m < 7 else 10) * p


def build(k, secs):
    hi, lo = k["h"], k["l"]
    step = nice((hi - lo) / 34 or k["c"] * 0.0005)
    base = math.floor(lo / step) * step
    R = max(1, int((hi - base) // step) + 1)
    buy, sell = [0.0] * R, [0.0] * R
    for x in secs:
        a = max(0, min(R - 1, int((x["l"] - base) // step)))
        z = max(0, min(R - 1, int((x["h"] - base) // step)))
        n = z - a + 1
        for r in range(a, z + 1):
            buy[r] += x["b"] / n
            sell[r] += (x["v"] - x["b"]) / n
    tot = [b + s for b, s in zip(buy, sell)]
    poc = max(range(R), key=lambda i: tot[i])
    al = sum(tot)
    a = z = poc
    ins = tot[poc]
    while ins < al * 0.7 and (a > 0 or z < R - 1):
        dn = tot[a - 1] if a > 0 else -1
        up = tot[z + 1] if z < R - 1 else -1
        if up >= dn:
            z += 1
            ins += tot[z]
        else:
            a -= 1
            ins += tot[a]
    bi = [i > 0 and b > 0 and b >= RATIO * max(sell[i - 1], 1e-12) and (sell[i - 1] > 0 or b > al / R * 0.2) for i, b in enumerate(buy)]
    si = [i < R - 1 and s > 0 and s >= RATIO * max(buy[i + 1], 1e-12) and (buy[i + 1] > 0 or s > al / R * 0.2) for i, s in enumerate(sell)]

    def stacks(arr):
        o, st = [], -1
        for i in range(R + 1):
            if i < R and arr[i]:
                if st < 0:
                    st = i
            elif st >= 0:
                if i - st >= STACK:
                    o.append((st, i - 1))
                st = -1
        return o
    med = sorted(tot)[R // 2] if R else 0

    def uf(i):
        mn, mx = min(buy[i], sell[i]), max(buy[i], sell[i])
        return mx > 0 and mn / mx >= 0.25 and tot[i] >= 0.3 * med
    B, S = sum(buy), sum(sell)
    return {"k": k, "step": step, "base": base, "R": R, "poc": poc, "a": a, "z": z, "bS": stacks(bi), "sS": stacks(si),
            "nb": sum(bi), "ns": sum(si), "B": B, "S": S, "D": B - S, "all": al, "ufHi": uf(R - 1), "ufLo": uf(0)}


def usd(v):
    return f"${v:,.0f}"


def vol(v):
    a = abs(v)
    s = f"{a / 1e3:.1f}K" if a >= 1e3 else f"{a:.0f}" if a >= 100 else f"{a:.1f}"
    return ("−" if v < 0 else "") + s + " BTC"


def read(F, prevD, name):
    """The same reasons and scores as read() in assets/footprint.js, in Hebrew, for the e-mail."""
    k = F["k"]
    rng = (k["h"] - k["l"]) or 1
    cp, up = (k["c"] - k["l"]) / rng, k["c"] >= k["o"]
    dp = F["D"] / F["all"] if F["all"] else 0
    px = lambda i: F["base"] + i * F["step"]  # noqa: E731
    pocP = px(F["poc"]) + F["step"] / 2
    pp = (pocP - k["l"]) / rng
    R, sc = [], 0.0

    def add(s, t):
        nonlocal sc
        sc += s
        R.append(("▲ " if s > 0 else "▼ " if s < 0 else "• ") + t)
    dt = f"נקנה בשוק {vol(F['B'])} ונמכר בשוק {vol(F['S'])}; הדלתא {vol(F['D'])} ({dp * 100:+.1f}% מהנפח)."
    if dp > 0.04:
        add(1 if up else 1.5, f"**הקונים האגרסיביים שלטו {name}.** {dt}" + ("" if up else f" **אבל הנר נסגר אדום** ({usd(k['o'])} → {usd(k['c'])}): מוכר גדול עם פקודות ממתינות ספג את הקניות. אם המחיר מפסיק לרדת מכאן — זו ספיגה בתחתית (סימן חיובי)."))
    elif dp < -0.04:
        add(-1.5 if up else -1, f"**המוכרים האגרסיביים שלטו {name}.** {dt}" + (f" **אבל הנר נסגר ירוק** ({usd(k['o'])} → {usd(k['c'])}): העלייה באה מסגירת שורטים או מקונים פסיביים, לא מקונים אגרסיביים — עלייה כזו נוטה להיות חלשה." if up else ""))
    else:
        add(0, f"**אף צד לא שלט {name}.** {dt} הפרש של פחות מ-4% הוא כמעט תיקו.")
    ct = f"הנר נע בין {usd(k['l'])} ל-{usd(k['h'])}, נפתח ב-{usd(k['o'])} ונסגר ב-{usd(k['c'])} — ב-{round(cp * 100)}% מהטווח (0% = בשפל, 100% = בשיא)."
    if cp > 0.7:
        add(0.75, f"**נסגר קרוב לשיא שלו.** {ct} הקונים החזיקו את המחיר עד הסוף — חוזק.")
    elif cp < 0.3:
        add(-0.75, f"**נסגר קרוב לשפל שלו.** {ct} המוכרים לחצו עד הסוף — חולשה.")
    else:
        add(0, f"**נסגר באמצע הטווח.** {ct} אף צד לא ניצח עד הסוף.")
    pt = f"ה-POC (המחיר עם הכי הרבה מסחר) {usd(pocP)}, ב-{round(pp * 100)}% מגובה הנר."
    if pp < 0.33:
        add(0.5 if up else 0.25, f"**הכסף הגדול נסחר בתחתית הנר.** {pt} " + (f"הקונים הגדולים קנו למטה והמחיר עלה משם — {usd(pocP)} צפוי לשמש תמיכה." if up else "קונים התחילו להיכנס ליד השפל, גם אם הנר נסגר נמוך."))
    elif pp > 0.67:
        add(-0.25 if up else -0.5, f"**הכסף הגדול נסחר בראש הנר.** {pt} " + ("ייתכן שמוכרים גדולים מימשו למעלה." if up else f"מי שקנה שם בהפסד עכשיו — {usd(pocP)} צפוי לשמש התנגדות."))
    else:
        add(0, f"**הכסף הגדול נסחר באמצע הנר.** {pt} אין רמז לכיוון מהמיקום.")
    for a, z in F["bS"]:
        add(1, f"**חוסר איזון קונים מוערם** בין {usd(px(a))} ל-{usd(px(z) + F['step'])} ({z - a + 1} רמות ברצף; בכל אחת הקונים קנו פי 3 ויותר מהמוכרים ברמה שמתחת) — אזור שהופך לרוב לתמיכה.")
    for a, z in F["sS"]:
        add(-1, f"**חוסר איזון מוכרים מוערם** בין {usd(px(a))} ל-{usd(px(z) + F['step'])} ({z - a + 1} רמות ברצף; בכל אחת המוכרים מכרו פי 3 ויותר מהקונים ברמה שמעל) — אזור שהופך לרוב להתנגדות.")
    if not F["bS"] and not F["sS"] and (F["nb"] or F["ns"]):
        add(0, f"חוסרי איזון בודדים: {F['nb']} לקונים ו-{F['ns']} למוכרים — רמז חלש; רק 3 ברצף נחשבים אות.")
    if F["ufHi"]:
        add(0.25, f"**מכירה פומבית לא גמורה בשיא {usd(k['h'])}:** גם קונים וגם מוכרים נסחרו שם — לרוב המחיר חוזר לבדוק את השיא.")
    if F["ufLo"]:
        add(-0.25, f"**מכירה פומבית לא גמורה בשפל {usd(k['l'])}:** הקרב בשפל לא הוכרע — לרוב המחיר חוזר לבדוק אותו.")
    if prevD is not None:
        if F["D"] > 0 > prevD:
            add(0.5, f"**הדלתא התהפכה לטובת הקונים** (בנר הקודם {vol(prevD)}).")
        elif F["D"] < 0 < prevD:
            add(-0.5, f"**הדלתא התהפכה לטובת המוכרים** (בנר הקודם {vol(prevD)}).")
    d = 2 if sc >= 1.5 else 1 if sc >= 0.5 else -2 if sc <= -1.5 else -1 if sc <= -0.5 else 0
    nm = {2: "שורי", 1: "נוטה לשורי", 0: "ניטרלי", -1: "נוטה לדובי", -2: "דובי"}[d]
    vah, val = px(F["z"]) + F["step"], px(F["a"])
    nxt = (f"המשך עלייה סביר כל עוד המחיר מעל ה-POC {usd(pocP)}; ירידה מתחת ל-VAL {usd(val)} מבטלת." if d > 0 else
           f"המשך ירידה סביר כל עוד המחיר מתחת ל-POC {usd(pocP)}; חזרה מעל VAH {usd(vah)} מבטלת." if d < 0 else
           f"אין יתרון; לשים עין על קצוות אזור הערך {usd(val)}–{usd(vah)} — שבירה עם דלתא באותו כיוון תקבע.")
    return {"dir": d, "name": nm, "score": sc, "R": R, "next": nxt, "poc": pocP, "vah": vah, "val": val}


def footprint():
    """Last closed 1H, 4H and 1D candles: footprint + reading. Returns {tf: dict}."""
    out = {}
    for iv, sec, name, label in (("1h", 3600, "בנר השעתי", "הנר השעתי"), ("4h", 14400, "בנר 4 השעות", "נר 4 השעות"), ("1d", 86400, "בנר היומי", "הנר היומי")):
        try:
            ks = kl(iv, 4)
            now = time.time()
            closed = [k for k in ks if k["ct"] < now]
            k, prev = closed[-1], closed[-2]
            secs = seconds(k["t"], k["t"] + sec)
            if len(secs) < sec * 0.5:
                raise RuntimeError(f"only {len(secs)} 1s candles")
            F = build(k, secs)
            r = read(F, 2 * prev["tb"] - prev["v"], name)
            r["k"] = k
            r["label"] = label
            out[iv] = r
        except Exception as e:  # noqa: BLE001
            print(f"footprint {iv}: {e}", file=sys.stderr)
    return out


def hourly():
    """A 1-hour chart reading for the daily summary."""
    B = kl("1h", 500)[:-1]
    V, ev = BI.votes(B)
    c = [b["c"] for b in B]
    i = len(B) - 1
    e20, e50, e200 = BI.ema(c, 20), BI.ema(c, 50), BI.ema(c, 200)
    ab = sum(c[i] > x[i] for x in (e20, e50, e200))
    ma = 2 if ab == 3 else -2 if ab == 0 else 1 if ab == 2 else -1
    g = l_ = 0.0
    for j in range(1, len(c)):  # RSI 14 (Wilder)
        ch = c[j] - c[j - 1]
        u, d = max(ch, 0), max(-ch, 0)
        if j <= 14:
            g += u / 14
            l_ += d / 14
        else:
            g = (g * 13 + u) / 14
            l_ = (l_ * 13 + d) / 14
    rsi = 100 - 100 / (1 + g / l_) if l_ else 100
    rs = 1 if rsi >= 55 else -1 if rsi <= 45 else 0
    m12, m26 = BI.ema(c, 12), BI.ema(c, 26)
    mac = [a - b for a, b in zip(m12, m26)]
    sg = BI.ema([x if math.isfinite(x) else 0 for x in mac], 9)
    hi_, hp = mac[i] - sg[i], mac[i - 1] - sg[i - 1]
    md = 2 if hi_ > 0 and hi_ >= hp else 1 if hi_ > 0 else -1 if hi_ < 0 and hi_ > hp else -2
    votes = {"ma": (ma, 2), "rsi": (rs, 1), "macd": (md, 1.5)}
    for k in ("obv", "adx", "sqz", "st", "ms"):
        votes[k] = (V[k][i], 0.5)
    W = sum(w * 2 for _, w in votes.values())
    sc = sum(s * w for s, w in votes.values()) / W
    nz = [(s, w) for s, w in votes.values() if s]
    sign = 1 if sc > 0.05 else -1 if sc < -0.05 else 0
    agree = sum(w for s, w in nz if (s > 0) == (sign > 0)) / (sum(w for _, w in nz) or 1) if sign else 0
    bias = 2 if sc >= 0.4 else 1 if sc >= 0.15 else -2 if sc <= -0.4 else -1 if sc <= -0.15 else 0
    conf = 2 if abs(sc) >= 0.35 and agree >= 0.75 else 1 if abs(sc) >= 0.15 and agree >= 0.6 else 0
    last24 = B[-24:]
    lo24, hi24 = min(b["l"] for b in last24), max(b["h"] for b in last24)
    sw = [x for x in ev["choch"] + ev["bos"]]
    lastev = max(sw, key=lambda x: x[0]) if sw else None
    return {"p": c[i], "bias": bias, "conf": conf, "score": sc, "rsi": rsi, "ma": ab, "e20": e20[i], "e50": e50[i], "e200": e200[i],
            "votes": {k: v[0] for k, v in votes.items()}, "lo24": lo24, "hi24": hi24,
            "ev": (("CHoCH" if lastev in ev["choch"] else "BOS"), lastev[1], i - lastev[0]) if lastev else None}


def gate_futures():
    """Futures data from Gate.io in Binance's field names (Binance fapi answers HTTP 451 to GitHub's runners; Bybit and OKX
    refuse them too). Written by alerts_run.py to data/alerts/futures.json, which snapshot.js uses when Binance futures does
    not answer (Gate.io sends no CORS headers for the browser). Moshe 2026-12-10."""
    def g(path):
        with urllib.request.urlopen("https://api.gateio.ws/api/v4/futures/usdt/" + path, timeout=20) as r:
            return json.loads(r.read())
    c = g("contracts/BTC_USDT")
    hist = g("funding_rate?contract=BTC_USDT&limit=100")
    s1 = g("contract_stats?contract=BTC_USDT&interval=1h&limit=30")
    s4 = g("contract_stats?contract=BTC_USDT&interval=4h&limit=60")
    oiv = lambda x: x.get("open_interest_usd") or x["open_interest"] * x.get("mark_price", 0) * float(c.get("quanto_multiplier", 0.0001))  # noqa: E731
    return {"src": "Gate.io", "at": int(time.time() * 1000),
            "prem": {"lastFundingRate": c.get("funding_rate_indicative") or c.get("funding_rate")},
            "fund": [{"fundingRate": x["r"], "fundingTime": int(x["t"]) * 1000} for x in sorted(hist, key=lambda x: x["t"])],
            "oi1": [{"timestamp": x["time"] * 1000, "sumOpenInterestValue": oiv(x)} for x in s1],
            "oi4": [{"timestamp": x["time"] * 1000, "sumOpenInterestValue": oiv(x)} for x in s4],
            "lsr": [{"timestamp": x["time"] * 1000, "longShortRatio": x["lsr_account"], "longAccount": x["lsr_account"] / (1 + x["lsr_account"])} for x in s1[-24:]],
            "taker": [{"timestamp": x["time"] * 1000, "buySellRatio": x["lsr_taker"]} for x in s1[-24:]]}


def deribit_options(cur="BTC"):
    """Deribit options summary for the e-mail (same maths as assets/options.js): per expiry open interest in dollars, calls vs
    puts, put/call, Max Pain, and the two biggest put / call strikes within 35% of price; plus DVOL. Deribit's public API
    answers GitHub's runners (probe-futures.yml, 2026-12-10). Moshe 2026-12-10."""
    import re
    def g(path):
        with urllib.request.urlopen("https://www.deribit.com/api/v2/public/" + path, timeout=25) as r:
            return json.loads(r.read())["result"]
    book = g(f"get_book_summary_by_currency?currency={cur}&kind=option")
    price = g(f"get_index_price?index_name={cur.lower()}_usd")["index_price"]
    MON = {m: i + 1 for i, m in enumerate(["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"])}
    by = {}
    import datetime as dt
    for o in book:
        m = re.match(r"^[A-Z]+-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])$", o["instrument_name"])
        if not m or not (o.get("open_interest") or 0) > 0:
            continue
        t = int(dt.datetime(2000 + int(m.group(3)), MON[m.group(2)], int(m.group(1)), 8, tzinfo=dt.timezone.utc).timestamp() * 1000)
        by.setdefault(t, []).append((float(m.group(4).replace("d", ".")), m.group(5), o["open_interest"]))
    now = time.time() * 1000
    exps = []
    for t in sorted(k for k in by if k > now - 3600e3):
        rows = by[t]
        c = sum(r[2] for r in rows if r[1] == "C"); p = sum(r[2] for r in rows if r[1] == "P")
        ks = sorted({r[0] for r in rows})
        pain = [sum(r[2] * (max(0, K - r[0]) if r[1] == "C" else max(0, r[0] - K)) for r in rows) for K in ks]
        mp = ks[pain.index(min(pain))]
        agg = {}
        for k, cp, oi in rows:
            if price * 0.65 <= k <= price * 1.35:
                a = agg.setdefault(k, [0, 0]); a[0 if cp == "C" else 1] += oi
        calls = sorted(((k, v[0] * price) for k, v in agg.items() if k >= price and v[0] > 0), key=lambda x: -x[1])[:2]
        puts = sorted(((k, v[1] * price) for k, v in agg.items() if k <= price and v[1] > 0), key=lambda x: -x[1])[:2]
        exps.append({"t": t, "usd": (c + p) * price, "pc": p / c if c else 0, "mp": mp, "calls": calls, "puts": puts})
    try:
        d = g(f"get_volatility_index_data?currency={cur}&resolution=3600&start_timestamp={int(now - 30 * 864e5)}&end_timestamp={int(now)}")["data"]
        dv = [x[4] for x in d]
        dvol = {"now": dv[-1], "avg": sum(dv) / len(dv), "min": min(dv), "max": max(dv)} if dv else None
    except Exception:  # noqa: BLE001
        dvol = None
    total = sum(e["usd"] for e in exps)
    big = max(exps, key=lambda e: e["usd"]) if exps else None
    return {"src": "Deribit", "cur": cur, "at": int(now), "price": price, "total": total, "next": exps[0] if exps else None, "big": big, "dvol": dvol}


def funding_py(coin="BTC"):
    """Funding now on the exchanges that answer GitHub's runners — Gate.io, Deribit, Hyperliquid (Binance, Bybit and OKX
    refuse them) — each normalised to an 8-hour rate, with open interest and the OI-weighted average. The site's
    liq.html#funding shows all six exchanges plus Binance top traders. Moshe 2026-12-10."""
    def j(u, body=None):
        req = urllib.request.Request(u, data=json.dumps(body).encode() if body else None, headers={"Content-Type": "application/json"} if body else {})
        with urllib.request.urlopen(req, timeout=20) as r:
            return json.loads(r.read())
    rows = []
    try:
        c = j(f"https://api.gateio.ws/api/v4/futures/usdt/contracts/{coin}_USDT")
        st = j(f"https://api.gateio.ws/api/v4/futures/usdt/contract_stats?contract={coin}_USDT&interval=1h&limit=1")
        iv = (c.get("funding_interval") or 28800) / 3600
        rows.append({"ex": "Gate.io", "r8": float(c.get("funding_rate_indicative") or c["funding_rate"]) * 8 / iv * 100, "oi": float(st[0]["open_interest_usd"]) if st else 0})
    except Exception as e:  # noqa: BLE001
        print(f"funding gate: {e}", file=sys.stderr)
    if coin in ("BTC", "ETH"):
        try:
            t = j(f"https://www.deribit.com/api/v2/public/ticker?instrument_name={coin}-PERPETUAL")["result"]
            rows.append({"ex": "Deribit", "r8": t["funding_8h"] * 100, "oi": float(t["open_interest"])})
        except Exception as e:  # noqa: BLE001
            print(f"funding deribit: {e}", file=sys.stderr)
    try:
        m = j("https://api.hyperliquid.xyz/info", {"type": "metaAndAssetCtxs"})
        i = next(k for k, u in enumerate(m[0]["universe"]) if u["name"] == coin)
        x = m[1][i]
        rows.append({"ex": "Hyperliquid", "r8": float(x["funding"]) * 8 * 100, "oi": float(x["openInterest"]) * float(x["markPx"])})
    except Exception as e:  # noqa: BLE001
        print(f"funding hyperliquid: {e}", file=sys.stderr)
    w = sum(r["oi"] for r in rows)
    avg = sum(r["r8"] * r["oi"] for r in rows) / w if w else (sum(r["r8"] for r in rows) / len(rows) if rows else None)
    return {"rows": rows, "avg": avg, "oi": w, "at": int(time.time() * 1000)}


def polymarket_py():
    """Polymarket odds for the e-mail (read-only, public Gamma API): the next Fed decision and the other central banks
    deciding within 10 days (likeliest outcome), and Bitcoin's monthly price ladder (levels with ≥50%). Same logic as
    assets/odds.js. Moshe 2026-12-10."""
    import re
    def ev(tag):
        with urllib.request.urlopen("https://gamma-api.polymarket.com/events?closed=false&limit=25&order=volume24hr&ascending=false&tag_slug=" + tag, timeout=20) as r:
            return json.loads(r.read())
    def pr(m):
        try:
            b, a = float(m.get("bestBid")), float(m.get("bestAsk"))
            if a > 0 and a - b < 0.2:
                return (a + b) / 2
        except Exception:  # noqa: BLE001
            pass
        try:
            return float(json.loads(m["outcomePrices"])[0])
        except Exception:  # noqa: BLE001
            return None
    import datetime as dt
    now = dt.datetime.now(dt.timezone.utc)
    end = lambda e: dt.datetime.fromisoformat(e["endDate"].replace("Z", "+00:00"))  # noqa: E731
    out = {"banks": [], "btc": None, "at": int(time.time() * 1000)}
    seen = set()
    for tag in ("economic-policy", "fed", "economy"):
        for e in ev(tag):
            if e["id"] in seen or end(e) < now:
                continue
            seen.add(e["id"])
            t = e["title"]
            bank = "הפד (FOMC)" if re.match(r"^Fed Decision in \w+\?$", t, re.I) else "בנק יפן (BOJ)" if re.match(r"^Bank of Japan Decision", t, re.I) else "בנק אנגליה (BoE)" if re.match(r"^Bank of England decision", t, re.I) else "הבנק המרכזי האירופי (ECB)" if re.match(r"^ECB Interest Rates", t, re.I) else None
            if not bank:
                continue
            ms = [(m.get("groupItemTitle") or m["question"], pr(m)) for m in e.get("markets", []) if m.get("active") and not m.get("closed")]
            ms = [x for x in ms if x[1] is not None]
            if not ms:
                continue
            g, p = max(ms, key=lambda x: x[1])
            out["banks"].append({"bank": bank, "end": int(end(e).timestamp() * 1000), "top": g, "p": p, "slug": e["slug"]})
    out["banks"].sort(key=lambda b: b["end"])
    fed = [b for b in out["banks"] if b["bank"].startswith("הפד")][:1]
    out["banks"] = fed + [b for b in out["banks"] if not b["bank"].startswith("הפד") and b["end"] - now.timestamp() * 1000 < 10 * 864e5]
    for e in ev("bitcoin"):
        if re.match(r"^What price will Bitcoin hit in (January|February|March|April|May|June|July|August|September|October|November|December)\?$", e["title"]) and end(e) > now:
            lad = []
            for m in e.get("markets", []):
                mm = re.match(r"^([↑↓])\s*\$?([\d,]+)$", m.get("groupItemTitle") or "")
                if mm and m.get("active") and not m.get("closed") and pr(m) is not None:
                    lad.append((mm.group(1) == "↑", float(mm.group(2).replace(",", "")), pr(m)))
            up = sorted([x for x in lad if x[0]], key=lambda x: x[1]); dn = sorted([x for x in lad if not x[0]], key=lambda x: -x[1])
            out["btc"] = {"title": e["title"], "slug": e["slug"], "up50": max([x[1] for x in up if x[2] >= 0.5], default=None), "dn50": min([x[1] for x in dn if x[2] >= 0.5], default=None),
                          "u1": up[0][1:] if up else None, "d1": dn[0][1:] if dn else None}
            break
    return out


if __name__ == "__main__":
    print(json.dumps({"gate": {k: (v[-2:] if isinstance(v, list) else v) for k, v in gate_futures().items()}, "hourly": hourly(), "fp": {k: {kk: vv for kk, vv in v.items() if kk != "R"} for k, v in footprint().items()}}, ensure_ascii=False, indent=1, default=str))
