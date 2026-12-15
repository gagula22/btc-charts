"""paper_bot.py — the paper-trading ("demo") bot of the site (Moshe, 2026-12-15).

It trades ONLY on paper: it never touches an exchange, holds no keys and moves no money. It takes the GO signals of the
conclusion engine (scripts/analyst.py, the 4-hour verdict with its entry / stop / target plan) and plays them as a futures
account that starts with 100$ and risks 2% of the balance on every trade, so the site can show honestly whether the engine
has an edge AFTER fees and slippage (the page: paper.html; the verdict of each call is also scored in alerts/accuracy.html).

Runs from scripts/alerts_run.py on every hourly run of the "Alerts" workflow; state in data/paper/btc.json:
  * a GO signal opens a LIMIT order at the plan's entry (valid 24 hours; cancelled if the signal disappears). If the price is
    already beyond the entry level (long: at or below it) it is a market entry at the current price plus slippage;
  * the order fills when a 15-minute candle trades through the entry (at the open if it gaps past it);
  * the stop and the target come from the plan; every 15-minute candle since the last run is walked in order; a candle that
    touches BOTH the stop and the target counts as a stop (the conservative choice), and in the candle of the fill only the stop
    is considered; stops execute at the stop (or the open after a gap) minus slippage, the target as a limit order;
  * after 10 days without a result the position closes at that candle's close;
  * size = 2% of the balance / distance to the stop, capped at 3x leverage (then the risk is smaller than 2%, marked "capped");
  * fees 0.05% per side, slippage 0.03% on market-type fills (stop, time exit, market entry); funding payments are ignored;
  * one order or position at a time; 12 hours cool-down after a close or an expired order.
Three accounts, each with its own 100$ and its own page tab (ACCTS below): "btc" = the 4-hour swing (the engine's GO plan),
"btc-m30" and "btc-m15" = day trading on the 30-minute / 15-minute Wyckoff events (scripts/intraday_wy.py), taken only in the
direction of the 4-hour/daily picture. The day accounts run from the 15-minute data loop (scripts/paper_intraday.py), keep their
pending order until it expires (the event leaves the 6-candle window long before the retest), take each event once, and write
their file only when something happened or once an hour (so the repo does not grow with a commit per quarter hour).
Not investment advice. All numbers are simulated.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDIR = os.path.join(ROOT, "data", "paper")
SITE = "https://gagula22.github.io/btc-charts/"
M15 = 15 * 60 * 1000
HOUR = 3600000
CFG = {"start": 100.0, "risk": 0.02, "lev_cap": 3.0, "fee": 0.0005, "slip": 0.0003, "ttl_h": 24, "max_hold_d": 10,
       "cool_h": 12, "tp1_frac": 0.5, "min_stop": 0.003, "min_rr": 1.0, "halt_below": 10.0}
ACCTS = {
    "btc": {"name": "סווינג 4 שעות", "en": "4H swing", "tf": "h4", "cfg": {"thin": True}},
    "btc-m30": {"name": "יומי 30 דקות", "en": "Day 30m", "tf": "m30", "cfg": {"ttl_h": 6, "max_hold_d": 1.0, "cool_h": 1, "min_stop": 0.002, "min_rr": 1.5, "lev_cap": 10.0, "sticky": True, "thin": True}},
    "btc-m15": {"name": "יומי 15 דקות", "en": "Day 15m", "tf": "m15", "cfg": {"ttl_h": 3, "max_hold_d": 0.5, "cool_h": 0.5, "min_stop": 0.0015, "min_rr": 1.5, "lev_cap": 10.0, "sticky": True, "thin": True}},
}
EVN = {"spring": "Spring", "sos": "SOS", "lps": "LPS", "ut": "UT", "sow": "SOW", "lpsy": "LPSY"}


# ---------------------------------------------------------------- storage
def path(acct):
    return os.path.join(PDIR, acct.lower() + ".json")


def load(acct="btc"):
    try:
        with open(path(acct), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def save(st):
    os.makedirs(PDIR, exist_ok=True)
    tmp = path(st["acct"]) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path(st["acct"]))


# ---------------------------------------------------------------- prices (Binance spot, 15-minute candles)
def fetch_candles(since_ms, now_ms):
    """Closed 15-minute BTCUSDT candles opened at or after since_ms, and the latest price (of the open candle)."""
    import market_py
    out, last, start = [], None, int(since_ms)
    for _ in range(6):
        rows = market_py._get(f"symbol=BTCUSDT&interval=15m&startTime={start}&limit=1000")
        if not rows:
            break
        for x in rows:
            c = {"t": int(x[0]), "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4])}
            last = c["c"]
            if int(x[6]) < now_ms:
                out.append(c)
        if len(rows) < 1000:
            break
        start = int(rows[-1][0]) + M15
    return out, last


# ---------------------------------------------------------------- state
def new_state(acct, now_ms, price):
    cfg = {**CFG, **ACCTS[acct]["cfg"]}
    st = {"v": 2, "coin": "BTC", "acct": acct, "tf": ACCTS[acct]["tf"], "name": ACCTS[acct]["name"], "cfg": cfg, "used_ev": None, "saved_h": 0, "start_ts": now_ms, "start_equity": CFG["start"], "cash": CFG["start"],
          "price0": price, "proc": (now_ms // M15) * M15 - M15, "order": None, "pos": None, "trades": [], "skipped": 0,
          "canceled": 0, "cool_until": 0, "curve": [[now_ms, CFG["start"], price]], "mark": {"t": now_ms, "p": price},
          "updated": now_ms, "signal": None, "log": [], "halted": False, "last_skip": None}
    event(st, now_ms, "start", p=price)
    return st


def event(st, t, k, **kw):
    st["log"].append({"t": int(t), "k": k, **kw})
    del st["log"][:-80]


def total_equity(st, price):
    eq = st["cash"]
    p = st["pos"]
    if p and price:
        eq += p["side"] * (price - p["entry"]) * p["qty"] - p["qty"] * p["entry"] * st["cfg"]["fee"]
    return eq


# ---------------------------------------------------------------- the candle walk
def make_pos(o, fill, t_fill, eq0, cfg):
    """The open position built from an order (a limit fill or a market entry)."""
    return {"side": o["side"], "qty": o["qty"], "qty0": o["qty"], "entry": fill, "stop": o["stop"], "stop0": o["stop"], "tgt": o["tgt"], "tp1": o.get("tp1"),
            "tp1_hit": False, "legs": [], "pnl": 0.0, "fees": 0.0, "t_sig": o["t"], "t_fill": t_fill, "ev": o.get("ev"), "phase": o.get("phase"), "rng": o.get("rng"),
            "ev_t": o.get("ev_t"), "chart": o.get("chart"), "dirs": o.get("dirs"), "why": o.get("why"), "eq0": eq0, "capped": o.get("capped"), "deadline": t_fill + cfg["max_hold_d"] * 86400000}


def reduce(st, t, px, qty, reason):
    """Closes `qty` of the open position at px (one leg); the trade is finalized when nothing is left."""
    cfg, p = st["cfg"], st["pos"]
    qty = min(qty, p["qty"])
    fee = qty * p["entry"] * cfg["fee"] + qty * px * cfg["fee"]
    pnl = p["side"] * (px - p["entry"]) * qty - fee
    st["cash"] += pnl
    p["pnl"] += pnl
    p["fees"] += fee
    p["qty"] -= qty
    p["legs"].append({"t": int(t), "px": round(px, 2), "q": round(qty, 6), "why": reason})
    event(st, t, reason, side=p["side"], p=round(px, 2), pnl=round(pnl, 3))
    if p["qty"] <= 1e-12:
        finalize(st, t, reason)


def finalize(st, t, reason):
    cfg, p = st["cfg"], st["pos"]
    q0, s = p["qty0"], p["side"]
    risk = q0 * abs(p["entry"] - p["stop0"])
    avg = sum(g["px"] * g["q"] for g in p["legs"]) / sum(g["q"] for g in p["legs"])
    tr = {"i": len(st["trades"]) + 1, "side": s, "ev": p.get("ev"), "phase": p.get("phase"), "t_sig": p["t_sig"], "t_in": p["t_fill"],
          "t_out": int(t), "entry": round(p["entry"], 2), "stop": round(p["stop0"], 2), "tp1": round(p["tp1"], 2) if p.get("tp1") else None, "tgt": round(p["tgt"], 2),
          "exit": round(avg, 2), "qty": round(q0, 6), "notional": round(q0 * p["entry"], 2), "lev": round(q0 * p["entry"] / max(p["eq0"], 1e-9), 2),
          "capped": bool(p.get("capped")), "risk": round(risk, 3), "pnl": round(p["pnl"], 3), "r": round(p["pnl"] / risk, 3) if risk else 0.0,
          "fees": round(p["fees"], 3), "reason": reason, "tp1_hit": p["tp1_hit"], "legs": p["legs"], "hold_h": round((int(t) - p["t_fill"]) / HOUR, 1),
          "eq_after": round(st["cash"], 3), "rng": p.get("rng"), "ev_t": p.get("ev_t"), "dirs": p.get("dirs"), "why": p.get("why"), "chart_plan": p.get("chart"), "chart_out": None, "tries": 0}
    st["trades"].append(tr)
    st["pos"] = None
    st["cool_until"] = int(t) + cfg["cool_h"] * HOUR
    if st["cash"] < cfg["halt_below"]:
        st["halted"] = True
    event(st, t, "closed", side=s, p=tr["exit"], pnl=tr["pnl"], r=tr["r"], why=reason)


def exit_events(p, c, cfg, fresh):
    """What this candle does to the open position, in order: [(reason, price, qty)]. Stop first (conservative); in the fill candle only the
    stop counts. Target 1 closes tp1_frac of the position and moves the stop to the entry (checked from the NEXT candle); target 2 closes the rest."""
    s, ev = p["side"], []
    stop_hit = c["l"] <= p["stop"] if s > 0 else c["h"] >= p["stop"]
    if stop_hit:
        px = min(p["stop"], c["o"]) * (1 - cfg["slip"]) if s > 0 else max(p["stop"], c["o"]) * (1 + cfg["slip"])
        return [("be" if p["tp1_hit"] else "stop", px, p["qty"])]
    if fresh:
        return ev
    touch = (lambda lv: c["h"] >= lv) if s > 0 else (lambda lv: c["l"] <= lv)
    fillpx = (lambda lv: max(lv, c["o"])) if s > 0 else (lambda lv: min(lv, c["o"]))
    if p.get("tp1") and not p["tp1_hit"] and touch(p["tp1"]):
        ev.append(("tp1", fillpx(p["tp1"]), p["qty0"] * cfg.get("tp1_frac", 0.5)))
    if touch(p["tgt"]):
        ev.append(("target", fillpx(p["tgt"]), p["qty"] - sum(q for r, _, q in ev)))
    return ev


def walk(st, candles):
    cfg = st["cfg"]
    for c in candles:
        if c["t"] <= st["proc"]:
            continue
        st["proc"] = c["t"]
        o, p = st["order"], st["pos"]
        if o and not p:
            if c["t"] < o["t"]:
                continue  # opened before the order existed
            if c["t"] >= o["exp"]:
                st["order"] = None
                st["canceled"] += 1
                st["cool_until"] = c["t"] + cfg["cool_h"] * HOUR
                event(st, c["t"], "expired", side=o["side"], p=o["entry"])
                continue
            hit = c["l"] <= o["entry"] if o["side"] > 0 else c["h"] >= o["entry"]
            if not hit:
                continue
            fill = min(o["entry"], c["o"]) if o["side"] > 0 else max(o["entry"], c["o"])
            st["pos"] = p = make_pos(o, fill, c["t"], st["cash"], cfg)
            st["order"] = None
            event(st, c["t"], "fill", side=p["side"], p=round(fill, 2))
            fresh = True
        elif p:
            if c["t"] + M15 <= p["t_fill"]:
                continue  # the candle ended before the entry
            fresh = c["t"] < p["t_fill"] < c["t"] + M15 or c["t"] == p["t_fill"]
        else:
            continue
        for reason, px, q in exit_events(st["pos"], c, cfg, fresh):
            if reason == "tp1":
                reduce(st, c["t"], px, q, "tp1")
                st["pos"]["tp1_hit"] = True
                st["pos"]["stop"] = st["pos"]["entry"]
            else:
                reduce(st, c["t"], px, q, reason)
            if not st["pos"]:
                break
        p = st["pos"]
        if p and c["t"] + M15 >= p["deadline"]:
            reduce(st, c["t"] + M15, c["c"] * (1 - cfg["slip"] * p["side"]), p["qty"], "time")


# ---------------------------------------------------------------- the signal and the orders
def signal(S):
    """The engine's 4-hour verdict with its plan: {"go": bool, "verdict": "GO|WAIT|NO-GO", "plan": {...}, "ev", "phase"}."""
    if not S or not S.get("tfx"):
        return None
    import analyst
    cy = analyst.cycle_view(S)
    dv = analyst.daily_view(S, cy["regime"])
    hv = analyst.h4_view(S, dv["dir"])
    word = hv["verdict"].split(" ")[0]
    out = {"go": False, "verdict": word, "dir": dv["dir"]}
    if word == "GO" and hv.get("plan"):
        wy = (analyst.T(S, "h4") or {}).get("wy") or {}
        out.update(go=True, plan=hv["plan"], ev=wy.get("ev"), phase=wy.get("phase"), rng=[wy.get("sup"), wy.get("res")] if wy.get("sup") and wy.get("res") else None)
    return out


def maybe_order(st, sig, now_ms, price):
    cfg = st["cfg"]
    o = st["order"]
    if o and ((any(d == -o["side"] for d in sig.get("dirs", [sig.get("dir")]))) if cfg.get("sticky") else (not sig["go"] or sig["plan"]["side"] != o["side"])):
        st["order"] = None
        st["canceled"] += 1
        event(st, now_ms, "withdrawn", side=o["side"], p=o["entry"])
        o = None
    if o or st["pos"] or not sig["go"] or st["halted"] or now_ms < st["cool_until"]:
        return
    if sig.get("ev_t") and st.get("used_ev") == sig["ev_t"]:
        return  # a day-trading event is taken once
    pl = sig["plan"]
    try:
        side, entry, stop, tgt = int(pl["side"]), float(pl["entry"]), float(pl["stop"]), float(pl["tgt"])
    except (TypeError, ValueError, KeyError):
        return
    market = (price <= entry) if side > 0 else (price >= entry)
    e = price * (1 + cfg["slip"] * side) if market else entry
    bad = None
    if side > 0 and not (stop < e < tgt) or side < 0 and not (tgt < e < stop):
        bad = "levels"
    elif abs(e - stop) < cfg["min_stop"] * e:
        bad = "tight"
    elif abs(tgt - e) < cfg["min_rr"] * abs(e - stop):
        bad = "rr"
    if bad:
        key = [side, round(entry), bad]
        if st.get("last_skip") != key:
            st["last_skip"] = key
            st["skipped"] += 1
            event(st, now_ms, "skip", side=side, why=bad, p=round(entry, 2))
        return
    st["last_skip"] = None
    if sig.get("ev_t"):
        st["used_ev"] = sig["ev_t"]
    qty = st["cash"] * cfg["risk"] / abs(e - stop)
    capped = qty * e > st["cash"] * cfg["lev_cap"]
    if capped:
        qty = st["cash"] * cfg["lev_cap"] / e
    tp1 = None
    if cfg.get("tp1_frac"):  # target 1 = halfway to the final target, but never closer than 1R
        dist, risk = abs(tgt - e), abs(e - stop)
        tp1 = e + side * min(max(risk, 0.5 * dist), 0.9 * dist)
    rng = sig.get("rng") or ([sig["sup"], sig["res"]] if sig.get("sup") and sig.get("res") else None)
    base = {"t": now_ms, "side": side, "entry": e, "stop": stop, "tgt": tgt, "tp1": tp1, "qty": qty, "ev": sig.get("ev"), "phase": sig.get("phase"), "capped": capped,
            "rng": rng, "ev_t": sig.get("ev_t"), "chart": None, "dirs": sig.get("dirs")}
    try:
        import paper_review
        base["why"] = paper_review.why(st, sig, side, e, stop, tgt, tp1, rng, capped)
    except Exception:  # noqa: BLE001  the text is a bonus, never a reason to skip a trade
        base["why"] = None
    if market:
        st["pos"] = make_pos(base, e, now_ms, st["cash"], cfg)
        event(st, now_ms, "fill", side=side, p=round(e, 2), market=True)
    else:
        st["order"] = {**base, "exp": now_ms + cfg["ttl_h"] * HOUR}
        event(st, now_ms, "order", side=side, p=round(entry, 2), stop=round(stop, 2), tgt=round(tgt, 2))


# ---------------------------------------------------------------- statistics
def stats(st):
    T = st["trades"]
    n = len(T)
    wins = [t for t in T if t["pnl"] > 0]
    losses = [t for t in T if t["pnl"] <= 0]
    gw, gl = sum(t["pnl"] for t in wins), -sum(t["pnl"] for t in losses)
    streak = cur = 0
    for t in T:
        cur = cur + 1 if t["pnl"] <= 0 else 0
        streak = max(streak, cur)
    peak, dd = 0.0, 0.0
    for _, eq, _p in st["curve"]:
        peak = max(peak, eq)
        if peak:
            dd = max(dd, (peak - eq) / peak)

    def grp(keyf):
        g = {}
        for t in T:
            b = g.setdefault(keyf(t), {"n": 0, "wins": 0, "pnl": 0.0, "r": 0.0})
            b["n"] += 1
            b["wins"] += 1 if t["pnl"] > 0 else 0
            b["pnl"] = round(b["pnl"] + t["pnl"], 3)
            b["r"] = round(b["r"] + t["r"], 3)
        return g

    mark = st["mark"]["p"]
    eq = total_equity(st, mark)
    return {"n": n, "wins": len(wins), "losses": len(losses), "win_rate": len(wins) / n if n else None,
            "avg_win_r": sum(t["r"] for t in wins) / len(wins) if wins else None,
            "avg_loss_r": sum(t["r"] for t in losses) / len(losses) if losses else None,
            "expectancy_r": sum(t["r"] for t in T) / n if n else None,
            "profit_factor": gw / gl if gl > 0 else None, "gross_win": round(gw, 3), "gross_loss": round(gl, 3),
            "realized": round(st["cash"] - st["start_equity"], 3), "equity": round(eq, 3),
            "ret": eq / st["start_equity"] - 1, "max_dd": dd, "max_losing_streak": streak,
            "best": max((t["pnl"] for t in T), default=None), "worst": min((t["pnl"] for t in T), default=None),
            "avg_hold_h": sum(t["hold_h"] for t in T) / n if n else None, "fees": round(sum(t["fees"] for t in T), 3),
            "bh_ret": mark / st["price0"] - 1 if st["price0"] else None,
            "by_side": grp(lambda t: "long" if t["side"] > 0 else "short"),
            "by_ev": grp(lambda t: EVN.get(t.get("ev")) or ("שלב " + t["phase"] if t.get("phase") else "אחר")),
            "by_reason": grp(lambda t: t["reason"]), "capped": sum(1 for t in T if t["capped"])}


# ---------------------------------------------------------------- one hourly step
def step(S, now_ms, acct="btc", fetch=None, sig_fn=None, chart_fn=None):
    """Advance one account: walk the candles since the last run, then (if its signal says GO) place an order. Returns the state.
    sig_fn() gives the signal (default: the engine's 4-hour verdict of the snapshot S); day accounts pass their own."""
    fetch = fetch or fetch_candles
    st = load(acct)
    try:
        since = (st["proc"] + M15) if st else now_ms - 3 * M15
        closed, last = fetch(since, now_ms)
    except Exception as e:  # noqa: BLE001  a failed price request leaves the state untouched; the next run catches up
        print(f"paper bot {acct}: prices unavailable ({e})", file=sys.stderr)
        return None
    price = last or (closed[-1]["c"] if closed else None)
    if not price:
        return None
    if st is None:
        st = new_state(acct, now_ms, price)
    else:
        walk(st, closed)
    key = lambda: json.dumps([st["order"], st["pos"], len(st["trades"]), [t.get("chart_out") for t in st["trades"]], st["canceled"], st["skipped"], st["halted"]], sort_keys=True)  # noqa: E731
    before = key()
    st["mark"] = {"t": now_ms, "p": price}
    sig = None
    try:
        sig = sig_fn() if sig_fn else signal(S)
    except Exception as e:  # noqa: BLE001  the engine must never stop the bot's bookkeeping
        print(f"paper bot {acct}: signal failed ({e})", file=sys.stderr)
    if sig:
        st["signal"] = {"t": now_ms, "verdict": sig["verdict"], "dir": sig.get("dir", 0)}
        maybe_order(st, sig, now_ms, price)
    if chart_fn or CHARTS:
        render_charts(st, now_ms, chart_fn or chart_fetch)
    hour = now_ms // HOUR
    changed = key() != before or st["saved_h"] != hour or len(st["curve"]) == 1
    if st["cfg"].get("thin") and not changed:
        return st  # day accounts write only when something happened or once an hour
    st["saved_h"] = hour
    st["curve"].append([now_ms, round(total_equity(st, price), 4), price])
    if len(st["curve"]) > 3000:
        st["curve"] = st["curve"][:1] + st["curve"][1:-800:2] + st["curve"][-800:]
    st["stats"] = stats(st)
    st["updated"] = now_ms
    save(st)
    return st


# ---------------------------------------------------------------- text for the e-mails
# ---------------------------------------------------------------- charts (real Binance candles, scripts/paper_chart.py)
CHARTS = True
CH = {"btc": ("1h", HOUR, 4 * HOUR), "btc-m30": ("30m", 1800000, 1800000), "btc-m15": ("15m", M15, M15)}  # candle interval shown, its length, the timeframe the Wyckoff range was found on


def chart_fetch(iv, start_ms, end_ms):
    import market_py
    out, start = [], int(start_ms)
    for _ in range(3):
        rows = market_py._get(f"symbol=BTCUSDT&interval={iv}&startTime={start}&endTime={int(end_ms)}&limit=1000")
        if not rows:
            break
        out += [{"t": int(x[0]), "o": float(x[1]), "h": float(x[2]), "l": float(x[3]), "c": float(x[4]), "v": float(x[5])} for x in rows]
        if len(rows) < 1000:
            break
        start = int(rows[-1][0]) + 1
    return out


def make_chart(st, kind, ob, now_ms, fetch_ch):
    """Draws the plan chart (ob = the order or the position) or the closing chart (ob = the trade record); writes the SVG, returns its path."""
    import paper_chart
    iv, ivms, detms = CH[st["acct"]]
    t_sig = ob["t_sig"] if "t_sig" in ob else ob["t"]
    stop = ob.get("stop0", ob["stop"])
    risk = abs(ob["entry"] - stop) or 1.0
    info = {"side": ob["side"], "entry": ob["entry"], "stop": stop, "tp1": ob.get("tp1"), "tgt": ob["tgt"], "rng": ob.get("rng"), "ev_t": ob.get("ev_t"),
            "ev_label": EVN.get(ob.get("ev")), "t_sig": t_sig, "det_ms": detms, "range_n": 56, "r2": abs(ob["tgt"] - ob["entry"]) / risk,
            "r1": abs(ob["tp1"] - ob["entry"]) / risk if ob.get("tp1") else None}
    if kind == "plan":
        info["t_fill"] = ob.get("t_fill")
        info["title"] = f"{st['name']}: תכנון עסקה"
        info["result2"] = f"סיכון \u2066{st['cfg']['risk'] * 100:.0f}%\u2069 מההון" 
        end = now_ms
    else:
        info.update(t_fill=ob["t_in"], t_out=ob["t_out"], legs=ob["legs"], pnl=ob["pnl"], title=f"{st['name']}: עסקה #{ob['i']}",
                    result=f"{'רווח' if ob['pnl'] >= 0 else 'הפסד'} \u2066{'+' if ob['pnl'] >= 0 else '−'}${abs(ob['pnl']):.2f} ({'+' if ob['r'] >= 0 else '−'}{abs(ob['r']):.2f}R)\u2069",
                    result2={"target": "יעד 2", "stop": "סטופ", "be": "סטופ בכניסה אחרי יעד 1", "time": "יציאה בזמן"}.get(ob["reason"], ob["reason"]))
        end = ob["t_out"] + 24 * ivms
    start = t_sig - 70 * detms
    candles = fetch_ch(iv, start - start % ivms, min(end, now_ms))
    svg = paper_chart.render(info, candles, ivms, iv)
    os.makedirs(os.path.join(PDIR, "charts"), exist_ok=True)
    name = f"{st['acct']}-{t_sig}-{kind}.svg"
    with open(os.path.join(PDIR, "charts", name), "w", encoding="utf-8") as f:
        f.write(svg)
    return "charts/" + name


def render_charts(st, now_ms, fetch_ch):
    for ob in (st["order"], st["pos"]):
        if ob and not ob.get("chart") and ob.get("ctry", 0) < 3:
            try:
                ob["chart"] = make_chart(st, "plan", ob, now_ms, fetch_ch)
            except Exception as e:  # noqa: BLE001  a missing picture never stops the bot; tried again next run (3 times)
                ob["ctry"] = ob.get("ctry", 0) + 1
                print(f"paper chart (plan): {e}", file=sys.stderr)
    for t in st["trades"]:
        if not t.get("chart_out") and t.get("tries", 0) < 3:
            try:
                t["chart_out"] = make_chart(st, "out", t, now_ms, fetch_ch)
            except Exception as e:  # noqa: BLE001
                t["tries"] = t.get("tries", 0) + 1
                print(f"paper chart (out): {e}", file=sys.stderr)


def mail_lines():
    """One short block for the daily / weekly e-mail: every account in a line, plus the open or pending trade."""
    rows = []
    for acct, meta in ACCTS.items():
        st = load(acct)
        if not st or not st.get("stats"):
            continue
        rows.append((meta, st))
    if not rows:
        return []
    side = lambda x: "לונג" if x > 0 else "שורט"  # noqa: E731
    L = ["**🤖 בוט הדמה (התחלה ב-$100 בכל חשבון, סיכון 2% לעסקה):**"]
    for meta, st in rows:
        s = st["stats"]
        line = f"- {meta['name']}: יתרה ${s['equity']:,.2f} ({s['ret'] * 100:+.1f}%), {s['n']} עסקאות" + (f", צדק ב-{s['win_rate'] * 100:.0f}%, ממוצע {s['expectancy_r']:+.2f}R" if s["n"] else "")
        p, o = st.get("pos"), st.get("order")
        if p:
            px = st["mark"]["p"]
            line += f" · פתוחה: {side(p['side'])} מ-${p['entry']:,.0f}, סטופ ${p['stop']:,.0f}, יעד ${p['tgt']:,.0f}, צף ${p['side'] * (px - p['entry']) * p['qty']:+.2f}"
        elif o:
            line += f" · פקודה ממתינה: {side(o['side'])} ב-${o['entry']:,.0f}"
        L.append(line)
    base = rows[0][1]["stats"]
    if base.get("bh_ret") is not None:
        L.append(f"- לשם השוואה, קנה-והחזק מאז ההתחלה: {base['bh_ret'] * 100:+.1f}%.")
    if any(st["stats"]["n"] < 30 for _, st in rows):
        L.append("- בחשבונות עם פחות מ-30 עסקאות המספרים עדיין בעיקר מזל, אל תסיקו מהם.")
    L += ["", f"_[הדף המלא עם העסקאות והסטטיסטיקה ›]({SITE}paper.html) · סימולציה בלבד, בלי כסף אמיתי._", ""]
    return L
